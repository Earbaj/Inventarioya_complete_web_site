import { useEffect, useState, useMemo, useRef } from "react";
import { DashboardService, SalesService } from "@/lib/api/client";
import { DashboardStats, Invoice } from "@/types";
import { useLanguage } from "@/context/LanguageContext";
import { toMoney } from "@/lib/utils";

/**
 * ড্যাশবোর্ড ওভারভিউ ডাটা ও চার্ট ক্যালকুলেশন হুক (Dashboard Data Hook)
 * নির্বাচিত ব্রাঞ্চের পরিসংখ্যান, সাম্প্রতিক বিক্রয় তালিকা এবং চার্টের সাপ্তাহিক/মাসিক ডাটা প্রক্রিয়া করে।
 */
export function useDashboardData() {
  const { txt } = useLanguage();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [allSales, setAllSales] = useState<Invoice[]>([]);
  const [recentSales, setRecentSales] = useState<Invoice[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [chartTimeframe, setChartTimeframe] = useState<"weekly" | "monthly">("weekly");
  const abortControllerRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);

  const toLocalDateKey = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const loadData = async (activeBranch?: string) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const reqSeq = ++requestSeqRef.current;
    setLoading(true);
    setError(null);

    try {
      const branchToFilter =
        activeBranch !== undefined
          ? activeBranch
          : typeof window !== "undefined"
          ? localStorage.getItem("selected_branch_id") || "ALL"
          : "ALL";

      const [statsData, salesData] = await Promise.all([
        DashboardService.getStats({ branchId: branchToFilter, signal: controller.signal }),
        SalesService.getSales({ branchId: branchToFilter, limit: 100, signal: controller.signal }),
      ]);
      if (reqSeq !== requestSeqRef.current || controller.signal.aborted) return;

      setStats(statsData);
      const salesList = Array.isArray(salesData) ? salesData : salesData?.data || [];

      const filtered =
        branchToFilter && branchToFilter !== "ALL"
          ? salesList.filter((s: Invoice) => !s.branchId || s.branchId === branchToFilter)
          : salesList;

      setAllSales(filtered);
      setRecentSales(filtered.slice(0, 7));
    } catch (err: any) {
      if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") return;
      console.error("❌ [Dashboard Page Failed to load data]:", err);
      setError(err?.message || "Failed to load dashboard analytics.");
    } finally {
      if (reqSeq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    const savedBranch =
      typeof window !== "undefined"
        ? localStorage.getItem("selected_branch_id") || "ALL"
        : "ALL";
    setSelectedBranchId(savedBranch);
    loadData(savedBranch);

    const onBranchChanged = (e: any) => {
      const newBranchId = e?.detail?.branchId || "ALL";
      setSelectedBranchId(newBranchId);
      loadData(newBranchId);
    };

    window.addEventListener("branchChanged", onBranchChanged);
    return () => {
      window.removeEventListener("branchChanged", onBranchChanged);
      abortControllerRef.current?.abort();
    };
  }, []);

  const totalSales = toMoney(stats?.totalSalesRevenue ?? stats?.totalRevenue);
  const totalPaid = toMoney(stats?.totalPaidCollected);
  const customerDue = toMoney(
    stats?.totalCustomerDue ?? stats?.totalDueAmount ?? stats?.totalDueBalance
  );
  // Map Dashboard "Total Due" directly to the backend's customer-khata aggregate field
  const totalDue = customerDue;
  const totalExpenses = toMoney(stats?.totalExpenses);
  const netProfit = toMoney(stats?.netProfit);

  const totalItems = stats?.totalItemsCount ?? 0;
  const lowStock = stats?.lowStockCount ?? stats?.lowStockItems ?? 0;
  const totalCustomers = stats?.totalCustomersCount ?? stats?.totalCustomers ?? 0;
  const totalInvoices =
    stats?.totalInvoicesCount ?? (allSales.length > 0 ? allSales.length : stats?.todayOrders ?? 0);

  const collectionRatio = totalSales > 0 ? Math.round((totalPaid / totalSales) * 100) : 0;

  // সাপ্তাহিক (৭ দিন) ও মাসিক (৩০ দিন) বিক্রয়ের ডাটা চার্টের জন্য প্রস্তুত করা
  const chartData = useMemo(() => {
    const dayNamesBn = ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহঃ", "শুক্র", "শনি"];
    const dayNamesEn = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

    const isWeekly = chartTimeframe === "weekly";
    const daysCount = isWeekly ? 7 : 30;

    const days: {
      date: string;
      fullDate: string;
      dayName: string;
      amount: number;
      orders: number;
      timestamp: number;
    }[] = [];

    const now = new Date();
    for (let i = daysCount - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const dateStr = toLocalDateKey(d);
      const dayOfWeek = d.getDay();

      const label = isWeekly
        ? txt(dayNamesBn[dayOfWeek], dayNamesEn[dayOfWeek])
        : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });

      days.push({
        date: label,
        fullDate: dateStr,
        dayName: txt(dayNamesBn[dayOfWeek], dayNamesEn[dayOfWeek]),
        amount: 0,
        orders: 0,
        timestamp: d.getTime(),
      });
    }

    allSales.forEach((sale) => {
      const rawDate = sale.createdAt || sale.date || "";
      const parsed = rawDate ? new Date(rawDate) : null;
      const saleDateStr =
        parsed && !isNaN(parsed.getTime()) ? toLocalDateKey(parsed) : rawDate.split("T")[0];
      const targetDay = days.find((d) => d.fullDate === saleDateStr);
      if (targetDay) {
        targetDay.amount = toMoney(targetDay.amount + toMoney(sale.grandTotal));
        targetDay.orders += 1;
      }
    });

    return days;
  }, [allSales, chartTimeframe, txt]);

  const totalPeriodSales = useMemo(
    () => toMoney(chartData.reduce((sum, d) => sum + toMoney(d.amount), 0)),
    [chartData]
  );

  const activeDaysCount = useMemo(
    () => chartData.filter((d) => d.amount > 0).length,
    [chartData]
  );

  const maxSalesDay = useMemo(() => {
    if (!chartData.some((d) => d.amount > 0)) return null;
    return [...chartData].sort((a, b) => b.amount - a.amount)[0];
  }, [chartData]);

  // পেমেন্ট মাধ্যম ভিত্তিক ব্রেকডাউন (নগদ, ডিজিটাল, বাকি)
  const paymentBreakdownData = useMemo(() => {
    const sourceInvoices = allSales.length > 0 ? allSales : recentSales;

    let cashTotal = 0;
    let digitalTotal = 0;
    let dueTotal = 0;

    sourceInvoices.forEach((inv) => {
      const paid = toMoney(inv.paidAmount);
      const due = toMoney(inv.dueAmount);
      const method = (inv.paymentMethod || "CASH").toUpperCase();

      if (method === "CASH") {
        cashTotal = toMoney(cashTotal + paid);
      } else {
        digitalTotal = toMoney(digitalTotal + paid);
      }
      dueTotal = toMoney(dueTotal + due);
    });

    if (cashTotal === 0 && digitalTotal === 0 && dueTotal === 0 && totalSales > 0) {
      cashTotal = totalPaid;
      dueTotal = totalDue;
    }

    const totalCalculated = toMoney(cashTotal + digitalTotal + dueTotal);

    return [
      {
        name: txt("নগদ আদায়", "Cash Collected"),
        value: cashTotal,
        color: "#10b981",
        percentage: totalCalculated > 0 ? Math.round((cashTotal / totalCalculated) * 100) : 0,
      },
      {
        name: txt("ডিজিটাল পেমেন্ট", "Digital / Bank"),
        value: digitalTotal,
        color: "#6366f1",
        percentage:
          totalCalculated > 0 ? Math.round((digitalTotal / totalCalculated) * 100) : 0,
      },
      {
        name: txt("বকেয়া / বাকি", "Due / Credit"),
        value: dueTotal,
        color: "#f43f5e",
        percentage: totalCalculated > 0 ? Math.round((dueTotal / totalCalculated) * 100) : 0,
      },
    ].filter((item) => item.value >= 0);
  }, [allSales, recentSales, totalSales, totalPaid, totalDue, txt]);

  return {
    loading,
    error,
    totalSales,
    totalPaid,
    totalDue,
    customerDue,
    totalExpenses,
    netProfit,
    totalItems,
    lowStock,
    totalCustomers,
    totalInvoices,
    collectionRatio,
    recentSales,
    chartData,
    chartTimeframe,
    setChartTimeframe,
    totalPeriodSales,
    activeDaysCount,
    maxSalesDay,
    paymentBreakdownData,
  };
}

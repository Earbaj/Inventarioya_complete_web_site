"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { AIService, AuthService, CustomerService, DashboardService, PaymentService } from "@/lib/api/client";
import { ChevronDown } from "lucide-react";
import {
  Customer,
  CustomerLedgerEntry,
  WhatsAppReminderResponse,
  AICustomerCreditScore,
  CustomerPaymentHistoryItem,
} from "@/types";
import { formatCurrency, formatDate, downloadCsvFile, extractPersonName, toMoney, isSafeImageUrl } from "@/lib/utils";
import {
  Users,
  Search,
  Download,
  Sparkles,
  Phone,
  MapPin,
  Plus,
  Pencil,
  Trash2,
  Printer,
  BookOpen,
  FileText,
  AlertCircle,
  Calendar,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  X,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  DollarSign,
  CreditCard,
  History,
  Banknote,
  Receipt,
  MoreVertical,
  FileDown,
  Loader2,
} from "lucide-react";
import { ShimmerTableRows, ShimmerCard } from "@/components/ui/ShimmerSkeleton";
import { downloadCustomerStatementPdf } from "@/lib/pdf/generateReportsPdf";

function WhatsAppIcon({ className = "w-4 h-4", style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg className={className} style={style} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.771-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.006c.106.005.249-.04.39.298.144.347.491 1.2.534 1.287.043.087.072.188.014.304-.058.116-.087.188-.173.289l-.26.304c-.087.086-.177.18-.076.354.101.174.449.741.964 1.201.662.591 1.221.774 1.394.86.174.086.275.072.376-.044.101-.116.433-.506.549-.68.116-.173.231-.145.39-.087s1.011.477 1.184.564.289.13.332.203c.043.072.043.419-.101.824z" />
      <path d="M12 2C6.477 2 2 6.477 2 12c0 1.891.523 3.662 1.434 5.178L2 22l4.954-1.399C8.423 21.493 10.153 22 12 22c5.523 0 10-4.477 10-10S17.523 2 12 2zm0 18.2c-1.637 0-3.17-.468-4.476-1.28l-.321-.2-3.15.89.907-3.058-.216-.334C3.864 14.887 3.4 13.486 3.4 12c0-4.742 3.858-8.6 8.6-8.6 4.741 0 8.6 3.858 8.6 8.6 0 4.741-3.859 8.6-8.6 8.6z" />
    </svg>
  );
}

import { useLanguage } from "@/context/LanguageContext";

export default function CustomersPage() {
  const { txt, isBangla } = useLanguage();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [limit] = useState(15);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  // User auth & permissions
  const [user, setUser] = useState<any>(null);

  // Success / Error alerts
  const [notification, setNotification] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showLedgerModal, setShowLedgerModal] = useState(false);
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
  const [showPdfModal, setShowPdfModal] = useState(false);
  const [selectedCustomerForPdf, setSelectedCustomerForPdf] = useState<Customer | null>(null);
  const [pdfLedgerEntries, setPdfLedgerEntries] = useState<CustomerLedgerEntry[]>([]);
  const [allPdfEntries, setAllPdfEntries] = useState<CustomerLedgerEntry[]>([]);
  const [pdfLedgerLoading, setPdfLedgerLoading] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [pdfStartDate, setPdfStartDate] = useState("");
  const [pdfEndDate, setPdfEndDate] = useState("");
  const [statementFormat, setStatementFormat] = useState<"classic" | "modern" | "compact" | "thermal">("classic");
  const [pdfFinancials, setPdfFinancials] = useState<{
    openingBalance: number;
    totalPurchases: number;
    totalPaid: number;
    outstandingDue: number;
    periodLabel: string;
  }>({
    openingBalance: 0,
    totalPurchases: 0,
    totalPaid: 0,
    outstandingDue: 0,
    periodLabel: "All Time",
  });

  // Payment Collection Modal state (POST /api/payments)
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<string>("cash");
  const [paymentNote, setPaymentNote] = useState<string>("");
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const paymentSubmittingRef = useRef(false);
  const [serverTotalCustomerDue, setServerTotalCustomerDue] = useState<number | null>(null);

  // Payment Collection History Modal state (GET /api/payments)
  const [showPaymentHistoryModal, setShowPaymentHistoryModal] = useState(false);
  const [paymentHistoryList, setPaymentHistoryList] = useState<CustomerPaymentHistoryItem[]>([]);
  const [paymentHistoryLoading, setPaymentHistoryLoading] = useState(false);
  const [paymentHistoryPage, setPaymentHistoryPage] = useState(1);
  const [paymentHistoryTotalPages, setPaymentHistoryTotalPages] = useState(1);
  const [paymentHistoryMethodFilter, setPaymentHistoryMethodFilter] = useState("");
  const [paymentHistoryStartDate, setPaymentHistoryStartDate] = useState("");
  const [paymentHistoryEndDate, setPaymentHistoryEndDate] = useState("");

  // Payment Detail Modal state (for viewing full payment transaction info)
  const [selectedPaymentDetail, setSelectedPaymentDetail] = useState<{
    id?: string;
    customerName?: string;
    customerPhone?: string;
    amount?: number | string;
    paymentMethod?: string;
    date?: string;
    receivedBy?: string;
    description?: string;
    previousBalance?: number | string;
    newBalance?: number | string;
    referenceId?: string;
  } | null>(null);

  // Selected customer for action
  const [activeCustomer, setActiveCustomer] = useState<Customer | null>(null);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (!(e.target as HTMLElement).closest(".action-menu-container")) {
        setActiveMenuId(null);
      }
    }
    if (activeMenuId) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [activeMenuId]);

  // Form states
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    address: "",
    openingBalance: 0,
  });
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const formSubmittingRef = useRef(false);

  // Ledger state
  const [ledgerEntries, setLedgerEntries] = useState<CustomerLedgerEntry[]>([]);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [ledgerStartDate, setLedgerStartDate] = useState("");
  const [ledgerEndDate, setLedgerEndDate] = useState("");
  const [ledgerPage, setLedgerPage] = useState(1);
  const [ledgerTotalPages, setLedgerTotalPages] = useState(1);
  const [ledgerSortOrder, setLedgerSortOrder] = useState<"asc" | "desc">("asc");

  // WhatsApp Reminder State
  const [reminderData, setReminderData] = useState<WhatsAppReminderResponse | null>(null);
  const [reminderLoading, setReminderLoading] = useState(false);
  const [reminderError, setReminderError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);

  // AI Credit Score
  const [selectedCustomerScore, setSelectedCustomerScore] = useState<AICustomerCreditScore | null>(null);
  const [evaluatingId, setEvaluatingId] = useState<string | null>(null);

  // Check permissions (fail-closed until user/permissions explicitly grant access)
  const canEditCustomers =
    user?.role === "admin" ||
    user?.role === "superadmin" ||
    Boolean(user?.permissions?.canEditCustomers);
  const canExportExcel =
    user?.role === "admin" ||
    user?.role === "superadmin" ||
    Boolean(user?.permissions?.canExportExcel);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4000);
  };

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await CustomerService.getCustomers({
        search: searchQuery,
        page,
        limit,
        sortBy,
        sortOrder,
      });
      setCustomers(res.data || []);
      if (res.meta) {
        setTotalPages(res.meta.totalPages || 1);
        setTotalCount(res.meta.total || (res.data ? res.data.length : 0));
      }

      const metaDue = res.meta?.totalCustomerDue ?? res.summary?.totalCustomerDue ?? res.summary?.totalDue;
      if (metaDue !== undefined && metaDue !== null) {
        setServerTotalCustomerDue(toMoney(metaDue));
      } else {
        DashboardService.getStats({ throwOnError: true })
          .then((stats) => {
            if (stats?.totalCustomerDue !== undefined && stats?.totalCustomerDue !== null) {
              setServerTotalCustomerDue(toMoney(stats.totalCustomerDue));
            }
          })
          .catch(() => {
            // Keep existing value if live stats fail
          });
      }
    } catch (err: any) {
      console.error("Failed to load customers", err);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, page, limit, sortBy, sortOrder]);

  useEffect(() => {
    setUser(AuthService.getCurrentUser());
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadCustomers();
    }, 250);
    return () => clearTimeout(timer);
  }, [loadCustomers]);

  // Outstanding due calculation from closing balance
  const getDueAmount = (c: Customer): number => {
    const closing = toMoney(c.closingBalance);
    if (closing < 0) return toMoney(Math.abs(closing));
    if (c.totalDue && toMoney(c.totalDue) > 0) return toMoney(c.totalDue);
    return 0;
  };

  const pageTotalOutstandingDue = toMoney(
    customers.reduce((sum, c) => sum + getDueAmount(c), 0)
  );
  const totalOutstandingDue =
    !searchQuery && totalPages > 1 && serverTotalCustomerDue !== null
      ? serverTotalCustomerDue
      : pageTotalOutstandingDue;
  const customersWithDue = customers.filter((c) => getDueAmount(c) > 0).length;
  const clearedCustomers = customers.filter((c) => getDueAmount(c) === 0).length;

  // Open Add Modal
  const handleOpenAdd = () => {
    setFormData({ name: "", phone: "", address: "", openingBalance: 0 });
    setFormError(null);
    setShowAddModal(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (customer: Customer) => {
    setActiveCustomer(customer);
    setFormData({
      name: customer.name || "",
      phone: customer.phone || "",
      address: customer.address || "",
      openingBalance: Number(customer.openingBalance || 0),
    });
    setFormError(null);
    setShowEditModal(true);
  };

  // Open Delete Confirmation
  const handleOpenDelete = (customer: Customer) => {
    setActiveCustomer(customer);
    setShowDeleteModal(true);
  };

  // Submit Create Customer
  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formSubmittingRef.current || formLoading) return;
    if (!formData.name.trim() || !formData.phone.trim()) {
      setFormError("Please enter both Customer Name and Phone Number.");
      return;
    }

    formSubmittingRef.current = true;
    setFormLoading(true);
    setFormError(null);

    try {
      await CustomerService.createCustomer({
        name: formData.name,
        phone: formData.phone,
        address: formData.address,
        openingBalance: toMoney(formData.openingBalance),
      });

      setShowAddModal(false);
      showToast("Customer registered successfully with opening balance!");
      loadCustomers();
    } catch (err: any) {
      setFormError(err.message || "Failed to create customer. Please check your inputs.");
    } finally {
      formSubmittingRef.current = false;
      setFormLoading(false);
    }
  };

  // Submit Update Customer
  const handleUpdateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formSubmittingRef.current || formLoading) return;
    if (!activeCustomer) return;
    if (!formData.name.trim() || !formData.phone.trim()) {
      setFormError("Please enter both Customer Name and Phone Number.");
      return;
    }

    formSubmittingRef.current = true;
    setFormLoading(true);
    setFormError(null);

    try {
      await CustomerService.updateCustomer(activeCustomer.id, {
        name: formData.name,
        phone: formData.phone,
        address: formData.address,
      });

      setShowEditModal(false);
      showToast("Customer updated successfully!");
      loadCustomers();
    } catch (err: any) {
      setFormError(err.message || "Failed to update customer.");
    } finally {
      formSubmittingRef.current = false;
      setFormLoading(false);
    }
  };

  // Submit Soft Delete
  const handleDeleteCustomer = async () => {
    if (formSubmittingRef.current || formLoading) return;
    if (!activeCustomer) return;
    formSubmittingRef.current = true;
    setFormLoading(true);
    try {
      await CustomerService.deleteCustomer(activeCustomer.id);
      setShowDeleteModal(false);
      showToast("Customer moved to trash (Soft deleted). Can be restored from Recycle Bin.");
      loadCustomers();
    } catch (err: any) {
      showToast(err.message || "Failed to delete customer.", "error");
    } finally {
      formSubmittingRef.current = false;
      setFormLoading(false);
    }
  };

  // Open Ledger Statement History Modal (reset stale date/sort filters from prior customer)
  const handleOpenLedger = async (customer: Customer) => {
    setActiveCustomer(customer);
    setLedgerStartDate("");
    setLedgerEndDate("");
    setLedgerSortOrder("asc");
    setShowLedgerModal(true);
    setLedgerPage(1);
    loadLedger(customer.id, 1, "", "", "asc");
  };

  const loadLedger = async (
    customerId: string,
    pg: number,
    start?: string,
    end?: string,
    order: "asc" | "desc" = "asc"
  ) => {
    setLedgerLoading(true);
    try {
      const res = await CustomerService.getCustomerLedger(customerId, {
        page: pg,
        limit: 15,
        startDate: start || undefined,
        endDate: end || undefined,
        sortBy: "date",
        sortOrder: order,
      });
      setLedgerEntries(res.data || []);
      if (res.meta) {
        setLedgerTotalPages(res.meta.totalPages || 1);
      }
    } catch (err: any) {
      console.error("Failed to load customer ledger", err);
    } finally {
      setLedgerLoading(false);
    }
  };

  // Open Payment Collection Modal (POST /api/payments)
  const handleOpenPayment = (customer: Customer) => {
    setActiveCustomer(customer);
    const due = getDueAmount(customer);
    setPaymentAmount(due > 0 ? String(due) : "");
    setPaymentMethod("cash");
    setPaymentNote("");
    setPaymentError(null);
    setShowPaymentModal(true);
  };

  // Submit Payment Collection
  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (paymentSubmittingRef.current || paymentLoading) return;
    if (!activeCustomer) return;
    const numAmt = toMoney(paymentAmount);
    if (!numAmt || numAmt <= 0) {
      setPaymentError(txt("দয়া করে সঠিক পেমেন্টের পরিমাণ লিখুন।", "Please enter a valid payment amount greater than 0."));
      return;
    }

    paymentSubmittingRef.current = true;
    setPaymentLoading(true);
    setPaymentError(null);

    try {
      const res = await PaymentService.processPayment({
        customerId: activeCustomer.id,
        amount: numAmt,
        paymentMethod: paymentMethod,
      });

      setShowPaymentModal(false);
      const formattedAmt = formatCurrency(numAmt);
      showToast(
        txt(
          `${activeCustomer.name}-এর কাছ থেকে ${formattedAmt} পেমেন্ট সফলভাবে জমা হয়েছে! লেজার ও ব্যালেন্স আপডেট করা হয়েছে।`,
          `Successfully collected payment of ${formattedAmt} from ${activeCustomer.name}! Customer ledger and balance updated.`
        )
      );

      // Refresh customers list to reflect new closing balance
      loadCustomers();

      // If ledger modal is open, refresh ledger entries
      if (showLedgerModal) {
        loadLedger(activeCustomer.id, 1, ledgerStartDate, ledgerEndDate, ledgerSortOrder);
      }
    } catch (err: any) {
      setPaymentError(err.message || txt("পেমেন্ট সম্পন্ন করতে সমস্যা হয়েছে।", "Failed to process customer payment."));
    } finally {
      paymentSubmittingRef.current = false;
      setPaymentLoading(false);
    }
  };

  // Open Payment Collection History Modal (GET /api/payments)
  const handleOpenPaymentHistory = (customer?: Customer) => {
    if (customer) {
      setActiveCustomer(customer);
    }
    setShowPaymentHistoryModal(true);
    setPaymentHistoryPage(1);
    loadPaymentHistory(customer?.id, 1, paymentHistoryMethodFilter, paymentHistoryStartDate, paymentHistoryEndDate);
  };

  const loadPaymentHistory = async (
    customerId?: string,
    pg: number = 1,
    method?: string,
    start?: string,
    end?: string
  ) => {
    setPaymentHistoryLoading(true);
    try {
      const res = await PaymentService.getPayments({
        customerId: customerId || undefined,
        paymentMethod: method || undefined,
        startDate: start || undefined,
        endDate: end || undefined,
        page: pg,
        limit: 10,
        sortBy: "date",
        sortOrder: "desc",
      });
      setPaymentHistoryList(res.data || []);
      if (res.meta) {
        setPaymentHistoryTotalPages(res.meta.totalPages || 1);
      }
    } catch (err: any) {
      console.error("Failed to load customer payment history:", err);
    } finally {
      setPaymentHistoryLoading(false);
    }
  };

  // Open WhatsApp Due Reminder Modal
  const handleOpenWhatsAppReminder = async (customer: Customer) => {
    setActiveCustomer(customer);
    setShowWhatsAppModal(true);
    setReminderLoading(true);
    setReminderError(null);
    setCopiedLink(false);
    setCopiedMessage(false);

    try {
      const res = await CustomerService.getDueReminderLink(customer.id);
      setReminderData(res);
    } catch (err: any) {
      setReminderError(err.message || "Failed to generate WhatsApp reminder link.");
    } finally {
      setReminderLoading(false);
    }
  };

  // Export Customers CSV
  const handleExportCustomers = () => {
    const formatted = customers.map((c) => ({
      ID: c.id,
      Name: c.name,
      Phone: c.phone,
      Address: c.address || "N/A",
      OpeningBalance: c.openingBalance || "0.00",
      ClosingBalance: c.closingBalance || "0.00",
      DueAmount: getDueAmount(c),
      Status: getDueAmount(c) > 0 ? "DUE" : "CLEARED",
      CreatedDate: c.createdAt ? c.createdAt.split("T")[0] : "N/A",
    }));
    downloadCsvFile(formatted, `Inventarioya_Customers_${new Date().toISOString().split("T")[0]}`);
  };

  // Export Single Customer Ledger CSV
  const handleExportSingleLedger = () => {
    if (!activeCustomer || !ledgerEntries.length) return;
    const formatted = ledgerEntries.map((e) => ({
      Date: formatDate(e.date),
      Type: e.type.toUpperCase(),
      Description: e.description,
      Amount: e.amount,
      PreviousBalance: e.previousBalance,
      NewBalance: e.newBalance,
      ReferenceId: e.referenceId || "N/A",
    }));
    downloadCsvFile(
      formatted,
      `Ledger_${activeCustomer.name.replace(/\s+/g, "_")}_${new Date().toISOString().split("T")[0]}`
    );
  };

  // Helper to safely parse dates across browsers and formats
  const parseEntryTime = (dateStr?: string): number | null => {
    if (!dateStr) return null;
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) return d.getTime();
    const parts = dateStr.split(/[-/]/);
    if (parts.length === 3 && parts[2].length === 4) {
      const parsed = new Date(`${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`);
      if (!isNaN(parsed.getTime())) return parsed.getTime();
    }
    return null;
  };

  // Helper: mutually exclusive debit/credit classification matching backend sign convention
  // Backend: negative balance/opening = DUE (debit), positive = ADVANCE/credit/payment
  const classifyLedgerAmounts = (entry: CustomerLedgerEntry): { isDebit: boolean; isCredit: boolean; debitVal: number; creditVal: number } => {
    const amt = toMoney(entry.amount);
    if (entry.type === "sale") {
      return { isDebit: true, isCredit: false, debitVal: Math.abs(amt), creditVal: 0 };
    }
    if (entry.type === "payment" || entry.type === "return") {
      return { isDebit: false, isCredit: true, debitVal: 0, creditVal: Math.abs(amt) };
    }
    if (amt < 0) {
      return { isDebit: true, isCredit: false, debitVal: Math.abs(amt), creditVal: 0 };
    }
    if (amt > 0 && entry.type !== "opening") {
      return { isDebit: false, isCredit: true, debitVal: 0, creditVal: amt };
    }
    return { isDebit: false, isCredit: false, debitVal: 0, creditVal: 0 };
  };

  // Compute statement financial summary based on active date range
  const computeStatementFinancials = (
    cust: Customer,
    allEntries: CustomerLedgerEntry[],
    startDate: string,
    endDate: string
  ) => {
    const rawOpening = toMoney(cust.openingBalance || 0);
    let periodOpening = rawOpening < 0 ? Math.abs(rawOpening) : 0;

    let startTs: number | null = null;
    if (startDate) {
      const parts = startDate.split("-").map(Number);
      if (parts.length === 3) {
        startTs = new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0).getTime();
      } else {
        const d = new Date(startDate);
        if (!isNaN(d.getTime())) {
          d.setHours(0, 0, 0, 0);
          startTs = d.getTime();
        }
      }
    }

    let endTs: number | null = null;
    if (endDate) {
      const parts = endDate.split("-").map(Number);
      if (parts.length === 3) {
        endTs = new Date(parts[0], parts[1] - 1, parts[2], 23, 59, 59, 999).getTime();
      } else {
        const d = new Date(endDate);
        if (!isNaN(d.getTime())) {
          d.setHours(23, 59, 59, 999);
          endTs = d.getTime();
        }
      }
    }

    // Sort entries chronologically ascending (oldest to newest)
    const sortedEntries = [...allEntries].sort((a, b) => {
      const ta = parseEntryTime(a.date || (a as any).createdAt) || 0;
      const tb = parseEntryTime(b.date || (b as any).createdAt) || 0;
      return ta - tb;
    });

    let periodEntries = sortedEntries;

    if (startTs !== null || endTs !== null) {
      // 1. Calculate opening balance before the requested start date
      if (startTs !== null) {
        const entriesBefore = sortedEntries.filter((e) => {
          const t = parseEntryTime(e.date || (e as any).createdAt);
          if (t !== null) return t < startTs!;
          if (startDate && e.date) return e.date.slice(0, 10) < startDate;
          return false;
        });

        if (entriesBefore.length > 0) {
          const lastBefore = entriesBefore[entriesBefore.length - 1];
          if (lastBefore.newBalance !== undefined && lastBefore.newBalance !== null && lastBefore.newBalance !== "") {
            const lastBal = toMoney(lastBefore.newBalance);
            // Negative balance = DUE; positive balance = ADVANCE (not due)
            periodOpening = lastBal < 0 ? Math.abs(lastBal) : 0;
          } else {
            let signedBal = toMoney(cust.openingBalance || 0);
            for (const eb of entriesBefore) {
              const { debitVal, creditVal } = classifyLedgerAmounts(eb);
              signedBal = toMoney(signedBal - debitVal + creditVal);
            }
            periodOpening = signedBal < 0 ? Math.abs(signedBal) : 0;
          }
        } else {
          const initOpening = toMoney(cust.openingBalance || 0);
          periodOpening = initOpening < 0 ? Math.abs(initOpening) : 0;
        }
      }

      // 2. Filter transactions strictly within the selected date window
      periodEntries = sortedEntries.filter((e) => {
        const t = parseEntryTime(e.date || (e as any).createdAt);
        if (t === null) {
          const s = (e.date || (e as any).createdAt || "").slice(0, 10);
          if (startDate && s && s < startDate) return false;
          if (endDate && s && s > endDate) return false;
          return true;
        }
        if (startTs !== null && t < startTs) return false;
        if (endTs !== null && t > endTs) return false;
        return true;
      });
    }

    // 3. Purchases (Debits) in the period (exclude opening entries from purchases movement)
    const totalPurchases = toMoney(
      periodEntries.reduce((sum, e) => {
        if (e.type === "opening") return sum;
        const { debitVal } = classifyLedgerAmounts(e);
        return sum + debitVal;
      }, 0)
    );

    // 4. Payments and Returns (Credits) in the period (exclude opening entries from payment movement)
    const totalPaid = toMoney(
      periodEntries.reduce((sum, e) => {
        if (e.type === "opening") return sum;
        const { creditVal } = classifyLedgerAmounts(e);
        return sum + creditVal;
      }, 0)
    );

    // 5. Net Outstanding Due at the end of the period (negative balance = DUE, positive = ADVANCE)
    let outstandingDue = 0;
    if (startTs !== null || endTs !== null) {
      if (periodEntries.length > 0) {
        const lastEntry = periodEntries[periodEntries.length - 1];
        if (lastEntry.newBalance !== undefined && lastEntry.newBalance !== null && lastEntry.newBalance !== "") {
          const bal = toMoney(lastEntry.newBalance);
          outstandingDue = bal < 0 ? toMoney(Math.abs(bal)) : 0;
        } else {
          outstandingDue = toMoney(Math.max(0, periodOpening + totalPurchases - totalPaid));
        }
      } else {
        outstandingDue = toMoney(periodOpening);
      }
    } else {
      outstandingDue = getDueAmount(cust);
    }

    let periodLabel = "All Time (সম্পূর্ণ বিবরণী)";
    if (startDate && endDate) {
      periodLabel = `${formatDate(startDate)} — ${formatDate(endDate)}`;
    } else if (startDate) {
      periodLabel = `From ${formatDate(startDate)} (শুরু থেকে)`;
    } else if (endDate) {
      periodLabel = `Up to ${formatDate(endDate)} (পর্যন্ত)`;
    }

    return {
      periodEntries,
      financials: {
        openingBalance: periodOpening,
        totalPurchases,
        totalPaid,
        outstandingDue,
        periodLabel,
      },
    };
  };

  // Open Single Customer Full Ledger PDF Statement (with optional date range filter)
  const handleOpenCustomerPdf = async (
    cust: Customer,
    initStartDate?: string,
    initEndDate?: string
  ) => {
    setSelectedCustomerForPdf(cust);
    const sDate = initStartDate || "";
    const eDate = initEndDate || "";
    setPdfStartDate(sDate);
    setPdfEndDate(eDate);

    // Read saved format preference from localStorage (configured in Settings)
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("customer_statement_format") as any;
      if (saved && ["classic", "modern", "compact", "thermal"].includes(saved)) {
        setStatementFormat(saved);
      }
    }

    setShowPdfModal(true);
    setPdfLedgerLoading(true);

    let entries: CustomerLedgerEntry[] = [];
    try {
      // Fetch with limit 100 (standard safe API page limit without triggering 400 validation)
      const res = await CustomerService.getCustomerLedger(cust.id, {
        page: 1,
        limit: 100,
        sortBy: "date",
        sortOrder: "asc",
      });
      entries = Array.isArray(res?.data) ? [...res.data] : [];

      // If multiple pages exist, fetch page 2 to have complete statement
      if (res?.meta?.totalPages && res.meta.totalPages > 1) {
        try {
          const res2 = await CustomerService.getCustomerLedger(cust.id, {
            page: 2,
            limit: 100,
            sortBy: "date",
            sortOrder: "asc",
          });
          if (Array.isArray(res2?.data)) {
            entries.push(...res2.data);
          }
        } catch {}
      }
    } catch (apiErr) {
      console.warn("getCustomerLedger error with limit 100, trying fallback limit 20:", apiErr);
      try {
        const fallbackRes = await CustomerService.getCustomerLedger(cust.id, {
          page: 1,
          limit: 20,
          sortBy: "date",
          sortOrder: "asc",
        });
        entries = Array.isArray(fallbackRes?.data) ? fallbackRes.data : [];
      } catch (fErr) {
        console.warn("Fallback failed:", fErr);
      }
    }

    // Always fallback to in-memory ledgerEntries if API returned empty or failed
    if (entries.length === 0 && ledgerEntries.length > 0 && (activeCustomer?.id === cust.id || cust.id)) {
      entries = [...ledgerEntries];
    }

    setAllPdfEntries(entries);

    const { periodEntries, financials } = computeStatementFinancials(cust, entries, sDate, eDate);
    setPdfLedgerEntries(periodEntries);
    setPdfFinancials(financials);
    setPdfLedgerLoading(false);
  };

  const handleApplyPdfDateFilter = (newStart: string, newEnd: string) => {
    setPdfStartDate(newStart);
    setPdfEndDate(newEnd);
    if (selectedCustomerForPdf) {
      const sourceEntries =
        allPdfEntries.length > 0
          ? allPdfEntries
          : ledgerEntries.length > 0
          ? ledgerEntries
          : [];

      const { periodEntries, financials } = computeStatementFinancials(
        selectedCustomerForPdf,
        sourceEntries,
        newStart,
        newEnd
      );
      setPdfLedgerEntries(periodEntries);
      setPdfFinancials(financials);
    }
  };

  const handleSelectPdfFormat = (fmt: "classic" | "modern" | "compact" | "thermal") => {
    setStatementFormat(fmt);
    if (typeof window !== "undefined") {
      localStorage.setItem("customer_statement_format", fmt);
    }
  };

  // AI Credit Risk Assessment
  const handleRunAICreditCheck = async (cust: Customer) => {
    setEvaluatingId(cust.id);
    try {
      const score = await AIService.getCustomerCreditScore(cust.id);
      setSelectedCustomerScore(score);
    } catch (err) {
      console.error(err);
    } finally {
      setEvaluatingId(null);
    }
  };

  // Active Shop profile details for PDF / Receipts
  const activeUser = AuthService.getCurrentUser() || user;
  const pdfShopName = activeUser?.shopName || activeUser?.name || "Inventarioya Enterprise";
  const pdfShopAddress = activeUser?.address || "";
  const pdfShopPhone = activeUser?.phone || "";
  const pdfShopEmail = activeUser?.email || "";
  const pdfLogoUrl = activeUser?.logoUrl || activeUser?.avatarUrl;

  // Extract the person's name who generated the document (not the shop name)
  const personName = extractPersonName(activeUser, pdfShopName);

  const handleDownloadCustomerPdf = async () => {
    setIsDownloadingPdf(true);
    try {
      await downloadCustomerStatementPdf({
        shopName: pdfShopName,
        shopAddress: pdfShopAddress,
        shopPhone: pdfShopPhone,
        personName,
        selectedCustomer: selectedCustomerForPdf,
        ledgerEntries: pdfLedgerEntries,
        financials: pdfFinancials,
        allCustomers: customers,
        totalOutstandingDue,
      });
    } catch (err) {
      console.error("Failed to generate customer PDF:", err);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      <DashboardHeader title={txt("কাস্টমার লেজার ও বাকি খাতা (Customer Ledgers)", "Customer Ledgers & Due Management")} />

      <main className="p-4 sm:p-6 space-y-6 max-w-7xl">
        {/* Notification Banner */}
        {notification && (
          <div
            className={`p-4 rounded-xl flex items-center justify-between text-xs font-semibold ${
              notification.type === "success"
                ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-300"
                : "bg-rose-500/15 border border-rose-500/30 text-rose-300"
            }`}
          >
            <div className="flex items-center gap-2">
              {notification.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-400" />
              )}
              <span>{notification.message}</span>
            </div>
            <button
              onClick={() => setNotification(null)}
              className="text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Top Summary Stats Cards */}
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <ShimmerCard />
            <ShimmerCard />
            <ShimmerCard />
            <ShimmerCard />
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-sm">
              <div className="flex items-center justify-between text-slate-400 text-xs mb-1">
                <span>{txt("মোট কাস্টমার", "Total Customers")}</span>
                <Users className="w-4 h-4 text-indigo-400" />
              </div>
              <div className="text-2xl font-bold text-white mt-1">{totalCount}</div>
              <div className="text-[11px] text-slate-500 mt-1">{txt("সক্রিয় কাস্টমার প্রোফাইল", "Active customer profiles")}</div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900 border border-rose-500/20 shadow-sm dark:bg-gradient-to-br dark:from-slate-900 dark:to-rose-950/20">
              <div className="flex items-center justify-between text-rose-300 text-xs mb-1">
                <span>{txt("সর্বমোট অপরিশোধিত বাকি", "Total Outstanding Due")}</span>
                <DollarSign className="w-4 h-4 text-rose-400" />
              </div>
              <div className="text-2xl font-black text-rose-400 mt-1">
                {formatCurrency(totalOutstandingDue)}
              </div>
              <div className="text-[11px] text-rose-400/80 mt-1">
                {txt("মোট অপরিশোধিত বাকি", "Total unpaid customer balance")}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900 border border-amber-500/20 shadow-sm">
              <div className="flex items-center justify-between text-amber-400 text-xs mb-1">
                <span>{txt("বকেয়া বাকি সহ খাতা", "With Outstanding Due")}</span>
                <AlertCircle className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-2xl font-bold text-amber-400 mt-1">{customersWithDue}</div>
              <div className="text-[11px] text-slate-500 mt-1">{txt("বাকি খরিদ্দার একাউন্ট", "Pending customer accounts")}</div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900 border border-emerald-500/20 shadow-sm">
              <div className="flex items-center justify-between text-emerald-400 text-xs mb-1">
                <span>{txt("পরিশোধিত একাউন্ট", "Cleared Accounts")}</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-2xl font-bold text-emerald-400 mt-1">{clearedCustomers}</div>
              <div className="text-[11px] text-slate-500 mt-1">{txt("কোনো বকেয়া নেই (৳০)", "Zero due balance")}</div>
            </div>
          </div>
        )}

        {/* Search, Filter & Action Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex flex-1 items-center gap-2 max-w-lg">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder={txt("কাস্টমারের নাম বা ফোন নম্বর দিয়ে খুঁজুন...", "Search customer by name or phone...")}
                className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
              />
            </div>

            {/* Sort Order Selector */}
            <div className="relative">
  <select
    value={`${sortBy}_${sortOrder}`}
    onChange={(e) => {
      const [newSort, newOrder] = e.target.value.split("_");
      setSortBy(newSort);
      setSortOrder(newOrder as "asc" | "desc");
    }}
    className="appearance-none bg-slate-900 border border-slate-800 text-slate-300 text-xs rounded-xl pl-3 pr-9 py-2 focus:outline-none focus:border-indigo-500"
  >
    <option value="createdAt_desc">
      {txt("নতুন আগে (Newest First)", "Newest First")}
    </option>
    <option value="createdAt_asc">
      {txt("পুরাতন আগে (Oldest First)", "Oldest First")}
    </option>
    <option value="name_asc">
      {txt("নাম (A-Z)", "Name (A-Z)")}
    </option>
    <option value="name_desc">
      {txt("নাম (Z-A)", "Name (Z-A)")}
    </option>
    <option value="closingBalance_asc">
      {txt("সর্বোচ্চ বাকি আগে", "Highest Due First")}
    </option>
  </select>

  <ChevronDown
    size={14}
    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
  />
</div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleOpenAdd}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors shrink-0 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              {txt("কাস্টমার যোগ করুন", "Add Customer")}
            </button>

            <button
              onClick={() => {
                setSelectedCustomerForPdf(null);
                setShowPdfModal(true);
              }}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors shrink-0"
              title={txt("কাস্টমার লেজার এবং বকেয়া সামারি রিপোর্ট প্রিন্ট করুন", "Print Customer Ledger and Due Summary Report")}
            >
              <Printer className="w-4 h-4 text-indigo-400" />
              {txt("রিপোর্ট / লেজার প্রিন্ট", "Print / PDF Report")}
            </button>

            <button
              onClick={() => handleOpenPaymentHistory()}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-500/30 text-slate-300 text-xs font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors shrink-0"
              title={txt("সকল কাস্টমারের পেমেন্ট জমার হিস্ট্রি দেখুন", "View Customer Payment Collections History")}
            >
              <History className="w-4 h-4 text-emerald-400" />
              {txt("পেমেন্ট হিস্ট্রি", "Payment History")}
            </button>

            {canExportExcel && (
              <button
                onClick={handleExportCustomers}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors shrink-0"
              >
                <Download className="w-4 h-4 text-emerald-400" />
                {txt("CSV এক্সপোর্ট", "Export CSV")}
              </button>
            )}
          </div>
        </div>

        {/* Customers Table */}
        <div className="rounded-2xl bg-slate-900 border border-slate-800 shadow-sm overflow-visible">
          <div className="overflow-x-auto pb-28 -mb-28 min-h-[360px]">
            <table className="w-full min-w-[850px] text-left text-xs">
              <thead className="bg-slate-950/60 text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">{txt("কাস্টমার", "Customer")}</th>
                  <th className="py-3 px-4">{txt("ফোন নম্বর", "Phone")}</th>
                  <th className="py-3 px-4">{txt("ঠিকানা", "Address")}</th>
                  <th className="py-3 px-4 text-right">{txt("পূর্বের বাকি (Opening)", "Opening Balance")}</th>
                  <th className="py-3 px-4 text-right">{txt("বর্তমান বকেয়া (বাকি)", "Current Due (বাকি)")}</th>
                  <th className="py-3 px-4 text-center">{txt("এআই স্কোর", "AI Credit")}</th>
                  <th className="py-3 px-4 text-right">{txt("অ্যাকশন", "Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {loading ? (
                  <ShimmerTableRows rows={8} cols={7} />
                ) : customers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500">
                      <Users className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      {txt("কোনো কাস্টমার পাওয়া যায়নি।", "No customers found matching your criteria.")}
                    </td>
                  </tr>
                ) : (
                  customers.map((cust) => {
                    const due = getDueAmount(cust);
                    const rawClosing = Number(cust.closingBalance || 0);

                    return (
                      <tr key={cust.id} className="hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-white">{cust.name}</div>
                        </td>

                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5 text-slate-300 font-mono">
                            <Phone className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            {cust.phone}
                          </div>
                        </td>

                        <td className="py-3 px-4 text-slate-400 max-w-[180px] truncate">
                          {cust.address ? (
                            <span className="flex items-center gap-1" title={cust.address}>
                              <MapPin className="w-3 h-3 text-slate-500 shrink-0" />
                              <span className="truncate">{cust.address}</span>
                            </span>
                          ) : (
                            <span className="text-slate-600 italic">{txt("নেই", "None")}</span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right font-medium text-slate-300">
                          {formatCurrency(cust.openingBalance || 0)}
                        </td>

                        <td className="py-3 px-4 text-right">
                          {due > 0 ? (
                            <div className="inline-flex flex-col items-end">
                              <span className="font-black text-rose-400 px-2 py-0.5 rounded bg-rose-500/10 border border-rose-500/20">
                                {formatCurrency(due)} {txt("বাকি", "Due")}
                              </span>
                              <span className="text-[10px] text-rose-400/80 font-medium">
                                {txt("বকেয়া পাওনা", "Outstanding Due")}
                              </span>
                            </div>
                          ) : rawClosing > 0 ? (
                            <div className="inline-flex flex-col items-end">
                              <span className="font-bold text-sky-400 px-2 py-0.5 rounded bg-sky-500/10 border border-sky-500/20">
                                +{formatCurrency(rawClosing)} {txt("অগ্রিম", "Advance")}
                              </span>
                              <span className="text-[10px] text-sky-400/80">{txt("অগ্রিম জমা", "Advance")}</span>
                            </div>
                          ) : (
                            <span className="font-medium text-emerald-400 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20">
                              {txt("বাকি নেই (৳০)", "Cleared (৳0)")}
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-center">
                          <button
                            onClick={() => handleRunAICreditCheck(cust)}
                            disabled={evaluatingId === cust.id}
                            className="px-2 py-1 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 text-purple-300 text-[11px] font-medium inline-flex items-center gap-1 transition-colors"
                            title={txt("জেমিনাই এআই দিয়ে ক্রেতার ক্রেডিট মূল্যায়ন করুন", "Analyze customer credit rating with Gemini AI")}
                          >
                            <Sparkles className="w-3 h-3 text-slate-400" />
                            <span className="text-slate-400">
                              {evaluatingId === cust.id ? txt("যাচাই হচ্ছে...", "Analyzing...") : txt("স্কোর", "Score")}
                            </span>
                          </button>
                        </td>

                        <td className="py-3 px-4 text-right">
                          <div className="relative inline-block text-left action-menu-container">
                            <button
                              type="button"
                              onClick={() => setActiveMenuId(activeMenuId === cust.id ? null : (cust.id || ""))}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                              title={txt("কাস্টমার অপশন", "Customer Actions")}
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>

                            {activeMenuId === cust.id && (
                              <div className="absolute right-0 top-full mt-1 w-56 rounded-xl bg-slate-900 border border-slate-700/80 shadow-2xl z-50 py-1 overflow-hidden backdrop-blur-md text-left">
                                {/* Process Due Payment */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveMenuId(null);
                                    handleOpenPayment(cust);
                                  }}
                                  className="w-full px-3 py-2 text-left text-xs font-semibold text-emerald-400 hover:bg-emerald-500/10 flex items-center gap-2.5 transition-colors cursor-pointer"
                                >
                                  <Banknote className="w-3.5 h-3.5 text-emerald-400" />
                                  <span>{txt("পেমেন্ট জমা নিন", "Collect Payment")}</span>
                                </button>

                                {/* View Ledger Statement */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveMenuId(null);
                                    handleOpenLedger(cust);
                                  }}
                                  className="w-full px-3 py-2 text-left text-xs font-semibold text-indigo-300 hover:bg-indigo-500/10 flex items-center gap-2.5 transition-colors cursor-pointer"
                                >
                                  <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
                                  <span>{txt("হিসাব খাতা দেখুন", "View Ledger")}</span>
                                </button>

                                {/* WhatsApp Due Reminder */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveMenuId(null);
                                    handleOpenWhatsAppReminder(cust);
                                  }}
                                  className="w-full px-3 py-2 text-left text-xs font-semibold text-emerald-400 hover:bg-emerald-500/10 flex items-center gap-2.5 transition-colors cursor-pointer"
                                >
                                  <WhatsAppIcon className="w-3.5 h-3.5 text-emerald-400" />
                                  <span>{txt("হোয়াটসঅ্যাপ তাগাদা", "WhatsApp Reminder")}</span>
                                </button>

                                {/* Print Single Statement */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveMenuId(null);
                                    handleOpenCustomerPdf(cust);
                                  }}
                                  className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-200 hover:bg-slate-800 flex items-center gap-2.5 transition-colors cursor-pointer"
                                >
                                  <Printer className="w-3.5 h-3.5 text-slate-400" />
                                  <span>{txt("স্টেটমেন্ট প্রিন্ট / PDF", "Print Statement (PDF)")}</span>
                                </button>

                                {/* Divider if edit/delete available */}
                                {canEditCustomers && <div className="border-t border-slate-800 my-1" />}

                                {/* Edit Customer */}
                                {canEditCustomers && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveMenuId(null);
                                      handleOpenEdit(cust);
                                    }}
                                    className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-200 hover:bg-slate-800 flex items-center gap-2.5 transition-colors cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5 text-amber-400" />
                                    <span>{txt("কাস্টমার পরিবর্তন", "Edit Customer")}</span>
                                  </button>
                                )}

                                {/* Delete Customer */}
                                {canEditCustomers && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveMenuId(null);
                                      handleOpenDelete(cust);
                                    }}
                                    className="w-full px-3 py-2 text-left text-xs font-semibold text-rose-400 hover:bg-rose-500/10 flex items-center gap-2.5 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                                    <span>{txt("কাস্টমার মুছুন", "Delete Customer")}</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="px-4 py-3 bg-slate-950/60 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
              <div>
                Showing page <span className="font-semibold text-white">{page}</span> of{" "}
                <span className="font-semibold text-white">{totalPages}</span> ({totalCount} total customers)
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-700 transition-colors inline-flex items-center gap-1"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-700 transition-colors inline-flex items-center gap-1"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* ========================================================================= */}
      {/* 1. CREATE CUSTOMER MODAL (POST /api/customers)                            */}
      {/* ========================================================================= */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative">
            <div className="flex items-center justify-between mb-4 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">{txt("নতুন কাস্টমার নিবন্ধন করুন", "Register New Customer")}</h3>
                  <p className="text-[11px] text-slate-400">{txt("বাকি খাতার তালিকায় কাস্টমার যোগ করুন", "Add customer to ledger directory")}</p>
                </div>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Free Tier Notice */}
            <div className="mb-4 p-3 rounded-xl bg-slate-950 border border-indigo-500/20 text-[11px] text-slate-300">
              <span className="font-semibold text-indigo-400">💡 {txt("পরামর্শ:", "Tip:")}</span> {txt("নতুন কাস্টমার যোগ করে তার পূর্বের যেকোনো বকেয়া ব্যালেন্স স্বয়ংক্রিয়ভাবে খাতা স্টেটমেন্টে এন্ট্রি হিসেবে জমা হবে।", "Registers a new customer and automatically logs an initial opening balance in the customer's ledger statement.")}
            </div>

            {formError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleCreateCustomer} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {txt("কাস্টমারের নাম", "Customer Name")} <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder={txt("যেমন: রহিম ট্রেডার্স", "e.g. Rahim Traders")}
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {txt("মোবাইল নম্বর", "Phone Number")} <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder={txt("যেমন: 01711223344", "e.g. 01711223344")}
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {txt("ঠিকানা (ঐচ্ছিক)", "Address (Optional)")}
                </label>
                <input
                  type="text"
                  placeholder={txt("যেমন: মিরপুর-১০, ঢাকা", "e.g. Mirpur-10, Dhaka")}
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {txt("পূর্বের বাকি ব্যালেন্স (Opening Balance ৳)", "Initial Opening Balance (৳)")}
                </label>
                <input
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={formData.openingBalance}
                  onChange={(e) => setFormData({ ...formData, openingBalance: parseFloat(e.target.value) || 0 })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500 font-mono"
                />
                <span className="text-[10px] text-slate-500 mt-1 block">
                  {txt("কাস্টমারের লেজার স্টেটমেন্টে শুরুর উদ্বৃত্ত হিসেবে সংরক্ষিত হবে।", "Logged as initial 'opening' ledger balance statement entry.")}
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  disabled={formLoading}
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed text-slate-300 font-semibold rounded-xl transition-colors"
                >
                  {txt("বাতিল", "Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={formLoading}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-colors shadow-sm"
                >
                  {formLoading ? txt("সংরক্ষণ হচ্ছে...", "Creating...") : txt("কাস্টমার সংরক্ষণ করুন", "Save Customer")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. EDIT CUSTOMER MODAL (PUT /api/customers/:id)                           */}
      {/* ========================================================================= */}
      {showEditModal && activeCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative">
            <div className="flex items-center justify-between mb-4 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-sky-500/20 text-sky-400 flex items-center justify-center">
                  <Pencil className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">{txt("কাস্টমার তথ্য সম্পাদনা", "Edit Customer Profile")}</h3>
                  <p className="text-[11px] text-slate-400">{activeCustomer.name}</p>
                </div>
              </div>
              <button
                onClick={() => setShowEditModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleUpdateCustomer} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {txt("কাস্টমারের নাম", "Customer Name")} <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  {txt("মোবাইল নম্বর", "Phone Number")} <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">{txt("ঠিকানা", "Address")}</label>
                <input
                  type="text"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  disabled={formLoading}
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed text-slate-300 font-semibold rounded-xl transition-colors"
                >
                  {txt("বাতিল", "Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={formLoading}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-colors shadow-sm"
                >
                  {formLoading ? txt("আপডেট হচ্ছে...", "Updating...") : txt("আপডেট করুন", "Save Changes")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. SOFT DELETE MODAL (DELETE /api/customers/:id)                           */}
      {/* ========================================================================= */}
      {showDeleteModal && activeCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-rose-500/30 rounded-2xl max-w-md w-full p-6 shadow-2xl relative">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">{txt("কাস্টমার ট্র্যাশে পাঠান", "Move Customer to Trash")}</h3>
                <p className="text-[11px] text-slate-400">{txt("কাস্টমার সাময়িকভাবে মুছে ফেলুন", "Soft-delete customer record")}</p>
              </div>
            </div>

            <div className="space-y-2 text-xs text-slate-300 mb-6 bg-slate-950/60 p-4 rounded-xl border border-slate-800">
              <p>
                {txt("আপনি কি নিশ্চিত যে আপনি", "Are you sure you want to delete")}{" "}
                <span className="font-bold text-white">{activeCustomer.name}</span> {txt("কে মুছে ফেলতে চান?", "")}
              </p>
              <p className="text-slate-400 text-[11px]">
                {txt("এটি কাস্টমার প্রোফাইল এবং তার যাবতীয় লেনদেন খাতা সাময়িকভাবে রিসাইকেল বিনে পাঠিয়ে দেবে। পরবর্তীতে যেকোনো সময় রিস্টোর করা যাবে।", "This will soft-delete the customer profile and its associated ledger statement records to the Recycle Bin. You can restore them anytime from the Recycle Bin.")}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={formLoading}
                onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed text-slate-300 text-xs font-semibold rounded-xl transition-colors"
              >
                {txt("বাতিল", "Cancel")}
              </button>
              <button
                type="button"
                onClick={handleDeleteCustomer}
                disabled={formLoading}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-xl transition-colors"
              >
                {formLoading ? txt("মুছে ফেলা হচ্ছে...", "Deleting...") : txt("ট্র্যাশে পাঠান", "Move to Trash")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. CUSTOMER LEDGER STATEMENT MODAL (GET /api/customers/:id/ledger)       */}
      {/* ========================================================================= */}
      {showLedgerModal && activeCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-5xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="bg-slate-950 border-b border-slate-800 px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <span>{activeCustomer.name}</span>
                    <span className="text-xs font-normal text-slate-400 font-mono">({activeCustomer.phone})</span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    {txt("কাস্টমার হিসাব খাতা ও লেনদেন বিবরণী", "Customer Ledger Statement History (হিসাব খাতা ও লেনদেন বিবরণী)")}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                <button
                  onClick={() => handleOpenPayment(activeCustomer)}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shadow-sm whitespace-nowrap shrink-0"
                  title={txt("কাস্টমারের বকেয়া টাকা জমা নিন", "Collect Customer Due Payment")}
                >
                  <Banknote className="w-3.5 h-3.5" />
                  {txt("পেমেন্ট জমা", "Collect Payment")}
                </button>

                <button
                  onClick={() => handleOpenWhatsAppReminder(activeCustomer)}
                  className="keep-white px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400/40 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 shadow-sm"
                  style={{ color: "#ffffff" }}
                  title={txt("হোয়াটসঅ্যাপে বাকি তাগাদা পাঠান", "Send WhatsApp Due Reminder")}
                >
                  <WhatsAppIcon className="w-3.5 h-3.5" style={{ color: "#ffffff", fill: "currentColor" }} />
                  <span style={{ color: "#ffffff" }} className="font-medium">{txt("বাকি তাগাদা", "Due Reminder")}</span>
                </button>

                {canExportExcel && (
                  <button
                    onClick={handleExportSingleLedger}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-400" />
                    CSV
                  </button>
                )}

                <button
                  onClick={() => handleOpenCustomerPdf(activeCustomer, ledgerStartDate, ledgerEndDate)}
                  className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  title={txt("কাস্টমার লেজার স্টেটমেন্ট প্রিন্ট করুন (তারিখ অনুযায়ী ফিল্টারসহ)", "Print Customer Ledger Statement (with date filter)")}
                >
                  <Printer className="w-3.5 h-3.5" />
                  {txt("স্টেটমেন্ট প্রিন্ট", "Print Statement")}
                </button>

                <button
                  onClick={() => setShowLedgerModal(false)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors ml-1 shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Quick KPI Bar */}
            <div className="bg-slate-950/40 px-6 py-3 border-b border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-[10px] text-slate-500 uppercase font-semibold block">{txt("পূর্বের ব্যালেন্স (Opening)", "Opening Balance")}</span>
                <span className="font-bold text-white text-sm font-mono">
                  {formatCurrency(activeCustomer.openingBalance || 0)}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 uppercase font-semibold block">{txt("বর্তমান নিট ব্যালেন্স", "Current Net Balance")}</span>
                <span className="font-bold text-white text-sm font-mono">
                  {formatCurrency(activeCustomer.closingBalance || 0)}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-rose-400 uppercase font-semibold block">{txt("বকেয়া বাকি (Outstanding Due)", "Outstanding Due (বাকি)")}</span>
                <span className="font-black text-rose-400 text-sm font-mono">
                  {formatCurrency(getDueAmount(activeCustomer))}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 uppercase font-semibold block">{txt("ঠিকানা", "Address")}</span>
                <span className="text-slate-300 truncate block">
                  {activeCustomer.address || txt("ঠিকানা দেওয়া হয়নি", "No address specified")}
                </span>
              </div>
            </div>

            {/* Filters Row */}
            <div className="p-4 border-b border-slate-800 bg-slate-900/60 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span className="text-slate-400 text-[11px]">{txt("হতে:", "From:")}</span>
                  <input
                    type="date"
                    value={ledgerStartDate}
                    onChange={(e) => setLedgerStartDate(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-white text-xs focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-slate-400 text-[11px]">{txt("পর্যন্ত:", "To:")}</span>
                  <input
                    type="date"
                    value={ledgerEndDate}
                    onChange={(e) => setLedgerEndDate(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-white text-xs focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <select
                  value={ledgerSortOrder}
                  onChange={(e) => {
                    const newOrder = e.target.value as "asc" | "desc";
                    setLedgerSortOrder(newOrder);
                    loadLedger(activeCustomer.id, 1, ledgerStartDate, ledgerEndDate, newOrder);
                  }}
                  className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-slate-300 text-xs focus:outline-none focus:border-indigo-500"
                >
                  <option value="asc">{txt("তারিখ: পুরাতন আগে", "Date: Oldest First")}</option>
                  <option value="desc">{txt("তারিখ: নতুন আগে", "Date: Newest First")}</option>
                </select>

                <button
                  onClick={() =>
                    loadLedger(activeCustomer.id, 1, ledgerStartDate, ledgerEndDate, ledgerSortOrder)
                  }
                  className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors font-medium"
                >
                  {txt("ফিল্টার", "Filter")}
                </button>

                {(ledgerStartDate || ledgerEndDate) && (
                  <button
                    onClick={() => {
                      setLedgerStartDate("");
                      setLedgerEndDate("");
                      loadLedger(activeCustomer.id, 1, "", "", ledgerSortOrder);
                    }}
                    className="text-slate-400 hover:text-white text-[11px] underline"
                  >
                    {txt("ফিল্টার রিসেট", "Clear Filter")}
                  </button>
                )}
              </div>

              <div className="text-[11px] text-slate-400">
                {txt("মোট বিবরণী:", "Total Statements:")} <span className="font-semibold text-white">{ledgerEntries.length}</span>
              </div>
            </div>

            {/* Statement Table */}
            <div className="flex-1 overflow-y-auto p-4">
              <div className="rounded-xl border border-slate-800 overflow-hidden bg-slate-950/40">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950/80 text-slate-400 uppercase font-semibold border-b border-slate-800">
                    <tr>
                      <th className="py-2.5 px-4">{txt("তারিখ ও সময়", "Date & Time")}</th>
                      <th className="py-2.5 px-4">{txt("ধরন", "Type")}</th>
                      <th className="py-2.5 px-4">{txt("বিবরণ / রেফারেন্স", "Description / Reference")}</th>
                      <th className="py-2.5 px-4 text-right">{txt("টাকার পরিমাণ (৳)", "Amount (৳)")}</th>
                      <th className="py-2.5 px-4 text-right">{txt("পূর্বের স্থিতি", "Prev Balance")}</th>
                      <th className="py-2.5 px-4 text-right">{txt("নতুন স্থিতি", "New Balance")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {ledgerLoading ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-500">
                          <RefreshCw className="w-4 h-4 animate-spin mx-auto mb-1 text-indigo-400" />
                          Loading ledger statements...
                        </td>
                      </tr>
                    ) : ledgerEntries.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-500">
                          <BookOpen className="w-6 h-6 mx-auto mb-2 opacity-30" />
                          {txt("এই কাস্টমারের কোনো লেজার স্টেটমেন্ট পাওয়া যায়নি।", "No ledger statement records found for this customer.")}
                        </td>
                      </tr>
                    ) : (
                      ledgerEntries.map((entry) => {
                        const amountNum = Number(entry.amount || 0);
                        const isNegative = amountNum < 0;

                        return (
                          <tr key={entry.id} className="hover:bg-slate-800/30 transition-colors">
                            <td className="py-2.5 px-4 text-slate-300 font-mono text-[11px]">
                              {formatDate(entry.date)}
                            </td>

                            <td className="py-2.5 px-4">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                  entry.type === "opening"
                                    ? "bg-sky-500/20 text-sky-400 border border-sky-500/30"
                                    : entry.type === "sale"
                                    ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                                    : entry.type === "return"
                                    ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                                    : "bg-purple-500/20 text-purple-400 border border-purple-500/30"
                                }`}
                              >
                                {entry.type === "opening" ? txt("প্রারম্ভিক", "opening") : entry.type === "sale" ? txt("বিক্রয়", "sale") : entry.type === "payment" ? txt("পেমেন্ট", "payment") : entry.type}
                              </span>
                            </td>

                            <td className="py-2.5 px-4 text-white font-medium max-w-sm">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span>{entry.description}</span>
                                {entry.type === "payment" && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedPaymentDetail({
                                        id: entry.id,
                                        customerName: activeCustomer.name,
                                        customerPhone: activeCustomer.phone,
                                        amount: entry.amount,
                                        paymentMethod: entry.description.toLowerCase().includes("bkash")
                                          ? "bKash"
                                          : entry.description.toLowerCase().includes("nagad")
                                          ? "Nagad"
                                          : entry.description.toLowerCase().includes("card")
                                          ? "Card"
                                          : entry.description.toLowerCase().includes("bank")
                                          ? "Bank"
                                          : "Cash",
                                        date: entry.date,
                                        receivedBy: "Shop Admin",
                                        description: entry.description,
                                        previousBalance: entry.previousBalance,
                                        newBalance: entry.newBalance,
                                        referenceId: entry.referenceId,
                                      })
                                    }
                                    className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400/40 shadow-sm transition-colors inline-flex items-center gap-1 shrink-0"
                                    title={txt("পেমেন্ট বিবরণ দেখুন", "View Payment Details")}
                                  >
                                    <Receipt className="w-3 h-3 text-white" />
                                    <span className="text-white">{txt("রসিদ / বিবরণ", "Details")}</span>
                                  </button>
                                )}
                              </div>
                              {entry.referenceId && (
                                <div className="text-[10px] text-slate-400 font-mono mt-0.5 flex items-center gap-1.5">
                                  {entry.type === "sale" ? (
                                    <span className="text-amber-400/90 font-medium">
                                      {txt("ইনভয়েস নং:", "Invoice No:")} INV-{entry.referenceId.slice(-6).toUpperCase()}
                                    </span>
                                  ) : entry.type === "payment" ? (
                                    <span className="text-emerald-400/90 font-medium">
                                      {txt("পেমেন্ট ভাউচার:", "Voucher:")} PAY-{entry.referenceId.slice(-6).toUpperCase()}
                                    </span>
                                  ) : entry.type === "return" ? (
                                    <span className="text-sky-400/90 font-medium">
                                      {txt("ফেরত মেমো:", "Return Memo:")} RET-{entry.referenceId.slice(-6).toUpperCase()}
                                    </span>
                                  ) : (
                                    <span className="text-slate-400">
                                      {txt("রেফারেন্স:", "Ref:")} #{entry.referenceId.slice(-6).toUpperCase()}
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>

                            <td className="py-2.5 px-4 text-right font-mono font-bold">
                              <span className={isNegative ? "text-rose-400" : "text-emerald-400"}>
                                {isNegative ? "" : "+"}
                                {formatCurrency(entry.amount)}
                              </span>
                            </td>

                            <td className="py-2.5 px-4 text-right text-slate-400 font-mono">
                              {formatCurrency(entry.previousBalance)}
                            </td>

                            <td className="py-2.5 px-4 text-right font-mono font-bold text-white">
                              {formatCurrency(entry.newBalance)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Ledger Pagination */}
            {ledgerTotalPages > 1 && (
              <div className="px-6 py-3 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 shrink-0">
                <div>
                  {txt("পৃষ্ঠা", "Page")} <span className="font-semibold text-white">{ledgerPage}</span> {txt("এর মধ্যে", "of")}{" "}
                  <span className="font-semibold text-white">{ledgerTotalPages}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    disabled={ledgerPage <= 1}
                    onClick={() => {
                      const newPg = Math.max(1, ledgerPage - 1);
                      setLedgerPage(newPg);
                      loadLedger(activeCustomer.id, newPg, ledgerStartDate, ledgerEndDate, ledgerSortOrder);
                    }}
                    className="px-2.5 py-1 rounded bg-slate-800 border border-slate-700 text-white disabled:opacity-40"
                  >
                    {txt("পূর্ববর্তী", "Prev")}
                  </button>
                  <button
                    disabled={ledgerPage >= ledgerTotalPages}
                    onClick={() => {
                      const newPg = Math.min(ledgerTotalPages, ledgerPage + 1);
                      setLedgerPage(newPg);
                      loadLedger(activeCustomer.id, newPg, ledgerStartDate, ledgerEndDate, ledgerSortOrder);
                    }}
                    className="px-2.5 py-1 rounded bg-slate-800 border border-slate-700 text-white disabled:opacity-40"
                  >
                    {txt("পরবর্তী", "Next")}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4.1 CUSTOMER PAYMENT COLLECTION MODAL (POST /api/payments)                */}
      {/* ========================================================================= */}
      {showPaymentModal && activeCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 relative overflow-hidden">
            {/* Top Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-800 text-emerald-400 flex items-center justify-center border border-slate-700/60">
                  <Banknote className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    {txt("কাস্টমার বকেয়া পেমেন্ট জমা", "Collect Customer Due Payment")}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {txt("বকেয়া টাকা জমা নিন ও লেজারে এন্ট্রি করুন", "Process payment against outstanding balance")}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowPaymentModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Customer Summary Card */}
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 mb-5 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-xs text-slate-400 font-medium">{txt("কাস্টমারের নাম:", "Customer Name:")}</span>
                <span className="text-xs font-bold text-white">{activeCustomer.name}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-xs text-slate-400 font-medium">{txt("ফোন নম্বর:", "Phone:")}</span>
                <span className="text-xs font-mono text-slate-300">{activeCustomer.phone}</span>
              </div>
              <div className="flex justify-between items-center pt-2 border-t border-slate-800">
                <span className="text-xs text-rose-400 font-semibold">{txt("বর্তমান বকেয়া বাকি:", "Current Outstanding Due:")}</span>
                <span className="text-sm font-black font-mono text-rose-400">
                  {formatCurrency(getDueAmount(activeCustomer))}
                </span>
              </div>
              <div className="flex justify-between items-center text-[11px] text-slate-500">
                <span>{txt("লেজার স্থিতি (Closing Balance):", "Closing Balance:")}</span>
                <span className="font-mono">{formatCurrency(activeCustomer.closingBalance || 0)}</span>
              </div>
            </div>

            {/* Error Message */}
            {paymentError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{paymentError}</span>
              </div>
            )}

            {/* Payment Form */}
            <form onSubmit={handleSubmitPayment} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {txt("পেমেন্টের পরিমাণ (৳) *", "Payment Amount (৳) *")}
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">৳</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    placeholder={txt("উদাঃ ৫০০", "e.g. 500")}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-4 py-2.5 text-sm font-bold text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500 font-mono transition-colors"
                  />
                </div>
                {/* Quick Due Fill Buttons */}
                {getDueAmount(activeCustomer) > 0 && (
                  <div className="flex items-center gap-2 mt-2">
                    <button
                      type="button"
                      onClick={() => setPaymentAmount(String(getDueAmount(activeCustomer)))}
                      className="text-[11px] px-2.5 py-1 rounded-lg bg-transparent hover:bg-slate-800 text-emerald-400 border border-emerald-500/40 transition-colors"
                    >
                      {txt("সম্পূর্ণ বকেয়া (Full Due)", "Full Due")}: {formatCurrency(getDueAmount(activeCustomer))}
                    </button>
                    {getDueAmount(activeCustomer) > 500 && (
                      <button
                        type="button"
                        onClick={() => setPaymentAmount(String(Math.round(getDueAmount(activeCustomer) / 2)))}
                        className="text-[11px] px-2.5 py-1 rounded-lg bg-transparent hover:bg-slate-800 text-slate-300 border border-slate-800 transition-colors"
                      >
                        50% Due: {formatCurrency(Math.round(getDueAmount(activeCustomer) / 2))}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Payment Method Selector - Plain no bg, color only when selected */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {txt("পেমেন্ট মেথড (Payment Method) *", "Payment Method *")}
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {[
                    { id: "cash", label: "Cash", sub: "নগদ", activeClass: "border-emerald-500 text-emerald-400 bg-emerald-500/10" },
                    { id: "bkash", label: "bKash", sub: "বিকাশ", activeClass: "border-pink-500 text-pink-400 bg-pink-500/10" },
                    { id: "nagad", label: "Nagad", sub: "নগদ", activeClass: "border-orange-500 text-orange-400 bg-orange-500/10" },
                    { id: "card", label: "Card", sub: "কার্ড", activeClass: "border-indigo-500 text-indigo-400 bg-indigo-500/10" },
                    { id: "bank", label: "Bank", sub: "ব্যাংক", activeClass: "border-blue-500 text-blue-400 bg-blue-500/10" },
                  ].map((m) => {
                    const isSelected = paymentMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentMethod(m.id)}
                        className={`p-2.5 rounded-xl text-center border transition-all ${
                          isSelected
                            ? `${m.activeClass} font-bold`
                            : "bg-transparent text-slate-400 border-slate-800 hover:border-slate-700 hover:text-white"
                        }`}
                      >
                        <div className="text-xs font-bold leading-tight">{m.label}</div>
                        <div className="text-[10px] opacity-75">{m.sub}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Payment Purpose / Summary Note Field (Local reference only — not persisted by backend API) */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {txt("জমার বিবরণ / নোট (ঐচ্ছিক — শুধু এই পর্দার জন্য)", "Payment Note (Optional — local only)")}
                </label>
                <input
                  type="text"
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  placeholder={txt("কী বাবদ টাকা জমা দিল? (সার্ভারে সংরক্ষিত হয় না)", "Local reference only (not stored on server)")}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500 transition-colors"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800 mt-2">
                <button
                  type="button"
                  disabled={paymentLoading}
                  onClick={() => setShowPaymentModal(false)}
                  className="px-4 py-2.5 bg-transparent hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed text-slate-300 text-xs font-semibold rounded-xl border border-slate-800 transition-colors cursor-pointer"
                >
                  {txt("বাতিল", "Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={paymentLoading || !paymentAmount || toMoney(paymentAmount) <= 0}
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl flex items-center gap-2 transition-colors cursor-pointer"
                >
                  {paymentLoading ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      {txt("জমা হচ্ছে...", "Processing...")}
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      {txt("পেমেন্ট জমা নিশ্চিত করুন", "Confirm Payment Collection")}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4.2 CUSTOMER PAYMENTS COLLECTION HISTORY MODAL (GET /api/payments)       */}
      {/* ========================================================================= */}
      {showPaymentHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-5xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="bg-slate-950 border-b border-slate-800 px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    {activeCustomer
                      ? txt(`${activeCustomer.name} - এর পেমেন্ট জমার হিস্ট্রি`, `${activeCustomer.name} - Payment History`)
                      : txt("সকল কাস্টমারের পেমেন্ট কালেকশন হিস্ট্রি", "Customer Payment Collections History")}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {txt("সকল সংগৃহীত বকেয়া পেমেন্টের তালিকা ও হিসাব", "Customer due payments collection history")}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {activeCustomer && (
                  <button
                    onClick={() => {
                      setActiveCustomer(null);
                      setPaymentHistoryPage(1);
                      loadPaymentHistory(undefined, 1, paymentHistoryMethodFilter, paymentHistoryStartDate, paymentHistoryEndDate);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors"
                  >
                    {txt("সকল কাস্টমার দেখুন", "View All Customers")}
                  </button>
                )}
                <button
                  onClick={() => setShowPaymentHistoryModal(false)}
                  className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors ml-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="p-4 border-b border-slate-800 bg-slate-900/60 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                {/* Method Filter */}
                <select
                  value={paymentHistoryMethodFilter}
                  onChange={(e) => {
                    const newMethod = e.target.value;
                    setPaymentHistoryMethodFilter(newMethod);
                    setPaymentHistoryPage(1);
                    loadPaymentHistory(activeCustomer?.id, 1, newMethod, paymentHistoryStartDate, paymentHistoryEndDate);
                  }}
                  className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-300 text-xs focus:outline-none focus:border-emerald-500"
                >
                  <option value="">{txt("সকল পেমেন্ট মেথড", "All Payment Methods")}</option>
                  <option value="cash">Cash (নগদ)</option>
                  <option value="bkash">bKash (বিকাশ)</option>
                  <option value="nagad">Nagad (নগদ)</option>
                  <option value="card">Card (কার্ড)</option>
                  <option value="bank">Bank (ব্যাংক)</option>
                </select>

                {/* Date range filter */}
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span className="text-slate-400 text-[11px]">{txt("হতে:", "From:")}</span>
                  <input
                    type="date"
                    value={paymentHistoryStartDate}
                    onChange={(e) => setPaymentHistoryStartDate(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-white text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-slate-400 text-[11px]">{txt("পর্যন্ত:", "To:")}</span>
                  <input
                    type="date"
                    value={paymentHistoryEndDate}
                    onChange={(e) => setPaymentHistoryEndDate(e.target.value)}
                    className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-white text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <button
                  onClick={() =>
                    loadPaymentHistory(
                      activeCustomer?.id,
                      1,
                      paymentHistoryMethodFilter,
                      paymentHistoryStartDate,
                      paymentHistoryEndDate
                    )
                  }
                  className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors font-semibold"
                >
                  {txt("ফিল্টার", "Filter")}
                </button>

                {(paymentHistoryStartDate || paymentHistoryEndDate || paymentHistoryMethodFilter) && (
                  <button
                    onClick={() => {
                      setPaymentHistoryStartDate("");
                      setPaymentHistoryEndDate("");
                      setPaymentHistoryMethodFilter("");
                      setPaymentHistoryPage(1);
                      loadPaymentHistory(activeCustomer?.id, 1, "", "", "");
                    }}
                    className="text-slate-400 hover:text-white text-[11px] underline"
                  >
                    {txt("রিসেট", "Clear Filter")}
                  </button>
                )}
              </div>

              <div className="text-[11px] text-slate-400">
                {txt("মোট পেমেন্ট ট্রানজেকশন:", "Total Payments:")}{" "}
                <span className="font-semibold text-white">{paymentHistoryList.length}</span>
              </div>
            </div>

            {/* Table */}
            <div className="flex-1 overflow-y-auto p-4">
              <div className="rounded-xl border border-slate-800 overflow-hidden bg-slate-950/40">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-950/80 text-slate-400 uppercase font-semibold border-b border-slate-800">
                    <tr>
                      <th className="py-2.5 px-4">{txt("তারিখ ও সময়", "Date & Time")}</th>
                      <th className="py-2.5 px-4">{txt("কাস্টমার", "Customer")}</th>
                      <th className="py-2.5 px-4">{txt("পেমেন্ট মাধ্যম", "Payment Method")}</th>
                      <th className="py-2.5 px-4 text-right">{txt("জমার পরিমাণ (৳)", "Amount Collected (৳)")}</th>
                      <th className="py-2.5 px-4 text-right">{txt("রিসিভড বাই", "Received By")}</th>
                      <th className="py-2.5 px-4 text-center">{txt("অ্যাকশন", "Action")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {paymentHistoryLoading ? (
                      <ShimmerTableRows rows={5} cols={6} />
                    ) : paymentHistoryList.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-slate-500">
                          <History className="w-8 h-8 mx-auto mb-2 opacity-30 text-emerald-400" />
                          {txt("কোনো পেমেন্ট কালেকশন রেকর্ড পাওয়া যায়নি।", "No payment collection records found.")}
                        </td>
                      </tr>
                    ) : (
                      paymentHistoryList.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-800/30 transition-colors">
                          <td className="py-2.5 px-4 text-slate-300 font-mono text-[11px]">
                            {formatDate(item.date)}
                          </td>
                          <td className="py-2.5 px-4 font-semibold text-white">
                            <div>{item.customerName || "Customer"}</div>
                            <div className="text-[10px] text-slate-500 font-mono">ID: {item.customerId?.slice(0, 10)}...</div>
                          </td>
                          <td className="py-2.5 px-4">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                item.paymentMethod?.toLowerCase() === "bkash"
                                  ? "bg-pink-500/20 text-pink-400 border border-pink-500/30"
                                  : item.paymentMethod?.toLowerCase() === "nagad"
                                  ? "bg-orange-500/20 text-orange-400 border border-orange-500/30"
                                  : item.paymentMethod?.toLowerCase() === "card"
                                  ? "bg-blue-500/20 text-blue-400 border border-blue-500/30"
                                  : item.paymentMethod?.toLowerCase() === "bank"
                                  ? "bg-purple-500/20 text-purple-400 border border-purple-500/30"
                                  : "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                              }`}
                            >
                              {item.paymentMethod}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono font-black text-emerald-400 text-sm">
                            +{formatCurrency(item.amount)}
                          </td>
                          <td className="py-2.5 px-4 text-right text-slate-400 font-mono text-[11px]">
                            {item.receivedBy ? item.receivedBy.slice(0, 10) + "..." : "Shop Admin"}
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedPaymentDetail({
                                  id: item.id,
                                  customerName: item.customerName,
                                  amount: item.amount,
                                  paymentMethod: item.paymentMethod,
                                  date: item.date,
                                  receivedBy: item.receivedBy || "Shop Admin",
                                  referenceId: item.id,
                                })
                              }
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px] inline-flex items-center gap-1.5 transition-colors shadow-sm"
                              title={txt("পেমেন্ট বিবরণ দেখুন", "View Payment Details")}
                            >
                              <Receipt className="w-3.5 h-3.5 text-white" />
                              <span className="text-white">{txt("বিবরণ", "Details")}</span>
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Pagination */}
            {paymentHistoryTotalPages > 1 && (
              <div className="px-6 py-3 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 shrink-0">
                <div>
                  {txt("পৃষ্ঠা", "Page")}{" "}
                  <span className="font-semibold text-white">{paymentHistoryPage}</span> {txt("এর মধ্যে", "of")}{" "}
                  <span className="font-semibold text-white">{paymentHistoryTotalPages}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    disabled={paymentHistoryPage <= 1}
                    onClick={() => {
                      const newPg = Math.max(1, paymentHistoryPage - 1);
                      setPaymentHistoryPage(newPg);
                      loadPaymentHistory(
                        activeCustomer?.id,
                        newPg,
                        paymentHistoryMethodFilter,
                        paymentHistoryStartDate,
                        paymentHistoryEndDate
                      );
                    }}
                    className="px-2.5 py-1 rounded bg-slate-800 border border-slate-700 text-white disabled:opacity-40"
                  >
                    {txt("পূর্ববর্তী", "Prev")}
                  </button>
                  <button
                    disabled={paymentHistoryPage >= paymentHistoryTotalPages}
                    onClick={() => {
                      const newPg = Math.min(paymentHistoryTotalPages, paymentHistoryPage + 1);
                      setPaymentHistoryPage(newPg);
                      loadPaymentHistory(
                        activeCustomer?.id,
                        newPg,
                        paymentHistoryMethodFilter,
                        paymentHistoryStartDate,
                        paymentHistoryEndDate
                      );
                    }}
                    className="px-2.5 py-1 rounded bg-slate-800 border border-slate-700 text-white disabled:opacity-40"
                  >
                    {txt("পরবর্তী", "Next")}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4.3 CUSTOMER PAYMENT DETAILS RECEIPT MODAL                                */}
      {/* ========================================================================= */}
      {selectedPaymentDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {txt("পেমেন্ট বিবরণ ও রসিদ", "Payment Details & Receipt")}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {txt("কাস্টমার বকেয়া পরিশোধের সম্পূর্ণ বিবরণ", "Customer payment receipt information")}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedPaymentDetail(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4 space-y-3.5 text-xs">
              <div className="bg-slate-950/70 p-3.5 rounded-xl border border-slate-800 flex items-center justify-between">
                <span className="text-slate-400 font-medium">{txt("পরিশোধের পরিমাণ", "Paid Amount")}:</span>
                <span className="text-lg font-black text-emerald-400 font-mono">
                  {formatCurrency(selectedPaymentDetail.amount || 0)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-slate-950/40 rounded-xl border border-slate-800/80">
                  <span className="text-[10px] text-slate-500 uppercase block font-semibold">
                    {txt("কাস্টমার", "Customer")}
                  </span>
                  <span className="font-bold text-white text-xs mt-0.5 block">
                    {selectedPaymentDetail.customerName || "Customer"}
                  </span>
                  {selectedPaymentDetail.customerPhone && (
                    <span className="text-[11px] text-slate-400 font-mono block">
                      {selectedPaymentDetail.customerPhone}
                    </span>
                  )}
                </div>

                <div className="p-3 bg-slate-950/40 rounded-xl border border-slate-800/80">
                  <span className="text-[10px] text-slate-500 uppercase block font-semibold">
                    {txt("পেমেন্ট মেথড", "Method")}
                  </span>
                  <span className="font-bold text-emerald-400 uppercase text-xs mt-0.5 block">
                    {selectedPaymentDetail.paymentMethod || "Cash"}
                  </span>
                </div>
              </div>

              <div className="p-3 bg-slate-950/40 rounded-xl border border-slate-800/80 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">{txt("তারিখ ও সময়:", "Date & Time:")}</span>
                  <span className="font-mono text-slate-200">
                    {selectedPaymentDetail.date ? formatDate(selectedPaymentDetail.date) : "N/A"}
                  </span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-slate-400">{txt("রিসিভ করেছেন:", "Received By:")}</span>
                  <span className="text-slate-200 font-medium">
                    {selectedPaymentDetail.receivedBy || "Shop Admin"}
                  </span>
                </div>

                {selectedPaymentDetail.referenceId && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">{txt("ভাউচার নং:", "Voucher No:")}</span>
                    <span className="font-mono font-semibold text-emerald-400">
                      PAY-{selectedPaymentDetail.referenceId.slice(-6).toUpperCase()}
                    </span>
                  </div>
                )}

                {selectedPaymentDetail.previousBalance !== undefined && (
                  <div className="flex justify-between items-center pt-2 border-t border-slate-800">
                    <span className="text-slate-400">{txt("পূর্বের ব্যালেন্স:", "Prev Balance:")}</span>
                    <span className="font-mono text-slate-300">
                      {formatCurrency(selectedPaymentDetail.previousBalance)}
                    </span>
                  </div>
                )}

                {selectedPaymentDetail.newBalance !== undefined && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400">{txt("নতুন ব্যালেন্স:", "New Balance:")}</span>
                    <span className="font-mono font-bold text-white">
                      {formatCurrency(selectedPaymentDetail.newBalance)}
                    </span>
                  </div>
                )}
              </div>

              {selectedPaymentDetail.description && (
                <div className="p-3 bg-slate-950/40 rounded-xl border border-slate-800/80">
                  <span className="text-[10px] text-slate-500 uppercase block font-semibold mb-1">
                    {txt("বিবরণ / উদ্দেশ্য", "Description / Purpose")}
                  </span>
                  <p className="text-slate-300 text-xs leading-relaxed">
                    {selectedPaymentDetail.description}
                  </p>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedPaymentDetail(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs rounded-xl transition-colors"
              >
                {txt("বন্ধ করুন", "Close")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. WHATSAPP DIRECT DUE REMINDER MODAL (/due-reminder-link)                */}
      {/* ========================================================================= */}
      {showWhatsAppModal && activeCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-emerald-500/40 rounded-3xl max-w-lg w-full p-6 shadow-2xl relative">
            <div className="flex items-center justify-between mb-4 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                  <WhatsAppIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">{txt("হোয়াটসঅ্যাপ বকেয়া তাগাদা", "WhatsApp Payment Reminder")}</h3>
                  <p className="text-[11px] text-slate-400">{txt("স্বয়ংক্রিয় পেমেন্ট তাগাদা মেসেজ ও লিংক", "Automated payment due reminder link")}</p>
                </div>
              </div>
              <button
                onClick={() => setShowWhatsAppModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {reminderLoading ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-400" />
                {txt("হোয়াটসঅ্যাপ লিংক ও মেসেজ প্রস্তুত হচ্ছে...", "Generating WhatsApp direct link and reminder message...")}
              </div>
            ) : reminderError ? (
              <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs">
                {reminderError}
              </div>
            ) : reminderData ? (
              <div className="space-y-4 text-xs">
                {/* Customer Meta */}
                <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <span className="text-slate-500 block">{txt("কাস্টমার:", "Customer:")}</span>
                    <span className="font-bold text-white text-xs">{reminderData.customerName}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">{txt("মোবাইল নম্বর:", "Clean Phone:")}</span>
                    <span className="font-mono text-emerald-400 font-bold">+{reminderData.cleanPhone}</span>
                  </div>
                  <div className="col-span-2 pt-1 border-t border-slate-850 flex justify-between items-center">
                    <span className="text-slate-400">{txt("বর্তমান বকেয়া বাকি:", "Current Outstanding Due:")}</span>
                    <span className="font-black text-rose-400 text-sm font-mono">
                      {formatCurrency(reminderData.dueAmount)}
                    </span>
                  </div>
                </div>

                {/* WhatsApp Chat Preview Bubble */}
                <div>
                  <span className="text-slate-400 font-medium block mb-1.5 text-[11px]">
                    {txt("হোয়াটসঅ্যাপ মেসেজ প্রিভিউ:", "Pre-filled WhatsApp Message Preview:")}
                  </span>
                  <div className="bg-[#0b141a] p-3.5 rounded-2xl border border-emerald-500/20 text-slate-200 whitespace-pre-wrap font-sans text-xs leading-relaxed relative shadow-inner">
                    <div className="bg-[#005c4b] text-white p-3 rounded-xl rounded-tl-none inline-block max-w-full text-xs shadow">
                      {reminderData.message}
                    </div>
                  </div>
                </div>

                {/* Actions: Send & Copy */}
                <div className="space-y-2 pt-2">
                  <a
                    href={reminderData.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2 shadow-lg shadow-emerald-950"
                  >
                    <WhatsAppIcon className="w-4 h-4" />
                    {txt("হোয়াটসঅ্যাপে ওপেন করুন", "Open in WhatsApp Web / Mobile")}
                    <ExternalLink className="w-3.5 h-3.5 ml-1 opacity-70" />
                  </a>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(reminderData.message);
                        setCopiedMessage(true);
                        setTimeout(() => setCopiedMessage(false), 2500);
                      }}
                      className="py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      {copiedMessage ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedMessage ? txt("মেসেজ কপি হয়েছে!", "Copied Message!") : txt("মেসেজ কপি করুন", "Copy Message")}
                    </button>

                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(reminderData.whatsappUrl);
                        setCopiedLink(true);
                        setTimeout(() => setCopiedLink(false), 2500);
                      }}
                      className="py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedLink ? txt("লিংক কপি হয়েছে!", "Copied Link!") : txt("লিংক কপি করুন", "Copy Link")}
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. AI CREDIT SCORE ASSESSMENT MODAL                                       */}
      {/* ========================================================================= */}
      {selectedCustomerScore && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-purple-500/40 rounded-3xl max-w-md w-full p-6 shadow-2xl relative">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-purple-500/20 text-purple-400 flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Gemini AI Credit Risk Report</h3>
                  <p className="text-[11px] text-slate-400">{selectedCustomerScore.customerName}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedCustomerScore(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-center py-4 bg-slate-950/60 rounded-2xl border border-slate-800 my-4">
              <div className="text-4xl font-black text-purple-400 font-mono">
                {selectedCustomerScore.creditScore} / 100
              </div>
              <span className="inline-block mt-1 px-3 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-400">
                {selectedCustomerScore.riskTier.replace("_", " ")}
              </span>
            </div>

            <div className="space-y-2 text-xs text-slate-300 mb-6">
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span className="text-slate-400">Recommended Credit Limit:</span>
                <span className="font-bold text-white">
                  {formatCurrency(selectedCustomerScore.maxCreditLimit)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800">
                <span className="text-slate-400">Repayment Probability:</span>
                <span className="font-bold text-emerald-400">
                  {selectedCustomerScore.repaymentProbability}
                </span>
              </div>
              <div className="pt-2">
                <span className="text-slate-400 block mb-1">AI Behavior Assessment:</span>
                <p className="text-slate-300 text-[11px] leading-relaxed bg-slate-950 p-3 rounded-xl border border-slate-800/80">
                  {selectedCustomerScore.summary}
                </p>
              </div>
            </div>

            <button
              onClick={() => setSelectedCustomerScore(null)}
              className="w-full py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold transition-colors"
            >
              Close Assessment
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 7. CUSTOMER LEDGER & STATEMENT PRINT / PDF MODAL                         */}
      {/* ========================================================================= */}
      {showPdfModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto print:p-0 print:bg-white">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-4xl w-full max-h-[94vh] flex flex-col shadow-2xl overflow-hidden print:border-none print:shadow-none print:max-h-none print:w-full">
            {/* Top Action Bar */}
            <div className="bg-slate-950 border-b border-slate-800 p-4 sm:px-6 print:hidden shrink-0 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0">
                    <Printer className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      {selectedCustomerForPdf
                        ? txt("কাস্টমার অ্যাকাউন্ট স্টেটমেন্ট (PDF / প্রিন্ট)", "Customer Account Statement (PDF / Print)")
                        : txt("কাস্টমার লেজার ও বাকি রিপোর্ট", "Customer Ledger & Due Report (PDF / Print)")}
                      {selectedCustomerForPdf && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-normal">
                          {pdfFinancials.periodLabel}
                        </span>
                      )}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {txt("প্রিন্ট ফরম্যাট ও তারিখ ফিল্টার নির্বাচন করুন এবং সহজে প্রিন্ট বা PDF সেভ করুন", "Select format & date range, then click Print to save as PDF")}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleDownloadCustomerPdf}
                    disabled={isDownloadingPdf || pdfLedgerLoading}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow transition-colors cursor-pointer"
                  >
                    {isDownloadingPdf ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <FileDown className="w-4 h-4" />
                    )}
                    <span>{isDownloadingPdf ? txt("তৈরি হচ্ছে...", "Generating...") : txt("PDF ডাউনলোড", "Download PDF")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 shadow transition-colors cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>{txt("প্রিন্ট", "Print")}</span>
                  </button>
                  <button
                    onClick={() => setShowPdfModal(false)}
                    className="p-2 text-slate-400 hover:text-white rounded-lg transition-colors"
                    title={txt("বন্ধ করুন", "Close preview")}
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Sub-bar: Format Switcher & Date Filters (for single customer statement) */}
              {selectedCustomerForPdf && (
                <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
                  {/* Format Pills */}
                  <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800 overflow-x-auto">
                    <span className="text-[11px] font-semibold text-slate-400 px-2 shrink-0">
                      {txt("ফরম্যাট:", "Format:")}
                    </span>
                    {(
                      [
                        { id: "classic", label: txt("ট্রেডিশনাল", "Classic") },
                        { id: "modern", label: txt("মডার্ন", "Modern") },
                        { id: "compact", label: txt("কমপ্যাক্ট", "Compact") },
                        { id: "thermal", label: txt("থার্মাল (৮০মিমি)", "Thermal 80mm") },
                      ] as const
                    ).map((fmt) => (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => handleSelectPdfFormat(fmt.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all shrink-0 ${
                          statementFormat === fmt.id
                            ? "bg-indigo-600 text-white shadow-sm font-semibold"
                            : "text-slate-300 hover:text-white hover:bg-slate-800"
                        }`}
                      >
                        {fmt.label}
                      </button>
                    ))}
                  </div>

                  {/* Date Filter Inputs */}
                  <div className="flex items-center gap-2 bg-slate-900 px-2.5 py-1 rounded-xl border border-slate-800">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-slate-400">{txt("শুরু:", "From:")}</span>
                      <input
                        type="date"
                        value={pdfStartDate}
                        onChange={(e) => handleApplyPdfDateFilter(e.target.value, pdfEndDate)}
                        className="bg-slate-800 border border-slate-700 text-white text-[11px] rounded px-1.5 py-0.5 focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-slate-400">{txt("শেষ:", "To:")}</span>
                      <input
                        type="date"
                        value={pdfEndDate}
                        onChange={(e) => handleApplyPdfDateFilter(pdfStartDate, e.target.value)}
                        className="bg-slate-800 border border-slate-700 text-white text-[11px] rounded px-1.5 py-0.5 focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    {(pdfStartDate || pdfEndDate) && (
                      <button
                        type="button"
                        onClick={() => handleApplyPdfDateFilter("", "")}
                        className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 transition-colors flex items-center gap-1"
                        title={txt("সব তারিখ দেখান", "Reset to all-time statement")}
                      >
                        <X className="w-3 h-3" />
                        {txt("সব লেনদেন", "All Time")}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Document Preview Container */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-950/40 print:p-0 print:bg-white print:overflow-visible">
              <div
                id="printable-customer-report"
                className={`bg-white text-slate-900 shadow-lg mx-auto ${
                  statementFormat === "thermal"
                    ? "max-w-[80mm] is-thermal p-3 font-mono text-[11px] leading-tight space-y-2.5 rounded-lg print:shadow-none print:rounded-none print:p-1"
                    : statementFormat === "compact"
                    ? "max-w-4xl p-4 sm:p-5 text-[11px] font-sans space-y-4 rounded-xl min-h-[600px] print:shadow-none print:rounded-none print:p-3 print:max-w-none"
                    : "max-w-4xl p-6 sm:p-8 text-xs font-sans space-y-6 rounded-xl min-h-[650px] print:shadow-none print:rounded-none print:p-4 print:max-w-none"
                }`}
              >
                {/* Single Customer Statement vs Bulk Overview */}
                {selectedCustomerForPdf ? (
                  <>
                    {/* ========================================================= */}
                    {/* FORMAT 1: CLASSIC TRADITIONAL ACCOUNTING LEDGER           */}
                    {/* ========================================================= */}
                    {statementFormat === "classic" && (
                      <div className="space-y-6">
                        {/* Document Header */}
                        <div className="border-b-2 border-slate-900 pb-5">
                          <div className="flex justify-between items-start gap-4">
                            <div className="flex items-start gap-3.5">
                              {pdfLogoUrl && isSafeImageUrl(pdfLogoUrl) && (
                                <img
                                  src={pdfLogoUrl}
                                  alt={pdfShopName}
                                  className="w-14 h-14 rounded-lg object-contain border border-slate-200 shrink-0"
                                  onError={(e) => {
                                    (e.target as HTMLElement).style.display = "none";
                                  }}
                                />
                              )}
                              <div>
                                <h1 className="text-xl font-black tracking-tight text-slate-900 uppercase">
                                  {pdfShopName}
                                </h1>
                                <p className="text-[11px] text-slate-700 font-semibold mt-0.5">
                                  Smart Cloud POS & Customer Ledger System
                                </p>
                                {pdfShopAddress && (
                                  <p className="text-[11px] text-slate-600 mt-1">
                                    {pdfShopAddress}
                                  </p>
                                )}
                                {pdfShopPhone && (
                                  <p className="text-[11px] text-slate-600">
                                    Phone: {pdfShopPhone}
                                  </p>
                                )}
                                {pdfShopEmail && (
                                  <p className="text-[10px] text-slate-500">
                                    Email: {pdfShopEmail}
                                  </p>
                                )}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <span className="inline-block bg-slate-900 text-white font-bold px-3 py-1 text-[11px] rounded uppercase tracking-wider mb-1.5">
                                CUSTOMER STATEMENT
                              </span>
                              <p className="text-[11px] text-slate-700">
                                <span className="font-semibold text-slate-900">Period:</span>{" "}
                                <span className="font-medium text-slate-800">{pdfFinancials.periodLabel}</span>
                              </p>
                              <p className="text-[11px] text-slate-700 mt-0.5">
                                <span className="font-semibold text-slate-900">Statement Date:</span>{" "}
                                {new Date().toLocaleDateString("en-GB", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                })}
                              </p>
                              <p className="text-[11px] text-slate-700 mt-0.5">
                                <span className="font-semibold text-slate-900">Generated By:</span>{" "}
                                <span className="font-medium text-slate-800">{personName}</span>
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Customer Information Table */}
                        <table className="w-full text-left text-xs border-collapse border border-black">
                          <tbody>
                            <tr>
                              <td className="w-1/6 bg-slate-100 font-bold uppercase text-[10px] text-black px-3 py-2 border border-black">
                                Customer Name:
                              </td>
                              <td className="w-2/6 font-bold text-black text-xs px-3 py-2 border border-black">
                                {selectedCustomerForPdf.name}
                              </td>
                              <td className="w-1/6 bg-slate-100 font-bold uppercase text-[10px] text-black px-3 py-2 border border-black">
                                Phone Number:
                              </td>
                              <td className="w-2/6 font-mono font-medium text-black px-3 py-2 border border-black">
                                {selectedCustomerForPdf.phone}
                              </td>
                            </tr>
                            <tr>
                              <td className="bg-slate-100 font-bold uppercase text-[10px] text-black px-3 py-2 border border-black">
                                Address:
                              </td>
                              <td colSpan={3} className="text-black px-3 py-2 border border-black">
                                {selectedCustomerForPdf.address || "N/A"}
                              </td>
                            </tr>
                          </tbody>
                        </table>

                        {/* Financial Balances Summary - Structured Table */}
                        <table className="w-full text-left text-xs border-collapse border border-black">
                          <thead className="bg-slate-100 text-black font-bold uppercase text-[10px]">
                            <tr>
                              <th className="px-3 py-2 border border-black">Opening Balance (প্রারম্ভিক)</th>
                              <th className="px-3 py-2 border border-black">Total Purchases (মোট চালান)</th>
                              <th className="px-3 py-2 border border-black">Total Paid / Returns (মোট জমা)</th>
                              <th className="px-3 py-2 border border-black bg-slate-200">Outstanding Due (মোট বকেয়া)</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td className="px-3 py-2 font-mono font-bold text-black border border-black">
                                {formatCurrency(pdfFinancials.openingBalance)}
                              </td>
                              <td className="px-3 py-2 font-mono font-bold text-black border border-black">
                                {formatCurrency(pdfFinancials.totalPurchases)}
                              </td>
                              <td className="px-3 py-2 font-mono font-bold text-black border border-black">
                                {formatCurrency(pdfFinancials.totalPaid)}
                              </td>
                              <td className="px-3 py-2 font-mono font-black text-black border-2 border-black bg-slate-50 text-sm">
                                {formatCurrency(pdfFinancials.outstandingDue)}
                              </td>
                            </tr>
                          </tbody>
                        </table>

                        {/* Full Ledger Statement Breakdown Table */}
                        <div className="overflow-hidden">
                          <div className="bg-slate-100 px-3.5 py-2 border-t border-x border-black flex justify-between items-center text-[11px] font-bold text-black uppercase">
                            <span>Customer Account Statement Ledger ({pdfFinancials.periodLabel})</span>
                            <span className="font-normal lowercase text-slate-700 font-mono">
                              {pdfLedgerEntries.length} transaction entries
                            </span>
                          </div>
                          <table className="w-full text-left text-xs border-collapse border border-black">
                            <thead className="bg-slate-100 text-black font-bold uppercase text-[10px]">
                              <tr>
                                <th className="py-2 px-2.5 w-9 text-center border border-black">#</th>
                                <th className="py-2 px-2.5 w-28 border border-black">Date & Time</th>
                                <th className="py-2 px-2.5 w-20 text-center border border-black">Type</th>
                                <th className="py-2 px-2.5 border border-black">Particulars / Description / Ref</th>
                                <th className="py-2 px-2.5 text-right w-24 border border-black">Debit (৳)</th>
                                <th className="py-2 px-2.5 text-right w-24 border border-black">Credit (৳)</th>
                                <th className="py-2 px-2.5 text-right w-28 border border-black">Balance (৳)</th>
                              </tr>
                            </thead>
                            <tbody className="text-black">
                              {pdfLedgerLoading ? (
                                <tr>
                                  <td colSpan={7} className="py-10 text-center text-slate-600 font-medium border border-black">
                                    Loading transaction history statements...
                                  </td>
                                </tr>
                              ) : pdfLedgerEntries.length === 0 ? (
                                <tr>
                                  <td colSpan={7} className="py-8 text-center text-slate-600 border border-black">
                                    <p className="font-semibold text-black">
                                      Opening Balance: {formatCurrency(pdfFinancials.openingBalance)}
                                    </p>
                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                      No sales, returns or payment transactions recorded in this period ({pdfFinancials.periodLabel}).
                                    </p>
                                  </td>
                                </tr>
                              ) : (
                                pdfLedgerEntries.map((entry, idx) => {
                                  const { debitVal, creditVal } = classifyLedgerAmounts(entry);
                                  const balNum = Number(entry.newBalance || 0);

                                  return (
                                    <tr key={entry.id || idx} className="hover:bg-slate-50 break-inside-avoid">
                                      <td className="py-2 px-2.5 text-center text-slate-600 font-mono text-[10px] border border-black">
                                        {idx + 1}
                                      </td>
                                      <td className="py-2 px-2.5 text-black font-mono text-[10px] whitespace-nowrap border border-black">
                                        {formatDate(entry.date)}
                                      </td>
                                      <td className="py-2 px-2.5 text-center whitespace-nowrap border border-black">
                                        <span className="font-semibold text-[9px] uppercase tracking-wider text-black">
                                          {entry.type === "opening"
                                            ? "OPENING"
                                            : entry.type === "sale"
                                            ? "INVOICE"
                                            : entry.type === "payment"
                                            ? "PAYMENT"
                                            : entry.type === "return"
                                            ? "RETURN"
                                            : entry.type.toUpperCase()}
                                        </span>
                                      </td>
                                      <td className="py-2 px-2.5 font-medium text-black border border-black">
                                        <div>{entry.description}</div>
                                        {entry.referenceId && (
                                          <span className="text-[9px] text-slate-600 font-mono block mt-0.5">
                                            {entry.type === "sale"
                                              ? `INV-${entry.referenceId.slice(-6).toUpperCase()}`
                                              : entry.type === "payment"
                                              ? `PAY-${entry.referenceId.slice(-6).toUpperCase()}`
                                              : `REF: ${entry.referenceId.slice(-6).toUpperCase()}`}
                                          </span>
                                        )}
                                      </td>
                                      <td className="py-2 px-2.5 text-right font-mono font-medium text-black whitespace-nowrap border border-black">
                                        {debitVal > 0 ? formatCurrency(debitVal) : "-"}
                                      </td>
                                      <td className="py-2 px-2.5 text-right font-mono font-medium text-black whitespace-nowrap border border-black">
                                        {creditVal > 0 ? formatCurrency(creditVal) : "-"}
                                      </td>
                                      <td className="py-2 px-2.5 text-right font-mono font-bold text-black whitespace-nowrap border border-black">
                                        {balNum < 0 ? (
                                          <span>{formatCurrency(Math.abs(balNum))} Dr</span>
                                        ) : balNum > 0 ? (
                                          <span>{formatCurrency(balNum)} Cr</span>
                                        ) : (
                                          <span>৳0.00</span>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                })
                              )}
                            </tbody>
                            <tfoot className="bg-slate-100 font-bold text-black">
                              <tr>
                                <td colSpan={4} className="py-2 px-2.5 text-right uppercase text-[10px] tracking-wider text-black border border-black">
                                  Period Movements Total:
                                </td>
                                <td className="py-2 px-2.5 text-right font-mono text-black whitespace-nowrap border border-black">
                                  {formatCurrency(pdfFinancials.totalPurchases)}
                                </td>
                                <td className="py-2 px-2.5 text-right font-mono text-black whitespace-nowrap border border-black">
                                  {formatCurrency(pdfFinancials.totalPaid)}
                                </td>
                                <td className="py-2 px-2.5 text-right font-mono text-black whitespace-nowrap border border-black">
                                  {pdfFinancials.outstandingDue > 0 ? (
                                    <span>{formatCurrency(pdfFinancials.outstandingDue)} Dr</span>
                                  ) : (
                                    <span>৳0.00</span>
                                  )}
                                </td>
                              </tr>
                              <tr className="border-t-2 border-black bg-white">
                                <td colSpan={5} className="py-2.5 px-2.5 text-right font-black uppercase text-[11px] text-black tracking-wider border border-black">
                                  Total Outstanding Due Balance Payable (সর্বমোট পরিশোধযোগ্য বকেয়া):
                                </td>
                                <td colSpan={2} className="py-2.5 px-2.5 text-right font-black text-sm font-mono text-black whitespace-nowrap border border-black">
                                  {formatCurrency(pdfFinancials.outstandingDue)}
                                </td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>

                        {/* Signatures */}
                        <div className="pt-6 border-t border-slate-300 mt-6 space-y-6">
                          <div className="flex justify-between items-end pt-6">
                            <div className="text-center">
                              <div className="w-36 border-b border-slate-400 mb-1"></div>
                              <p className="text-[10px] font-semibold text-slate-700 uppercase tracking-wider">
                                Prepared By (Accounts)
                              </p>
                            </div>
                            <div className="text-center">
                              <div className="w-36 border-b border-slate-400 mb-1"></div>
                              <p className="text-[10px] font-semibold text-slate-700 uppercase tracking-wider">
                                Customer Signature
                              </p>
                            </div>
                            <div className="text-center">
                              <div className="w-36 border-b border-slate-400 mb-1"></div>
                              <p className="text-[10px] font-semibold text-slate-700 uppercase tracking-wider">
                                Authorized Signatory & Seal
                              </p>
                            </div>
                          </div>
                          <div className="text-center border-t border-dashed border-slate-200 pt-3">
                            <p className="text-[9px] text-slate-400">
                              System-generated customer ledger & statement from {pdfShopName} • Powered by Inventarioya Cloud.
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* ========================================================= */}
                    {/* FORMAT 2: MODERN CORPORATE EXECUTIVE STATEMENT            */}
                    {/* ========================================================= */}
                    {statementFormat === "modern" && (
                      <div className="space-y-6">
                        {/* Modern Corporate Header */}
                        <div className="flex justify-between items-start border-b border-slate-200 pb-5">
                          <div className="flex items-start gap-4">
                            {pdfLogoUrl && isSafeImageUrl(pdfLogoUrl) ? (
                              <img
                                src={pdfLogoUrl}
                                alt={pdfShopName}
                                className="w-14 h-14 rounded-xl object-contain border border-slate-200 shadow-sm"
                                onError={(e) => {
                                  (e.target as HTMLElement).style.display = "none";
                                }}
                              />
                            ) : (
                              <div className="w-12 h-12 rounded-xl bg-indigo-600 text-white font-black flex items-center justify-center text-xl shadow-sm">
                                {pdfShopName.slice(0, 1).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                                {pdfShopName}
                              </h1>
                              {pdfShopAddress && (
                                <p className="text-xs text-slate-500 mt-0.5">
                                  {pdfShopAddress}
                                </p>
                              )}
                              {(pdfShopPhone || pdfShopEmail) && (
                                <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                                  {pdfShopPhone && <span>Tel: {pdfShopPhone}</span>}
                                  {pdfShopEmail && <span>{pdfShopPhone ? "• " : ""}{pdfShopEmail}</span>}
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="inline-block px-3 py-1 bg-indigo-50 text-indigo-700 font-bold text-xs rounded-full border border-indigo-200 uppercase tracking-wide">
                              Account Statement
                            </span>
                            <p className="text-xs text-slate-500 mt-2">
                              Date:{" "}
                              <span className="font-semibold text-slate-800">
                                {new Date().toLocaleDateString("en-GB", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                })}
                              </span>
                            </p>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              Period: <span className="text-slate-700 font-medium">{pdfFinancials.periodLabel}</span>
                            </p>
                          </div>
                        </div>

                        {/* Customer Info Card */}
                        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap justify-between items-center gap-4">
                          <div className="space-y-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Statement For
                            </span>
                            <h2 className="text-base font-bold text-slate-900">{selectedCustomerForPdf.name}</h2>
                            <p className="text-xs text-slate-600 flex items-center gap-2">
                              <span>Phone: {selectedCustomerForPdf.phone}</span>
                              {selectedCustomerForPdf.address && <span>• {selectedCustomerForPdf.address}</span>}
                            </p>
                          </div>
                          <div className="text-right">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                              Account Status
                            </span>
                            <span
                              className={`inline-block mt-1 px-3 py-1 rounded-full text-xs font-bold ${
                                pdfFinancials.outstandingDue > 0
                                  ? "bg-rose-100 text-rose-800 border border-rose-200"
                                  : "bg-emerald-100 text-emerald-800 border border-emerald-200"
                              }`}
                            >
                              {pdfFinancials.outstandingDue > 0 ? "Outstanding Due" : "Settled / No Due"}
                            </span>
                          </div>
                        </div>

                        {/* 4 Modern KPI Summary Cards */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block">
                              Opening Balance
                            </span>
                            <span className="text-base font-bold text-slate-800 mt-1 block">
                              {formatCurrency(pdfFinancials.openingBalance)}
                            </span>
                            <span className="text-[10px] text-slate-400">Period start balance</span>
                          </div>
                          <div className="p-3.5 rounded-xl bg-indigo-50/50 border border-indigo-100">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-700 block">
                              Total Purchases
                            </span>
                            <span className="text-base font-bold text-indigo-900 mt-1 block">
                              +{formatCurrency(pdfFinancials.totalPurchases)}
                            </span>
                            <span className="text-[10px] text-indigo-500">Invoice debits</span>
                          </div>
                          <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-100">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 block">
                              Total Paid / Return
                            </span>
                            <span className="text-base font-bold text-emerald-900 mt-1 block">
                              -{formatCurrency(pdfFinancials.totalPaid)}
                            </span>
                            <span className="text-[10px] text-emerald-600">Payments & credits</span>
                          </div>
                          <div className="p-3.5 rounded-xl bg-rose-50/60 border border-rose-200">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 block">
                              Outstanding Due
                            </span>
                            <span className="text-lg font-black text-rose-600 mt-0.5 block">
                              {formatCurrency(pdfFinancials.outstandingDue)}
                            </span>
                            <span className="text-[10px] text-rose-500 font-medium">Net payable amount</span>
                          </div>
                        </div>

                        {/* Modern Ledger Table */}
                        <div className="border border-slate-200 rounded-xl overflow-hidden">
                          <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex justify-between items-center text-xs">
                            <span className="font-bold text-slate-800">
                              Transaction Breakdown ({pdfFinancials.periodLabel})
                            </span>
                            <span className="text-slate-500 text-[11px]">
                              {pdfLedgerEntries.length} Records
                            </span>
                          </div>
                          <table className="w-full text-left text-xs border-collapse">
                            <thead className="bg-slate-100/70 text-slate-700 font-semibold text-[10px] uppercase border-b border-slate-200">
                              <tr>
                                <th className="py-2.5 px-3 w-10 text-center">#</th>
                                <th className="py-2.5 px-3">Date</th>
                                <th className="py-2.5 px-3">Type</th>
                                <th className="py-2.5 px-3">Description & Ref</th>
                                <th className="py-2.5 px-3 text-right">Debit (৳)</th>
                                <th className="py-2.5 px-3 text-right">Credit (৳)</th>
                                <th className="py-2.5 px-3 text-right">Balance (৳)</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-800">
                              {pdfLedgerEntries.length === 0 ? (
                                <tr>
                                  <td colSpan={7} className="py-8 text-center text-slate-500">
                                    <p className="font-semibold text-slate-800">
                                      Opening Balance: {formatCurrency(pdfFinancials.openingBalance)} | Outstanding Due: {formatCurrency(pdfFinancials.outstandingDue)}
                                    </p>
                                    <p className="text-[11px] text-slate-400 mt-0.5">
                                      No transactions recorded in this period ({pdfFinancials.periodLabel}).
                                    </p>
                                  </td>
                                </tr>
                              ) : (
                                pdfLedgerEntries.map((entry, idx) => {
                                  const { debitVal, creditVal } = classifyLedgerAmounts(entry);
                                  const balNum = Number(entry.newBalance || 0);

                                  return (
                                    <tr key={entry.id || idx} className="hover:bg-slate-50/70">
                                      <td className="py-2 px-3 text-center text-slate-400 font-mono text-[10px]">
                                        {idx + 1}
                                      </td>
                                      <td className="py-2 px-3 font-mono text-slate-600 text-[11px] whitespace-nowrap">
                                        {formatDate(entry.date)}
                                      </td>
                                      <td className="py-2 px-3 whitespace-nowrap">
                                        <span
                                          className={`inline-block px-2 py-0.5 rounded text-[9px] font-bold uppercase ${
                                            entry.type === "sale"
                                              ? "bg-blue-100 text-blue-800"
                                              : entry.type === "payment"
                                              ? "bg-emerald-100 text-emerald-800"
                                              : entry.type === "return"
                                              ? "bg-amber-100 text-amber-800"
                                              : "bg-slate-100 text-slate-700"
                                          }`}
                                        >
                                          {entry.type}
                                        </span>
                                      </td>
                                      <td className="py-2 px-3">
                                        <div className="font-medium text-slate-800">{entry.description}</div>
                                        {entry.referenceId && (
                                          <span className="text-[10px] text-slate-400 font-mono block">
                                            Ref: {entry.referenceId}
                                          </span>
                                        )}
                                      </td>
                                      <td className="py-2 px-3 text-right font-mono font-medium text-slate-900 whitespace-nowrap">
                                        {debitVal > 0 ? formatCurrency(debitVal) : "-"}
                                      </td>
                                      <td className="py-2 px-3 text-right font-mono font-medium text-emerald-700 whitespace-nowrap">
                                        {creditVal > 0 ? formatCurrency(creditVal) : "-"}
                                      </td>
                                      <td className="py-2 px-3 text-right font-mono font-bold whitespace-nowrap">
                                        {balNum < 0 ? (
                                          <span className="text-rose-600">{formatCurrency(Math.abs(balNum))} Dr</span>
                                        ) : balNum > 0 ? (
                                          <span className="text-emerald-600">{formatCurrency(balNum)} Cr</span>
                                        ) : (
                                          <span className="text-slate-400">৳0.00</span>
                                        )}
                                      </td>
                                    </tr>
                                  );
                                })
                              )}
                            </tbody>
                            <tfoot className="bg-slate-50 border-t-2 border-slate-200 font-bold text-slate-800 text-xs">
                              <tr>
                                <td colSpan={4} className="py-2.5 px-3 text-right uppercase text-[10px] text-slate-500">
                                  Period Movements Total:
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono text-slate-900">
                                  {formatCurrency(pdfFinancials.totalPurchases)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono text-emerald-700">
                                  {formatCurrency(pdfFinancials.totalPaid)}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono text-rose-600 font-black">
                                  {formatCurrency(pdfFinancials.outstandingDue)}
                                </td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>

                        {/* Modern Footer & Signatures */}
                        <div className="pt-6 border-t border-slate-200 mt-6 flex justify-between items-end text-xs">
                          <div className="space-y-1">
                            <p className="text-[10px] text-slate-400">
                              Generated by {personName} • {new Date().toLocaleString()}
                            </p>
                            <p className="text-[10px] text-slate-400">
                              Official Statement • Inventarioya Cloud POS
                            </p>
                          </div>
                          <div className="flex gap-12 text-center">
                            <div>
                              <div className="w-32 border-b border-slate-300 mb-1"></div>
                              <span className="text-[10px] text-slate-500 uppercase font-semibold">Customer Signature</span>
                            </div>
                            <div>
                              <div className="w-32 border-b border-slate-300 mb-1"></div>
                              <span className="text-[10px] text-slate-500 uppercase font-semibold">Authorized Signatory</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* ========================================================= */}
                    {/* FORMAT 3: COMPACT PAPER SAVER STATEMENT                   */}
                    {/* ========================================================= */}
                    {statementFormat === "compact" && (
                      <div className="space-y-3">
                        {/* Compact 1-line Shop Header */}
                        <div className="flex justify-between items-center border-b border-slate-900 pb-2">
                          <div>
                            <span className="text-base font-black text-slate-900 uppercase tracking-tight">
                              {pdfShopName}
                            </span>
                            <span className="text-[10px] text-slate-600 ml-2">
                              {pdfShopAddress} • Tel: {pdfShopPhone}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="font-bold text-[10px] uppercase bg-slate-900 text-white px-2 py-0.5 rounded">
                              LEDGER STATEMENT
                            </span>
                            <span className="text-[10px] text-slate-500 ml-2">
                              {new Date().toLocaleDateString("en-GB")}
                            </span>
                          </div>
                        </div>

                        {/* Compact Customer & Period Strip */}
                        <div className="bg-slate-100 px-3 py-1.5 rounded flex justify-between items-center text-[10px] font-medium text-slate-800">
                          <div>
                            <span className="font-bold text-slate-900">Customer:</span> {selectedCustomerForPdf.name} ({selectedCustomerForPdf.phone})
                          </div>
                          <div>
                            <span className="font-bold text-slate-900">Period:</span> {pdfFinancials.periodLabel}
                          </div>
                        </div>

                        {/* Compact 4-cell Financial Ribbon */}
                        <div className="grid grid-cols-4 gap-1.5 text-center text-[10px]">
                          <div className="bg-slate-50 border border-slate-300 py-1 px-2 rounded">
                            <span className="text-slate-500 block text-[9px] uppercase">Opening Bal</span>
                            <span className="font-bold font-mono">{formatCurrency(pdfFinancials.openingBalance)}</span>
                          </div>
                          <div className="bg-slate-50 border border-slate-300 py-1 px-2 rounded">
                            <span className="text-slate-500 block text-[9px] uppercase">Purchases</span>
                            <span className="font-bold font-mono">+{formatCurrency(pdfFinancials.totalPurchases)}</span>
                          </div>
                          <div className="bg-slate-50 border border-slate-300 py-1 px-2 rounded">
                            <span className="text-slate-500 block text-[9px] uppercase">Total Paid</span>
                            <span className="font-bold font-mono">-{formatCurrency(pdfFinancials.totalPaid)}</span>
                          </div>
                          <div className="bg-rose-50 border border-rose-300 py-1 px-2 rounded">
                            <span className="text-rose-700 block text-[9px] font-bold uppercase">Closing Due</span>
                            <span className="font-black font-mono text-rose-700">{formatCurrency(pdfFinancials.outstandingDue)}</span>
                          </div>
                        </div>

                        {/* High-density Table (fits 40+ rows per page) */}
                        <table className="w-full text-left text-[10px] border-collapse border border-black">
                          <thead className="bg-slate-100 font-bold text-black uppercase text-[9px]">
                            <tr>
                              <th className="py-1 px-1.5 w-6 text-center border border-black">#</th>
                              <th className="py-1 px-1.5 w-20 border border-black">Date</th>
                              <th className="py-1 px-1.5 w-16 text-center border border-black">Type</th>
                              <th className="py-1 px-1.5 border border-black">Particulars / Ref</th>
                              <th className="py-1 px-1.5 text-right w-18 border border-black">Debit (৳)</th>
                              <th className="py-1 px-1.5 text-right w-18 border border-black">Credit (৳)</th>
                              <th className="py-1 px-1.5 text-right w-20 border border-black">Balance (৳)</th>
                            </tr>
                          </thead>
                          <tbody className="text-black">
                            {pdfLedgerEntries.length === 0 ? (
                              <tr>
                                <td colSpan={7} className="py-4 text-center text-slate-600 border border-black">
                                  <span className="font-semibold">Opening: {formatCurrency(pdfFinancials.openingBalance)} | Due: {formatCurrency(pdfFinancials.outstandingDue)}</span>
                                  <span className="block text-[8px] text-slate-500 mt-0.5">No transactions in this period ({pdfFinancials.periodLabel}).</span>
                                </td>
                              </tr>
                            ) : (
                              pdfLedgerEntries.map((entry, idx) => {
                                const { debitVal, creditVal } = classifyLedgerAmounts(entry);
                                const balNum = Number(entry.newBalance || 0);

                                return (
                                  <tr key={entry.id || idx} className="border border-black">
                                    <td className="py-0.5 px-1.5 text-center font-mono text-[9px] border border-black">
                                      {idx + 1}
                                    </td>
                                    <td className="py-0.5 px-1.5 font-mono text-[9px] whitespace-nowrap border border-black">
                                      {formatDate(entry.date)}
                                    </td>
                                    <td className="py-0.5 px-1.5 text-center uppercase text-[8px] font-bold border border-black">
                                      {entry.type}
                                    </td>
                                    <td className="py-0.5 px-1.5 border border-black truncate max-w-[200px]">
                                      {entry.description} {entry.referenceId && `(${entry.referenceId.slice(-6)})`}
                                    </td>
                                    <td className="py-0.5 px-1.5 text-right font-mono border border-black">
                                      {debitVal > 0 ? formatCurrency(debitVal) : "-"}
                                    </td>
                                    <td className="py-0.5 px-1.5 text-right font-mono border border-black">
                                      {creditVal > 0 ? formatCurrency(creditVal) : "-"}
                                    </td>
                                    <td className="py-0.5 px-1.5 text-right font-mono font-bold border border-black whitespace-nowrap">
                                      {balNum < 0 ? `${formatCurrency(Math.abs(balNum))} Dr` : `${formatCurrency(balNum)} Cr`}
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                          <tfoot className="bg-slate-100 font-bold text-black text-[9px]">
                            <tr>
                              <td colSpan={4} className="py-1 px-1.5 text-right uppercase border border-black">
                                Total:
                              </td>
                              <td className="py-1 px-1.5 text-right font-mono border border-black">
                                {formatCurrency(pdfFinancials.totalPurchases)}
                              </td>
                              <td className="py-1 px-1.5 text-right font-mono border border-black">
                                {formatCurrency(pdfFinancials.totalPaid)}
                              </td>
                              <td className="py-1 px-1.5 text-right font-mono font-black border border-black text-rose-700">
                                {formatCurrency(pdfFinancials.outstandingDue)} Dr
                              </td>
                            </tr>
                          </tfoot>
                        </table>

                        {/* Minimal Signature Footer */}
                        <div className="pt-3 flex justify-between items-end text-[9px] text-slate-600">
                          <span>Inventarioya Cloud POS Statement</span>
                          <div className="flex gap-8 text-center">
                            <div>
                              <div className="w-24 border-b border-slate-400 mb-0.5"></div>
                              <span>Customer</span>
                            </div>
                            <div>
                              <div className="w-24 border-b border-slate-400 mb-0.5"></div>
                              <span>Authorized Seal</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* ========================================================= */}
                    {/* FORMAT 4: THERMAL 80MM POS ROLL SLIP                      */}
                    {/* ========================================================= */}
                    {statementFormat === "thermal" && (
                      <div className="space-y-2 text-black">
                        {/* Thermal Shop Header */}
                        <div className="text-center space-y-0.5">
                          <h1 className="text-sm font-black uppercase tracking-wider">{pdfShopName}</h1>
                          {pdfShopAddress && <p className="text-[10px]">{pdfShopAddress}</p>}
                          {pdfShopPhone && <p className="text-[10px]">Tel: {pdfShopPhone}</p>}
                        </div>

                        <div className="border-t border-dashed border-black my-1"></div>

                        {/* Thermal Customer & Statement Info */}
                        <div className="text-center font-bold text-xs uppercase">
                          CUSTOMER STATEMENT
                        </div>
                        <div className="text-[10px] space-y-0.5">
                          <div><span className="font-bold">Cust:</span> {selectedCustomerForPdf.name}</div>
                          <div><span className="font-bold">Phone:</span> {selectedCustomerForPdf.phone}</div>
                          <div><span className="font-bold">Period:</span> {pdfFinancials.periodLabel}</div>
                          <div><span className="font-bold">Date:</span> {new Date().toLocaleDateString("en-GB")}</div>
                        </div>

                        <div className="border-t border-dashed border-black my-1"></div>

                        {/* Financial Summary */}
                        <div className="space-y-0.5 text-[10px]">
                          <div className="flex justify-between">
                            <span>Opening Balance:</span>
                            <span className="font-bold">{formatCurrency(pdfFinancials.openingBalance)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Total Purchases:</span>
                            <span className="font-bold">+{formatCurrency(pdfFinancials.totalPurchases)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Total Payments:</span>
                            <span className="font-bold">-{formatCurrency(pdfFinancials.totalPaid)}</span>
                          </div>
                          <div className="border-t border-dashed border-black my-1"></div>
                          <div className="flex justify-between text-xs font-black">
                            <span>NET DUE PAYABLE:</span>
                            <span>{formatCurrency(pdfFinancials.outstandingDue)}</span>
                          </div>
                          <div className="border-t-2 border-black my-1"></div>
                        </div>

                        {/* Itemized Transactions */}
                        <div className="text-[10px] space-y-1">
                          <div className="font-bold uppercase text-[9px] border-b border-black pb-0.5 flex justify-between">
                            <span>DATE / PARTICULAR</span>
                            <span>AMOUNT</span>
                          </div>
                          {pdfLedgerEntries.length === 0 ? (
                            <p className="text-center py-2 text-[10px]">No transactions in period.</p>
                          ) : (
                            pdfLedgerEntries.map((e, idx) => {
                              const { isDebit, debitVal, creditVal } = classifyLedgerAmounts(e);
                              const val = isDebit ? debitVal : creditVal;
                              return (
                                <div key={e.id || idx} className="border-b border-dotted border-slate-400 pb-1">
                                  <div className="flex justify-between items-start">
                                    <span className="font-mono text-[9px]">{formatDate(e.date)}</span>
                                    <span className="font-bold">
                                      {formatCurrency(val)} {isDebit ? "Dr" : "Cr"}
                                    </span>
                                  </div>
                                  <div className="flex justify-between text-[9px] text-slate-700">
                                    <span className="truncate max-w-[140px] uppercase font-semibold">
                                      {e.type}: {e.description}
                                    </span>
                                    <span>Bal: {formatCurrency(Math.abs(Number(e.newBalance || 0)))}</span>
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>

                        <div className="border-t border-dashed border-black pt-2 text-center text-[10px] space-y-1">
                          <p className="font-bold">*** THANK YOU ***</p>
                          <p className="text-[9px] text-slate-600">Powered by Inventarioya Cloud POS</p>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  /* Bulk Customer Overview Report (Unchanged) */
                  <div className="space-y-6">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg">
                        <span className="text-[10px] text-slate-500 uppercase font-semibold block">
                          Total Customers
                        </span>
                        <span className="text-xl font-bold text-slate-900 mt-0.5 block">
                          {customers.length}
                        </span>
                      </div>
                      <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg">
                        <span className="text-[10px] text-rose-700 uppercase font-semibold block">
                          Total Due Balance
                        </span>
                        <span className="text-xl font-black text-rose-600 mt-0.5 block">
                          {formatCurrency(totalOutstandingDue)}
                        </span>
                      </div>
                      <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                        <span className="text-[10px] text-amber-700 uppercase font-semibold block">
                          With Due Balance
                        </span>
                        <span className="text-xl font-bold text-amber-700 mt-0.5 block">
                          {customersWithDue}
                        </span>
                      </div>
                      <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg">
                        <span className="text-[10px] text-emerald-700 uppercase font-semibold block">
                          Cleared Accounts
                        </span>
                        <span className="text-xl font-bold text-emerald-700 mt-0.5 block">
                          {clearedCustomers}
                        </span>
                      </div>
                    </div>

                    <div className="border border-slate-200 rounded-lg overflow-hidden">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-slate-100 border-b border-slate-300 text-slate-800 font-bold uppercase text-[10px]">
                          <tr>
                            <th className="py-2.5 px-3 w-8">#</th>
                            <th className="py-2.5 px-3">Customer Name</th>
                            <th className="py-2.5 px-3">Phone</th>
                            <th className="py-2.5 px-3">Address</th>
                            <th className="py-2.5 px-3 text-right">Opening Bal</th>
                            <th className="py-2.5 px-3 text-right">Due (বাকি)</th>
                            <th className="py-2.5 px-3 text-center">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 text-slate-800">
                          {customers.map((cust, idx) => {
                            const due = getDueAmount(cust);
                            return (
                              <tr key={cust.id} className={idx % 2 === 1 ? "bg-slate-50/70" : ""}>
                                <td className="py-2 px-3 text-slate-500 font-mono text-[10px]">{idx + 1}</td>
                                <td className="py-2 px-3 font-semibold text-slate-900">{cust.name}</td>
                                <td className="py-2 px-3 text-slate-600 font-mono text-[11px]">{cust.phone}</td>
                                <td className="py-2 px-3 text-slate-500">{cust.address || "N/A"}</td>
                                <td className="py-2 px-3 text-right font-mono">
                                  {formatCurrency(cust.openingBalance || 0)}
                                </td>
                                <td className="py-2 px-3 text-right font-bold font-mono">
                                  {due > 0 ? (
                                    <span className="text-rose-600">{formatCurrency(due)}</span>
                                  ) : (
                                    <span className="text-emerald-600 font-normal">৳0</span>
                                  )}
                                </td>
                                <td className="py-2 px-3 text-center">
                                  <span
                                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                                      due > 0
                                        ? "bg-rose-100 text-rose-800"
                                        : "bg-emerald-100 text-emerald-800"
                                    }`}
                                  >
                                    {due > 0 ? "DUE" : "CLEARED"}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot className="bg-slate-100 border-t-2 border-slate-300 font-bold text-slate-900">
                          <tr>
                            <td colSpan={5} className="py-2.5 px-3 text-right uppercase text-[10px] tracking-wider">
                              Total Outstanding Due:
                            </td>
                            <td className="py-2.5 px-3 text-right text-rose-600">
                              {formatCurrency(totalOutstandingDue)}
                            </td>
                            <td className="py-2.5 px-3 text-right text-[10px] text-slate-500 font-normal">
                              {customers.length} listed
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

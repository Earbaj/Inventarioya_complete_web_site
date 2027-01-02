import { useState, useEffect, useMemo } from "react";
import { ProductItem, Category } from "@/types";
import { InventoryService } from "@/lib/api/client";
import { downloadCsvFile } from "@/lib/utils";

export interface UseInventoryDataOptions {
  canViewBuyPrice?: boolean;
}

/**
 * ইনভেন্টরি ডাটা ও ফিল্টারিং কাস্টম হুক (Inventory Data Hook)
 * পণ্য ও ক্যাটাগরি ফেচিং, ক্যাটালগ সার্চ, ফিল্টারিং, পেজিনেশন ও CSV এক্সপোর্ট পরিচালনা করে।
 */
export function useInventoryData(options: UseInventoryDataOptions = {}) {
  const { canViewBuyPrice = false } = options;
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCat, setSelectedCat] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // পেজিনেশন স্টেট
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // ইনভেন্টরি ডাটা ফেচিং
  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [prods, cats] = await Promise.all([
        InventoryService.getProducts(),
        InventoryService.getCategories(),
      ]);
      setProducts(Array.isArray(prods) ? prods : []);
      setCategories(Array.isArray(cats) ? cats : []);
    } catch (err: any) {
      console.error("Failed to load inventory", err);
      setError(err?.message || "Failed to load inventory catalog.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const onBranchChanged = () => {
      setCurrentPage(1);
      loadData();
    };
    window.addEventListener("branchChanged", onBranchChanged);
    return () => {
      window.removeEventListener("branchChanged", onBranchChanged);
    };
  }, []);

  // সার্চ এবং ক্যাটাগরি অনুযায়ী ফিল্টার করা পণ্য তালিকা
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.sku && p.sku.toLowerCase().includes(q)) ||
        ((p as any).code && (p as any).code.toLowerCase().includes(q));
      const catName = (p.categoryName || (p as any).category || "General").toLowerCase();
      const matchesCat = selectedCat === "ALL" || catName === selectedCat.toLowerCase();
      return matchesSearch && matchesCat;
    });
  }, [products, searchQuery, selectedCat]);

  // পেজিনেশন স্লাইস
  const paginatedProducts = useMemo(() => {
    const startIdx = (currentPage - 1) * pageSize;
    return filteredProducts.slice(startIdx, startIdx + pageSize);
  }, [filteredProducts, currentPage, pageSize]);

  const computedTotalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));

  useEffect(() => {
    if (currentPage > computedTotalPages) {
      setCurrentPage(computedTotalPages);
    }
  }, [currentPage, computedTotalPages]);

  // মোট স্টক ইউনিট ও লো-স্টক আইটেম
  const totalStockCount = useMemo(
    () =>
      Math.round(
        (products.reduce((acc, p) => acc + Number(p.stockQuantity || 0), 0) + Number.EPSILON) * 1000
      ) / 1000,
    [products]
  );

  const lowStockProducts = useMemo(
    () => products.filter((p) => p.stockQuantity <= p.minStockAlert),
    [products]
  );

  // CSV এক্সপোর্ট (CostPrice শুধুমাত্র অনুমোদিত ইউজারদের জন্য)
  const handleExportCsv = () => {
    const exportData = filteredProducts.map((p) => {
      const row: Record<string, unknown> = {
        SKU: p.sku,
        Name: p.name,
        Category: p.categoryName || (p as any).category || "General",
      };
      if (canViewBuyPrice) {
        row.CostPrice = p.costPrice;
      }
      row.SellingPrice = p.sellingPrice;
      row.StockQuantity = p.stockQuantity;
      row.Unit = p.unit;
      row.MinStockAlert = p.minStockAlert;
      return row;
    });
    downloadCsvFile(
      exportData,
      `Inventarioya_Products_${new Date().toISOString().split("T")[0]}`
    );
  };

  return {
    products,
    setProducts,
    categories,
    searchQuery,
    setSearchQuery,
    selectedCat,
    setSelectedCat,
    filteredProducts,
    paginatedProducts,
    computedTotalPages,
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalStockCount,
    lowStockProducts,
    loading,
    error,
    setError,
    loadData,
    handleExportCsv,
  };
}

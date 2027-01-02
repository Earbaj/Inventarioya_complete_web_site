"use client";

import { useState, useEffect, useRef } from "react";
import { AlertCircle, X } from "lucide-react";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { InventoryService, AuthService } from "@/lib/api/client";
import { ProductItem } from "@/types";
import { useLanguage } from "@/context/LanguageContext";
import { useInventoryData } from "@/hooks/useInventoryData";
import { InventoryMetricsCards } from "@/components/inventory/InventoryMetricsCards";
import { InventoryFilterBar } from "@/components/inventory/InventoryFilterBar";
import { InventoryTable } from "@/components/inventory/InventoryTable";
import { InventoryPagination } from "@/components/inventory/InventoryPagination";
import { ProductFormModal } from "@/components/inventory/ProductFormModal";
import { DeleteProductModal } from "@/components/inventory/DeleteProductModal";
import { CsvImportModal } from "@/components/inventory/CsvImportModal";

/**
 * ইনভেন্টরি ক্যাটালগ ও স্টক নিয়ন্ত্রণ পেজ (Inventory Catalog & Stock Control Page)
 * প্রতিটি পণ্যের স্টক লেভেল, ক্যাটাগরি ফিল্টার, বাল্ক CSV ইমপোর্ট এবং CRUD অ্যাকশনসমূহ পরিচালনা করে।
 */
export default function InventoryPage() {
  const { txt } = useLanguage();

  // ইউজার ও রোল পারমিশন স্টেট
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    setUser(AuthService.getCurrentUser());
  }, []);

  const userRole = (user?.role || "").toLowerCase();
  const isManager = userRole === "manager";
  const canViewBuyPrice =
    !isManager && (userRole === "admin" || user?.permissions?.canViewBuyPrice === true);
  const canExportExcel = userRole === "admin" || user?.permissions?.canExportExcel !== false;
  const canEditProducts = userRole === "admin" || user?.permissions?.canEditProducts !== false;
  const canDeleteProducts = userRole === "admin" || user?.permissions?.canDeleteProducts !== false;

  // কাস্টম ইনভেন্টরি ডাটা হুক
  const {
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
    error: loadError,
    setError: setLoadError,
    loadData,
    handleExportCsv,
  } = useInventoryData({ canViewBuyPrice });

  // মোডাল ও ফর্ম স্টেট
  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<ProductItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const editingOriginalStockRef = useRef<number | undefined>(undefined);
  const importTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // নতুন পণ্য ফর্ম স্টেট
  const [newProduct, setNewProduct] = useState<Partial<ProductItem>>({
    name: "",
    sku: "",
    costPrice: 0,
    sellingPrice: 0,
    stockQuantity: 0,
    minStockAlert: 5,
    unit: "Piece",
    categoryName: "General",
  });

  // CSV ইমপোর্ট ফাইল স্টেট
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [importStatus, setImportStatus] = useState<string>("");
  const [importIsError, setImportIsError] = useState<boolean>(false);

  useEffect(() => {
    return () => {
      if (importTimerRef.current) {
        clearTimeout(importTimerRef.current);
      }
    };
  }, []);

  // নতুন পণ্য তৈরি হ্যান্ডলার
  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || isSubmitting) return;
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setActionError(null);
    try {
      const created = await InventoryService.createProduct(newProduct);
      setProducts((prev) => [created, ...prev]);
      setShowAddModal(false);
      setNewProduct({
        name: "",
        sku: "",
        costPrice: 0,
        sellingPrice: 0,
        stockQuantity: 0,
        minStockAlert: 5,
        unit: "Piece",
        categoryName: "General",
      });
    } catch (err: any) {
      console.error("Failed to create product", err);
      setActionError(err.message || "Failed to create product");
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  // পণ্য তথ্য আপডেট হ্যান্ডলার
  const handleUpdateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || isSubmitting || !editingProduct) return;
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setActionError(null);
    try {
      const updated = await InventoryService.updateProduct(editingProduct.id, editingProduct, {
        previousStock: editingOriginalStockRef.current,
      });
      setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      editingOriginalStockRef.current = undefined;
      setEditingProduct(null);
    } catch (err: any) {
      console.error("Failed to update product", err);
      setActionError(err.message || "Failed to update product");
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  // পণ্য মুছে ফেলা হ্যান্ডলার
  const handleDeleteProduct = async () => {
    if (isSubmittingRef.current || isSubmitting || !deletingProduct) return;
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setActionError(null);
    try {
      await InventoryService.deleteProduct(deletingProduct.id);
      setProducts((prev) => prev.filter((p) => p.id !== deletingProduct.id));
      setDeletingProduct(null);
    } catch (err: any) {
      console.error("Failed to delete product", err);
      setActionError(err.message || "Failed to delete product");
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  // CSV বাল্ক ইমপোর্ট হ্যান্ডলার
  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || isSubmitting || !selectedFile) return;

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setImportIsError(false);
    setImportStatus("Importing CSV inventory records...");
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      const res = await InventoryService.importCsv(formData);
      setImportIsError(false);
      setImportStatus(res.message);
      if (importTimerRef.current) clearTimeout(importTimerRef.current);
      importTimerRef.current = setTimeout(() => {
        setShowImportModal(false);
        setSelectedFile(null);
        setImportStatus("");
        setImportIsError(false);
        loadData();
      }, 1200);
    } catch (err: any) {
      console.error("CSV import error", err);
      setImportIsError(true);
      setImportStatus(err?.message || "Failed to process CSV file.");
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      <DashboardHeader
        title={txt(
          "ইনভেন্টরি ক্যাটালগ ও স্টক নিয়ন্ত্রণ",
          "Inventory Catalog & Stock Control"
        )}
      />

      <main className="p-4 sm:p-6 space-y-6 max-w-7xl">
        {loadError && (
          <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-medium flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{loadError}</span>
            </div>
            <button
              onClick={() => setLoadError(null)}
              className="p-0.5 hover:text-rose-300 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* ১. ওভারভিউ কেপিআই কার্ডস */}
        <InventoryMetricsCards
          loading={loading}
          totalProductsCount={products.length}
          totalStockUnits={totalStockCount}
          lowStockCount={lowStockProducts.length}
          activeCategoriesCount={categories.length}
        />

        {/* ২. ফিল্টার ও অ্যাকশন টুলবার */}
        <InventoryFilterBar
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          selectedCat={selectedCat}
          setSelectedCat={setSelectedCat}
          categories={categories}
          canExportExcel={canExportExcel}
          canEditProducts={canEditProducts}
          loading={loading}
          onOpenImportModal={() => {
            setSelectedFile(null);
            setImportStatus("");
            setImportIsError(false);
            setShowImportModal(true);
          }}
          onExportCsv={handleExportCsv}
          onOpenAddModal={() => {
            setActionError(null);
            setShowAddModal(true);
          }}
          onRefresh={loadData}
          onPageReset={() => setCurrentPage(1)}
        />

        {/* ৩. প্রোডাক্ট টেবিল ও পেজিনেশন */}
        <div className="space-y-0">
          <InventoryTable
            products={paginatedProducts}
            loading={loading}
            canViewBuyPrice={canViewBuyPrice}
            canEditProducts={canEditProducts}
            canDeleteProducts={canDeleteProducts}
            onEditProduct={(p) => {
              setActionError(null);
              editingOriginalStockRef.current = Number(p.stockQuantity ?? 0);
              setEditingProduct(p);
            }}
            onDeleteProduct={(p) => {
              setActionError(null);
              setDeletingProduct(p);
            }}
          />
          <InventoryPagination
            currentPage={currentPage}
            pageSize={pageSize}
            totalPages={computedTotalPages}
            totalRecords={filteredProducts.length}
            onPageChange={setCurrentPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setCurrentPage(1);
            }}
          />
        </div>
      </main>

      {/* নতুন পণ্য যোগ করার মোডাল */}
      <ProductFormModal
        isOpen={showAddModal}
        mode="add"
        productData={newProduct}
        setProductData={setNewProduct}
        categories={categories}
        canViewBuyPrice={canViewBuyPrice}
        isSubmitting={isSubmitting}
        actionError={actionError}
        onClose={() => {
          setShowAddModal(false);
          setActionError(null);
        }}
        onSubmit={handleAddProduct}
      />

      {/* পণ্য বিবরণ সম্পাদনা মোডাল */}
      {editingProduct && (
        <ProductFormModal
          isOpen={Boolean(editingProduct)}
          mode="edit"
          productData={editingProduct}
          setProductData={setEditingProduct}
          categories={categories}
          canViewBuyPrice={canViewBuyPrice}
          isSubmitting={isSubmitting}
          actionError={actionError}
          onClose={() => {
            editingOriginalStockRef.current = undefined;
            setEditingProduct(null);
            setActionError(null);
          }}
          onSubmit={handleUpdateProduct}
        />
      )}

      {/* পণ্য মুছে ফেলার নিশ্চিতকরণ মোডাল */}
      <DeleteProductModal
        isOpen={Boolean(deletingProduct)}
        product={deletingProduct}
        isSubmitting={isSubmitting}
        actionError={actionError}
        onClose={() => {
          setDeletingProduct(null);
          setActionError(null);
        }}
        onConfirmDelete={handleDeleteProduct}
      />

      {/* বাল্ক CSV ইমপোর্ট মোডাল */}
      <CsvImportModal
        isOpen={showImportModal}
        onClose={() => {
          if (isSubmitting) return;
          setShowImportModal(false);
          setSelectedFile(null);
          setImportStatus("");
          setImportIsError(false);
        }}
        selectedFile={selectedFile}
        setSelectedFile={setSelectedFile}
        importStatus={importStatus}
        importIsError={importIsError}
        setImportStatus={setImportStatus}
        setImportIsError={setImportIsError}
        canViewBuyPrice={canViewBuyPrice}
        isSubmitting={isSubmitting}
        onImportCsv={handleImportCsv}
      />
    </div>
  );
}

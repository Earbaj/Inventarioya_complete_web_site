import { ApiEndpoints } from "../endpoints";
import { apiClient, extractApiErrorMessage } from "../httpClient";
import { normalizeInventoryCsvHeaders } from "@/lib/domain/csv";
import { Category, ProductItem } from "@/types";

export const InventoryService = {
  async getCategories(): Promise<Category[]> {
    try {
      const res = await apiClient.get(ApiEndpoints.categories, { params: { limit: 100 } });
      return res.data?.data || res.data || [];
    } catch {
      return [];
    }
  },

  async createCategory(payload: { name: string; description?: string }): Promise<Category> {
    try {
      const res = await apiClient.post(ApiEndpoints.categories, payload);
      return res.data;
    } catch (err: any) {
      throw new Error(extractApiErrorMessage(err, "Failed to create category."));
    }
  },

  async getProducts(params?: {
    page?: number;
    limit?: number;
    search?: string;
    category?: string;
    fetchAll?: boolean;
  }): Promise<ProductItem[]> {
    try {
      const page = params?.page || 1;
      const limit = Math.min(100, Math.max(1, params?.limit || 100));
      const queryParams: any = { page, limit };
      if (params?.search) queryParams.search = params.search;
      if (params?.category && params.category !== "ALL") queryParams.category = params.category;

      const res = await apiClient.get(ApiEndpoints.items, { params: queryParams });
      const rawList: any[] = Array.isArray(res.data?.data)
        ? [...res.data.data]
        : Array.isArray(res.data)
        ? [...res.data]
        : [];

      // Auto-paginate all remaining items if fetchAll is true OR if called without explicit single page
      const shouldFetchAll =
        params?.fetchAll !== false && (!params?.page || params?.fetchAll === true);
      const totalPages = res.data?.meta?.totalPages || 1;

      if (shouldFetchAll && totalPages > 1) {
        const extraPromises = [];
        for (let p = 2; p <= Math.min(totalPages, 20); p++) {
          extraPromises.push(
            apiClient.get(ApiEndpoints.items, {
              params: { ...queryParams, page: p, limit },
            })
          );
        }
        const extraResults = await Promise.all(extraPromises);
        for (const extraRes of extraResults) {
          const extraItems = extraRes.data?.data;
          if (Array.isArray(extraItems)) {
            rawList.push(...extraItems);
          }
        }
      }

      return rawList.map((raw: any) => {
        const costPrice = Number(raw.buyPrice ?? raw.costPrice ?? 0);
        const sellingPrice = Number(raw.sellPrice ?? raw.sellingPrice ?? 0);
        const stockQuantity = Number(raw.stockQuantity ?? 0);
        const minStockAlert = Number(
          raw.lowStockThreshold ?? raw.reorderLevel ?? raw.minStockAlert ?? 5
        );
        const categoryName = raw.category || raw.categoryName || "General";
        const skuCode =
          raw.sku && raw.sku.trim() !== ""
            ? raw.sku.trim()
            : raw.code && raw.code.trim() !== ""
            ? raw.code.trim()
            : "";

        return {
          id: raw.id,
          name: raw.name || "Unnamed Item",
          sku: skuCode,
          code: raw.code || raw.sku || "",
          barcode: raw.barcode || raw.code || raw.sku || "",
          categoryId: raw.categoryId || raw.category || "General",
          categoryName: categoryName,
          category: categoryName,
          costPrice,
          sellingPrice,
          stockQuantity,
          minStockAlert,
          lowStockThreshold: minStockAlert,
          unit: raw.unit || "Piece",
          isLowStock:
            raw.isLowStock !== undefined
              ? Boolean(raw.isLowStock)
              : stockQuantity <= minStockAlert,
          imageUrl: raw.imageUrl,
        };
      });
    } catch {
      return [];
    }
  },

  async createProduct(payload: Partial<ProductItem>): Promise<ProductItem> {
    try {
      const sellPrice = Math.max(0, Number(payload.sellingPrice ?? (payload as any).sellPrice) || 0);
      const buyPrice = Math.max(0, Number(payload.costPrice ?? (payload as any).buyPrice) || 0);
      const stockQuantity = Math.max(0, Number(payload.stockQuantity) || 0);
      const lowStockThreshold = Math.max(
        0,
        Number(payload.minStockAlert ?? (payload as any).lowStockThreshold) || 5
      );
      const reorderLevel = Math.max(
        0,
        Number(payload.minStockAlert ?? (payload as any).reorderLevel) || 5
      );

      const backendPayload = {
        name: payload.name,
        sku: payload.sku?.trim() || "",
        code: payload.sku?.trim() || "",
        category: payload.categoryName || (payload as any).category || "General",
        sellPrice,
        buyPrice,
        stockQuantity,
        unit: payload.unit || "Piece",
        lowStockThreshold,
        reorderLevel,
      };
      const res = await apiClient.post(ApiEndpoints.items, backendPayload);
      const raw = res.data?.data || res.data;
      const categoryName = raw.category || raw.categoryName || payload.categoryName || "General";
      return {
        id: raw.id || "prod_" + Date.now(),
        name: raw.name || payload.name,
        sku: raw.sku && raw.sku.trim() !== "" ? raw.sku.trim() : payload.sku?.trim() || "",
        costPrice: Number(raw.buyPrice ?? raw.costPrice ?? buyPrice),
        sellingPrice: Number(raw.sellPrice ?? raw.sellingPrice ?? sellPrice),
        stockQuantity: Number(raw.stockQuantity ?? stockQuantity),
        minStockAlert: Number(raw.lowStockThreshold ?? raw.reorderLevel ?? lowStockThreshold),
        unit: raw.unit || payload.unit || "Piece",
        categoryName: categoryName,
        category: categoryName,
        isLowStock: Boolean(
          raw.isLowStock ??
            Number(raw.stockQuantity ?? stockQuantity) <=
              Number(raw.lowStockThreshold ?? lowStockThreshold)
        ),
      };
    } catch (error: any) {
      console.error("Failed to create product:", error);
      const errMsg = error.response?.data?.message;
      if (errMsg) {
        const errorText = Array.isArray(errMsg) ? errMsg.join(", ") : errMsg;
        throw new Error(errorText);
      }
      throw error;
    }
  },

  async importCsv(
    input: FormData | File
  ): Promise<{ success: boolean; importedCount: number; message: string }> {
    try {
      const file = input instanceof FormData ? (input.get("file") as File | null) : input;

      if (!file) {
        throw new Error("Please select a valid CSV file.");
      }

      const rawText = (await file.text()).replace(/^\uFEFF/, "");
      const lines = rawText.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length <= 1) {
        throw new Error("CSV file must contain a header row and at least one product row.");
      }

      const cleanedHeaders = lines[0]
        .split(",")
        .map((h) => h.trim().replace(/^["']|["']$/g, ""));
      const normalizedHeaders = normalizeInventoryCsvHeaders(cleanedHeaders);
      const normalizedCsv = [normalizedHeaders.join(","), ...lines.slice(1)].join("\n");

      const res = await apiClient.post(ApiEndpoints.importCsv, {
        csvContent: normalizedCsv,
      });
      const data = res.data || {};
      return {
        success: true,
        importedCount: Number(data.successCount ?? data.importedCount ?? 0),
        message: data.message || "Items imported successfully.",
      };
    } catch (err: any) {
      throw new Error(extractApiErrorMessage(err, "Failed to import CSV."));
    }
  },

  async adjustStock(id: string, adjustment: number): Promise<ProductItem> {
    try {
      const safeAdj = Number(adjustment.toFixed(3));
      const res = await apiClient.patch(ApiEndpoints.itemStockById(id), {
        adjustment: safeAdj,
      });
      const raw = res.data?.data || res.data || {};
      const costPrice = Number(raw.buyPrice ?? raw.costPrice ?? 0);
      const sellingPrice = Number(raw.sellPrice ?? raw.sellingPrice ?? 0);
      const stockQuantity = Number(raw.stockQuantity ?? 0);
      const minStockAlert = Number(raw.lowStockThreshold ?? raw.reorderLevel ?? 5);
      const categoryName = raw.category || raw.categoryName || "General";

      return {
        id: raw.id || id,
        name: raw.name || "Unnamed Item",
        sku: raw.sku && raw.sku.trim() !== "" ? raw.sku.trim() : "",
        code: raw.code || raw.sku || "",
        costPrice,
        sellingPrice,
        stockQuantity,
        minStockAlert,
        lowStockThreshold: minStockAlert,
        unit: raw.unit || "Piece",
        categoryName,
        category: categoryName,
        isLowStock:
          raw.isLowStock !== undefined ? Boolean(raw.isLowStock) : stockQuantity <= minStockAlert,
      };
    } catch (err: any) {
      throw new Error(extractApiErrorMessage(err, "Failed to adjust stock."));
    }
  },

  async updateProduct(
    id: string,
    payload: Partial<ProductItem>,
    options?: { previousStock?: number }
  ): Promise<ProductItem> {
    try {
      const sellPrice = Math.max(0, Number(payload.sellingPrice ?? (payload as any).sellPrice) || 0);
      const buyPrice = Math.max(0, Number(payload.costPrice ?? (payload as any).buyPrice) || 0);
      const stockQuantity = Math.max(0, Number(payload.stockQuantity) || 0);
      const lowStockThreshold = Math.max(
        0,
        Number(payload.minStockAlert ?? (payload as any).lowStockThreshold) || 5
      );
      const reorderLevel = Math.max(
        0,
        Number(payload.minStockAlert ?? (payload as any).reorderLevel) || 5
      );

      const backendPayload: any = {
        name: payload.name,
        sku: payload.sku || (payload as any).code || "",
        code: (payload as any).code || payload.sku || "",
        category: (payload as any).category || payload.categoryName || "General",
        sellPrice,
        buyPrice,
        unit: payload.unit || "Piece",
        lowStockThreshold,
        reorderLevel,
      };

      let res;
      try {
        res = await apiClient.put(ApiEndpoints.itemById(id), backendPayload);
      } catch {
        res = await apiClient.patch(ApiEndpoints.itemById(id), backendPayload);
      }

      let raw = res.data?.data || res.data || {};
      const currentServerStock = Number(raw.stockQuantity ?? 0);
      const baselineStock =
        options?.previousStock !== undefined ? Number(options.previousStock) : currentServerStock;
      const desiredStock = Math.max(0, Number(payload.stockQuantity ?? baselineStock));
      const diff = Number((desiredStock - baselineStock).toFixed(3));

      if (Number.isFinite(diff) && diff !== 0) {
        const stockRes = await apiClient.patch(ApiEndpoints.itemStockById(id), {
          adjustment: diff,
        });
        const stockRaw = stockRes.data?.data || stockRes.data || {};
        raw = { ...raw, ...stockRaw };
      }

      const categoryName =
        raw.category || raw.categoryName || payload.categoryName || payload.category || "General";
      const costPrice = Number(raw.buyPrice ?? raw.costPrice ?? buyPrice);
      const sellingPrice = Number(raw.sellPrice ?? raw.sellingPrice ?? sellPrice);
      const updatedStockQuantity = Number(raw.stockQuantity ?? stockQuantity);
      const minStockAlert = Number(raw.lowStockThreshold ?? raw.reorderLevel ?? lowStockThreshold);

      return {
        id: raw.id || id,
        name: raw.name || payload.name || "Unnamed Item",
        sku: raw.sku && raw.sku.trim() !== "" ? raw.sku.trim() : payload.sku?.trim() || "",
        code: raw.code || raw.sku || payload.code || "",
        costPrice,
        sellingPrice,
        stockQuantity: updatedStockQuantity,
        minStockAlert,
        lowStockThreshold: minStockAlert,
        unit: raw.unit || payload.unit || "Piece",
        categoryName,
        category: categoryName,
        isLowStock:
          raw.isLowStock !== undefined
            ? Boolean(raw.isLowStock)
            : updatedStockQuantity <= minStockAlert,
      };
    } catch (error: any) {
      console.error("Failed to update product:", error);
      const errMsg = error.response?.data?.message;
      if (errMsg) {
        const errorText = Array.isArray(errMsg) ? errMsg.join(", ") : errMsg;
        throw new Error(errorText);
      }
      throw error;
    }
  },

  async deleteProduct(id: string): Promise<boolean> {
    try {
      await apiClient.delete(ApiEndpoints.itemById(id));
      return true;
    } catch (error: any) {
      console.error("Failed to delete product:", error);
      const errMsg = error.response?.data?.message;
      if (errMsg) {
        const errorText = Array.isArray(errMsg) ? errMsg.join(", ") : errMsg;
        throw new Error(errorText);
      }
      throw error;
    }
  },
};

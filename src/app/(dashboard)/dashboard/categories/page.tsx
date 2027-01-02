"use client";

import { useState, useEffect, useRef } from "react";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { InventoryService } from "@/lib/api/client";
import { Category } from "@/types";
import { Layers, Plus, Search, AlertCircle, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { ShimmerGridCards } from "@/components/ui/ShimmerSkeleton";

export default function CategoriesPage() {
  const { txt } = useLanguage();
  const [categories, setCategories] = useState<Category[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [newCategory, setNewCategory] = useState({ name: "", description: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);

  useEffect(() => {
    async function loadCats() {
      setError(null);
      try {
        const data = await InventoryService.getCategories();
        setCategories(Array.isArray(data) ? data : []);
      } catch (err: any) {
        console.error("Failed to load categories", err);
        setError(err?.message || txt("ক্যাটাগরি লোড করতে ব্যর্থ হয়েছে।", "Failed to load categories."));
      } finally {
        setLoading(false);
      }
    }
    loadCats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredCategories = categories.filter((c) =>
    (c.name || "").toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || isSubmitting) return;
    const cleanName = newCategory.name.trim();
    if (!cleanName) {
      setModalError(txt("ক্যাটাগরির নাম প্রদান করুন।", "Category name is required."));
      return;
    }
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setModalError(null);
    try {
      const created = await InventoryService.createCategory({
        name: cleanName,
        description: newCategory.description.trim(),
      });
      setCategories((prev) => [...prev, created]);
      setShowAddModal(false);
      setNewCategory({ name: "", description: "" });
    } catch (err: any) {
      console.error("Failed to create category", err);
      setModalError(err?.message || txt("ক্যাটাগরি তৈরি করা সম্ভব হয়নি।", "Failed to create category."));
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const closeAddModal = () => {
    if (isSubmitting) return;
    setShowAddModal(false);
    setModalError(null);
    setNewCategory({ name: "", description: "" });
  };

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      <DashboardHeader title={txt("পণ্য ক্যাটাগরি ব্যবস্থাপনা", "Product Categories Management")} />

      <main className="p-4 sm:p-6 space-y-6 max-w-7xl">
        {error && (
          <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-medium flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button onClick={() => setError(null)} className="p-0.5 hover:text-rose-300 cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative max-w-sm flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={txt("ক্যাটাগরি খুঁজুন...", "Search categories...")}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <button
            onClick={() => {
              setModalError(null);
              setShowAddModal(true);
            }}
            className="w-full sm:w-auto justify-center px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-600/30 flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {txt("নতুন ক্যাটাগরি", "New Category")}
          </button>
        </div>

        {/* Categories Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {loading ? (
            <ShimmerGridCards count={6} />
          ) : filteredCategories.length === 0 ? (
            <div className="col-span-full py-12 text-center text-slate-500">
              {txt("কোনো ক্যাটাগরি পাওয়া যায়নি।", "No categories found.")}
            </div>
          ) : (
            filteredCategories.map((cat) => (
              <div
                key={cat.id}
                className="p-5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-indigo-500/50 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center mb-3">
                    <Layers className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-bold text-white mb-1">{cat.name}</h3>
                  <p className="text-xs text-slate-400 line-clamp-2">
                    {cat.description || txt("খুচরা ইনভেন্টরি শ্রেণীবদ্ধকরণের সাধারণ ক্যাটাগরি।", "General category for retail inventory classification.")}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                  <span>{txt(`${cat.itemCount || 0} টি পণ্য`, `${cat.itemCount || 0} Products`)}</span>
                  <span className="text-[10px] text-indigo-400 font-medium">{txt("সক্রিয়", "Active")}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </main>

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-sm w-full p-5 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-white">{txt("নতুন ক্যাটাগরি তৈরি করুন", "Create New Category")}</h3>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={closeAddModal}
                className="text-slate-400 hover:text-white disabled:opacity-50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div className="mb-3 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">{txt("ক্যাটাগরির নাম / শিরোনাম", "Category Title")}</label>
                <input
                  type="text"
                  required
                  value={newCategory.name}
                  onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
                  placeholder={txt("যেমন: ফ্রোজেন ফুডস ও পানীয়", "e.g. Frozen Foods & Seafood")}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-medium mb-1">{txt("বিবরণ (ঐচ্ছিক)", "Description (Optional)")}</label>
                <textarea
                  rows={3}
                  value={newCategory.description}
                  onChange={(e) => setNewCategory({ ...newCategory, description: e.target.value })}
                  placeholder={txt("এই ক্যাটাগরির পণ্য সম্পর্কে বিবরণ...", "Details about items under this category...")}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={closeAddModal}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 disabled:opacity-50 font-semibold cursor-pointer"
                >
                  {txt("বাতিল", "Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold shadow-md cursor-pointer"
                >
                  {isSubmitting
                    ? txt("সংরক্ষণ হচ্ছে...", "Saving...")
                    : txt("ক্যাটাগরি সংরক্ষণ করুন", "Save Category")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

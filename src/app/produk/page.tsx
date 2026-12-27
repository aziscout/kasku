"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Edit3,
  Package,
  PackagePlus,
  Plus,
  ScanBarcode,
  Search,
  Trash2,
} from "lucide-react";
import type { Product } from "@/lib/types";
import { PRODUCT_CATEGORIES, formatRupiah } from "@/lib/format";
import { BarcodeScannerModal } from "@/components/BarcodeScannerModal";
import { ProductFormModal } from "@/components/ProductFormModal";
import { RestockModal } from "@/components/RestockModal";
import { ConfirmModal } from "@/components/ConfirmModal";
import { useToast } from "@/components/ToastProvider";

function ProdukContent() {
  const { showToast } = useToast();
  const searchParams = useSearchParams();
  const initialLow = searchParams.get("filter") === "low";

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Semua");
  const [lowOnly, setLowOnly] = useState(initialLow);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [prefillBarcode, setPrefillBarcode] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [restockTarget, setRestockTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadProducts = useCallback(async () => {
    try {
      const res = await fetch("/api/products");
      const json = (await res.json()) as { products?: Product[] };
      setProducts(json.products ?? []);
    } catch {
      showToast("Gagal memuat produk.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    let active = true;
    fetch("/api/products")
      .then((res) => res.json())
      .then((json: { products?: Product[] }) => {
        if (active) setProducts(json.products ?? []);
      })
      .catch(() => {
        if (active) showToast("Gagal memuat produk.", "error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (category !== "Semua" && p.category !== category) return false;
      if (lowOnly && p.stock > p.minStock) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.barcode ?? "").toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, search, category, lowOnly]);

  const handleScanDetected = (code: string) => {
    const found = products.find((p) => p.barcode === code);
    if (found) {
      setEditing(found);
      setPrefillBarcode("");
      setFormOpen(true);
      showToast(`Produk ditemukan: ${found.name}`, "info");
    } else {
      setEditing(null);
      setPrefillBarcode(code);
      setFormOpen(true);
      showToast(`Barcode baru (${code}), silakan isi data produk.`, "info");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/products/${deleteTarget.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Gagal menghapus produk.");
      showToast(`"${deleteTarget.name}" dinonaktifkan dari katalog.`);
      setDeleteTarget(null);
      void loadProducts();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menghapus.", "error");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            Produk &amp; Barcode
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Atur harga modal, harga jual, stok minimum, dan kode barcode barang sembako.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="inline-flex h-11 items-center gap-2 rounded-2xl border border-teal-200 bg-teal-50 px-3.5 text-sm font-bold text-teal-800 hover:bg-teal-100"
          >
            <ScanBarcode className="h-4 w-4" />
            <span className="hidden sm:inline">Scan Cari/Tambah</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setPrefillBarcode("");
              setFormOpen(true);
            }}
            className="inline-flex h-11 items-center gap-2 rounded-2xl bg-teal-700 px-4 text-sm font-bold text-white shadow-sm hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            Tambah Produk
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
        <div className="relative sm:col-span-6">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama produk atau barcode..."
            className="h-11 w-full rounded-2xl border border-slate-200 bg-white pl-10 pr-4 text-sm shadow-sm outline-none focus:border-teal-600"
          />
        </div>
        <div className="sm:col-span-3">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm shadow-sm outline-none focus:border-teal-600"
          >
            <option value="Semua">Semua Kategori</option>
            {PRODUCT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-3">
          <button
            type="button"
            onClick={() => setLowOnly((v) => !v)}
            className={`flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl border text-xs font-bold transition-colors ${
              lowOnly
                ? "border-rose-300 bg-rose-50 text-rose-700"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
            Stok Menipis Saja
          </button>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-10 text-center">
          <Package className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-2 text-sm font-bold text-slate-700">Tidak ada produk yang cocok</p>
          <p className="mt-1 text-xs text-slate-500">
            Ubah filter pencarian atau tambahkan produk baru.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="space-y-2.5 md:hidden">
            {filtered.map((p) => {
              const profit = p.sellPrice - p.costPrice;
              const low = p.stock <= p.minStock;
              return (
                <div
                  key={p.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                        {p.category}
                      </span>
                      <p className="mt-1 text-sm font-bold text-slate-900">{p.name}</p>
                      <p className="font-mono text-[11px] text-slate-400">
                        {p.barcode ?? "Tanpa barcode"}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${
                        low ? "bg-rose-100 text-rose-700" : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {p.stock} {p.unit}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-center tabular-nums">
                    <div>
                      <p className="text-[10px] text-slate-500">Modal</p>
                      <p className="text-xs font-bold text-slate-700">
                        {formatRupiah(p.costPrice)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500">Jual</p>
                      <p className="text-xs font-bold text-teal-700">
                        {formatRupiah(p.sellPrice)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-500">Untung</p>
                      <p
                        className={`text-xs font-bold ${
                          profit >= 0 ? "text-emerald-700" : "text-rose-600"
                        }`}
                      >
                        {formatRupiah(profit)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setRestockTarget(p)}
                      className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <PackagePlus className="h-3.5 w-3.5" />
                      Restok
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(p);
                        setFormOpen(true);
                      }}
                      className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(p)}
                      className="flex h-9 items-center justify-center rounded-xl border border-rose-200 px-3 text-xs font-bold text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3.5">Produk &amp; Barcode</th>
                    <th className="px-4 py-3.5">Kategori</th>
                    <th className="px-4 py-3.5 text-right">Harga Modal</th>
                    <th className="px-4 py-3.5 text-right">Harga Jual</th>
                    <th className="px-4 py-3.5 text-right">Untung</th>
                    <th className="px-4 py-3.5 text-center">Stok</th>
                    <th className="px-4 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((p) => {
                    const profit = p.sellPrice - p.costPrice;
                    const low = p.stock <= p.minStock;
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-3">
                          <p className="font-bold text-slate-900">{p.name}</p>
                          <p className="font-mono text-[11px] text-slate-400">
                            {p.barcode ?? "Tanpa barcode"}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
                            {p.category}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-slate-600 tabular-nums">
                          {formatRupiah(p.costPrice)}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-teal-700 tabular-nums">
                          {formatRupiah(p.sellPrice)}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-bold tabular-nums ${
                            profit >= 0 ? "text-emerald-700" : "text-rose-600"
                          }`}
                        >
                          {formatRupiah(profit)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                              low
                                ? "bg-rose-100 text-rose-700"
                                : "bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {p.stock} {p.unit}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setRestockTarget(p)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
                              aria-label="Restok produk"
                            >
                              <PackagePlus className="h-3.5 w-3.5" />
                              Restok
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditing(p);
                                setFormOpen(true);
                              }}
                              className="rounded-lg p-2 text-slate-500 hover:bg-teal-50 hover:text-teal-700"
                              aria-label="Edit produk"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(p)}
                              className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              aria-label="Hapus produk"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <ProductFormModal
        open={formOpen}
        initialProduct={editing}
        prefillBarcode={prefillBarcode}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSaved={() => void loadProducts()}
      />

      <BarcodeScannerModal
        open={scannerOpen}
        title="Scan Barcode Produk"
        subtitle="Jika barang sudah ada akan langsung dibuka untuk diedit; jika baru bisa langsung ditambahkan."
        onClose={() => setScannerOpen(false)}
        onDetected={handleScanDetected}
      />

      <RestockModal
        open={Boolean(restockTarget)}
        product={restockTarget}
        onClose={() => setRestockTarget(null)}
        onRestocked={() => void loadProducts()}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Produk dari Katalog?"
        description={`"${deleteTarget?.name ?? ""}" akan disembunyikan dari kasir, tetapi riwayat penjualan dan laba rugi sebelumnya tetap aman.`}
        confirmLabel="Ya, Hapus"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}

export default function ProdukPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-white" />}>
      <ProdukContent />
    </Suspense>
  );
}

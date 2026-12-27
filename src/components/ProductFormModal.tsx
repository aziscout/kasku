"use client";

import React, { useEffect, useState } from "react";
import { Loader2, ScanBarcode, X } from "lucide-react";
import type { Expense, Product } from "@/lib/types";
import {
  PRODUCT_CATEGORIES,
  PRODUCT_UNITS,
  formatDateFull,
  formatRupiah,
  parsePurchaseMeta,
} from "@/lib/format";
import { BarcodeScannerModal } from "./BarcodeScannerModal";
import { useToast } from "./ToastProvider";

interface ProductFormModalProps {
  open: boolean;
  initialProduct?: Product | null;
  prefillBarcode?: string;
  onClose: () => void;
  onSaved: (product: Product) => void;
}

export function ProductFormModal(props: ProductFormModalProps) {
  if (!props.open) return null;
  const key = `${props.initialProduct?.id ?? "new"}-${props.prefillBarcode ?? ""}`;
  return (
    <ProductFormInner
      key={key}
      initialProduct={props.initialProduct}
      prefillBarcode={props.prefillBarcode}
      onClose={props.onClose}
      onSaved={props.onSaved}
    />
  );
}

function ProductFormInner({
  initialProduct,
  prefillBarcode = "",
  onClose,
  onSaved,
}: Omit<ProductFormModalProps, "open">) {
  const { showToast } = useToast();
  const isEdit = Boolean(initialProduct);

  const [barcode, setBarcode] = useState(initialProduct?.barcode ?? prefillBarcode);
  const [name, setName] = useState(initialProduct?.name ?? "");
  const [category, setCategory] = useState<string>(
    initialProduct?.category ?? PRODUCT_CATEGORIES[0]
  );
  const [unit, setUnit] = useState<string>(initialProduct?.unit ?? "pcs");
  const [costPrice, setCostPrice] = useState(
    initialProduct ? String(initialProduct.costPrice) : ""
  );
  const [sellPrice, setSellPrice] = useState(
    initialProduct ? String(initialProduct.sellPrice) : ""
  );
  const [stock, setStock] = useState(
    initialProduct ? String(initialProduct.stock) : "10"
  );
  const [minStock, setMinStock] = useState(
    initialProduct ? String(initialProduct.minStock) : "5"
  );
  const [saving, setSaving] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [purchases, setPurchases] = useState<Expense[]>([]);
  const [selectedPurchaseId, setSelectedPurchaseId] = useState("");

  useEffect(() => {
    if (isEdit) return;
    let active = true;
    fetch("/api/expenses?period=all")
      .then((r) => r.json())
      .then((json: { expenses?: Expense[] }) => {
        if (!active) return;
        const incoming = (json.expenses ?? []).filter(
          (ex) => ex.category === "Barang Masuk / Kulakan"
        );
        setPurchases(incoming);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isEdit]);

  const selectedPurchase =
    purchases.find((p) => p.id === selectedPurchaseId) ?? null;

  const handleSelectPurchase = (id: string) => {
    setSelectedPurchaseId(id);
    const found = purchases.find((p) => p.id === id);
    if (!found) return;
    setName(found.description);
    const meta = parsePurchaseMeta(found.referenceId);
    if (meta.barcode) {
      setBarcode(meta.barcode);
    }
    if (meta.qty && meta.qty > 0) {
      setStock(String(meta.qty));
      setCostPrice(String(Math.floor(found.amount / meta.qty)));
    }
    showToast(`Data "${found.description}" dimuat dari Barang Masuk!`, "info");
  };

  const numCost = Number(costPrice) || 0;
  const numSell = Number(sellPrice) || 0;
  const margin = numSell - numCost;
  const marginPct = numSell > 0 ? Math.round((margin / numSell) * 1000) / 10 : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast("Nama produk wajib diisi.", "error");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        barcode: barcode.trim() || null,
        name: name.trim(),
        category,
        unit,
        costPrice: Math.max(0, Math.round(Number(costPrice) || 0)),
        sellPrice: Math.max(0, Math.round(Number(sellPrice) || 0)),
        stock: Math.max(0, Math.round(Number(stock) || 0)),
        minStock: Math.max(0, Math.round(Number(minStock) || 0)),
      };
      const url = isEdit ? `/api/products/${initialProduct!.id}` : "/api/products";
      const method = isEdit ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { product?: Product; error?: string };
      if (!res.ok || !json.product) {
        throw new Error(json.error ?? "Gagal menyimpan produk.");
      }
      showToast(isEdit ? "Produk berhasil diperbarui." : "Produk baru ditambahkan!");
      onSaved(json.product);
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan produk.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
        <div className="flex max-h-[94vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-base font-bold text-slate-900">
              {isEdit ? "Edit Produk" : "Tambah Produk Sembako"}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Tutup form"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
            {!isEdit && purchases.length > 0 && (
              <div className="space-y-2 rounded-2xl border border-teal-200/80 bg-teal-50/70 p-3.5">
                <label className="block text-xs font-bold text-teal-900">
                  Pilih dari Barang Masuk / Pengeluaran (Opsional)
                </label>
                <select
                  value={selectedPurchaseId}
                  onChange={(e) => handleSelectPurchase(e.target.value)}
                  className="h-10 w-full rounded-xl border border-teal-200 bg-white px-3 text-xs font-semibold text-slate-800 outline-none focus:border-teal-600"
                >
                  <option value="">-- Isi manual atau pilih barang masuk --</option>
                  {purchases.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.description} — {formatRupiah(p.amount)} ({formatDateFull(p.expenseDate)})
                    </option>
                  ))}
                </select>
                {selectedPurchase && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-teal-800">
                    <span>
                      Total beli: <strong>{formatRupiah(selectedPurchase.amount)}</strong>
                      {(() => {
                        const meta = parsePurchaseMeta(selectedPurchase.referenceId);
                        if (!meta.qty) return null;
                        return (
                          <>
                            {" "}
                            &middot; Isi: <strong>{meta.qty}</strong> &middot; Modal/satuan otomatis:{" "}
                            <strong>{formatRupiah(Math.floor(selectedPurchase.amount / meta.qty))}</strong>
                          </>
                        );
                      })()}
                    </span>
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Kode Barcode <span className="font-normal text-slate-400">(opsional)</span>
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  placeholder="Scan atau ketik kode barcode"
                  className="h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 font-mono text-sm outline-none focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/15"
                />
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 text-xs font-bold text-white hover:bg-teal-800"
                >
                  <ScanBarcode className="h-4 w-4" />
                  Scan
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Nama Produk *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Minyak Goreng Bimoli 2L"
                className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">Kategori</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                >
                  {PRODUCT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">Satuan</label>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                >
                  {PRODUCT_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Harga Modal (Rp) *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                  placeholder="0"
                  className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-semibold tabular-nums outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Harga Jual (Rp) *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={sellPrice}
                  onChange={(e) => setSellPrice(e.target.value)}
                  placeholder="0"
                  className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-semibold tabular-nums outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                />
              </div>
            </div>

            <div
              className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-semibold tabular-nums ${
                margin >= 0
                  ? "bg-emerald-50 text-emerald-800"
                  : "bg-rose-50 text-rose-800"
              }`}
            >
              <span>Estimasi Untung / {unit}</span>
              <span>
                {formatRupiah(margin)} ({marginPct}%)
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  {isEdit ? "Stok Saat Ini" : "Stok Awal"}
                </label>
                <input
                  type="number"
                  min={0}
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-semibold tabular-nums outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Batas Stok Menipis
                </label>
                <input
                  type="number"
                  min={0}
                  value={minStock}
                  onChange={(e) => setMinStock(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-semibold tabular-nums outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                />
              </div>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="h-11 flex-1 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex h-11 flex-[1.5] items-center justify-center gap-2 rounded-xl bg-teal-700 text-sm font-bold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {saving ? "Menyimpan..." : isEdit ? "Simpan Perubahan" : "Simpan Produk"}
              </button>
            </div>
          </form>
        </div>
      </div>

      <BarcodeScannerModal
        open={scannerOpen}
        title="Scan Barcode Kemasan"
        subtitle="Kode barcode akan otomatis dimasukkan ke kolom produk."
        onClose={() => setScannerOpen(false)}
        onDetected={(code) => {
          setBarcode(code);
          showToast(`Barcode terbaca: ${code}`, "info");
        }}
      />
    </>
  );
}

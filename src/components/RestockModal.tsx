"use client";

import React, { useState } from "react";
import { Loader2, PackagePlus, X } from "lucide-react";
import type { Product } from "@/lib/types";
import { encodePurchaseMeta, formatRupiah } from "@/lib/format";
import { useToast } from "./ToastProvider";

interface RestockModalProps {
  open: boolean;
  product: Product | null;
  onClose: () => void;
  onRestocked: () => void;
}

export function RestockModal(props: RestockModalProps) {
  if (!props.open || !props.product) return null;
  return (
    <RestockModalInner
      key={props.product.id}
      product={props.product}
      onClose={props.onClose}
      onRestocked={props.onRestocked}
    />
  );
}

function RestockModalInner({
  product,
  onClose,
  onRestocked,
}: {
  product: Product;
  onClose: () => void;
  onRestocked: () => void;
}) {
  const { showToast } = useToast();
  const [qty, setQty] = useState("10");
  const [totalSpent, setTotalSpent] = useState(String(product.costPrice * 10));
  const [recordExpense, setRecordExpense] = useState(true);
  const [updateCostPrice, setUpdateCostPrice] = useState(true);
  const [reason, setReason] = useState("Restok / Kulakan Supplier");
  const [saving, setSaving] = useState(false);

  const qtyNum = Math.max(0, Math.round(Number(qty) || 0));
  const spentNum = Math.max(0, Math.round(Number(totalSpent) || 0));
  const unitCost = qtyNum > 0 ? Math.floor(spentNum / qtyNum) : product.costPrice;

  const handleQtyChange = (val: string) => {
    setQty(val);
    const n = Math.max(0, Math.round(Number(val) || 0));
    if (n > 0) {
      setTotalSpent(String(n * product.costPrice));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (qtyNum <= 0) {
      showToast("Jumlah tambah stok minimal 1.", "error");
      return;
    }
    setSaving(true);
    try {
      const movRes = await fetch("/api/stock-movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          type: "IN",
          qty: qtyNum,
          unitCost,
          updateProductCostPrice: updateCostPrice,
          reason: reason.trim() || "Restok / Kulakan Supplier",
          recordAsLoss: false,
        }),
      });
      const movJson = (await movRes.json()) as { error?: string };
      if (!movRes.ok) {
        throw new Error(movJson.error ?? "Gagal menambah stok.");
      }

      if (recordExpense && spentNum > 0) {
        const expRes = await fetch("/api/expenses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            category: "Barang Masuk / Kulakan",
            description: `${product.name} (${qtyNum} ${product.unit})`,
            amount: spentNum,
            referenceId: encodePurchaseMeta({
              barcode: product.barcode,
              qty: qtyNum,
            }),
          }),
        });
        if (!expRes.ok) {
          throw new Error("Stok bertambah, tetapi gagal mencatat pengeluaran.");
        }
      }

      showToast(
        recordExpense && spentNum > 0
          ? `Restok +${qtyNum} ${product.unit} & pengeluaran ${formatRupiah(spentNum)} tercatat!`
          : `Stok ${product.name} bertambah +${qtyNum} ${product.unit}!`
      );
      onRestocked();
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan restok.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <PackagePlus className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900">Restok Barang</h2>
              <p className="truncate text-xs text-slate-500">{product.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto px-5 py-4">
          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs tabular-nums">
            <span className="text-slate-500">
              Stok sekarang:{" "}
              <strong className="text-slate-900">
                {product.stock} {product.unit}
              </strong>
            </span>
            <span className="font-bold text-emerald-700">
              Jadi: {product.stock + qtyNum} {product.unit}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Tambah Stok ({product.unit}) *
              </label>
              <input
                type="number"
                min={1}
                required
                value={qty}
                onChange={(e) => handleQtyChange(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-bold tabular-nums outline-none focus:border-teal-600"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Total Beli (Rp) *
              </label>
              <input
                type="number"
                min={0}
                required
                value={totalSpent}
                onChange={(e) => setTotalSpent(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-bold tabular-nums outline-none focus:border-teal-600"
              />
            </div>
          </div>

          <div className="rounded-xl bg-teal-50/70 px-3.5 py-2 text-xs font-semibold text-teal-900 tabular-nums">
            Modal per {product.unit}: <strong>{formatRupiah(unitCost)}</strong>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              Catatan / Supplier
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: Kulakan agen pasar"
              className="h-10 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-teal-600"
            />
          </div>

          <div className="space-y-2 rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-3">
            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-emerald-950">
              <input
                type="checkbox"
                checked={recordExpense}
                onChange={(e) => setRecordExpense(e.target.checked)}
                className="h-4 w-4 rounded accent-emerald-600"
              />
              Catat otomatis sebagai <strong>Pengeluaran (Barang Masuk)</strong>
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-emerald-900">
              <input
                type="checkbox"
                checked={updateCostPrice}
                onChange={(e) => setUpdateCostPrice(e.target.checked)}
                className="h-4 w-4 rounded accent-emerald-600"
              />
              Perbarui harga modal produk ke {formatRupiah(unitCost)}
            </label>
          </div>

          <div className="flex gap-2.5 pt-1">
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
              className="flex h-11 flex-[1.5] items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? "Menyimpan..." : "Simpan Restok"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

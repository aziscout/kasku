"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ClipboardCheck,
  ScanBarcode,
  ShoppingCart,
} from "lucide-react";
import type { Product, StockMovement, StockMovementType } from "@/lib/types";
import {
  STOCK_IN_REASONS,
  STOCK_OUT_REASONS,
  formatDateTime,
  formatRupiah,
} from "@/lib/format";
import { BarcodeScannerModal } from "@/components/BarcodeScannerModal";
import { useToast } from "@/components/ToastProvider";

type MovementTab = "IN" | "OUT" | "ADJUSTMENT";

function StokContent() {
  const { showToast } = useToast();
  const searchParams = useSearchParams();
  const preselectId = searchParams.get("productId") ?? "";

  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);

  const [tab, setTab] = useState<MovementTab>("IN");
  const [selectedId, setSelectedId] = useState(preselectId);
  const [qty, setQty] = useState("1");
  const [newStockValue, setNewStockValue] = useState("0");
  const [unitCost, setUnitCost] = useState("");
  const [updateCostPrice, setUpdateCostPrice] = useState(false);
  const [reason, setReason] = useState<string>(STOCK_IN_REASONS[0]);
  const [recordAsLoss, setRecordAsLoss] = useState(true);
  const [saving, setSaving] = useState(false);

  const [filterType, setFilterType] = useState<StockMovementType | "ALL">("ALL");
  const [scannerOpen, setScannerOpen] = useState(false);

  const applySelectedProduct = useCallback((p: Product | undefined) => {
    if (!p) return;
    setSelectedId(p.id);
    setUnitCost(String(p.costPrice));
    setNewStockValue(String(p.stock));
  }, []);

  const loadData = useCallback(async () => {
    try {
      const [pRes, mRes] = await Promise.all([
        fetch("/api/products"),
        fetch("/api/stock-movements"),
      ]);
      const pJson = (await pRes.json()) as { products?: Product[] };
      const mJson = (await mRes.json()) as { movements?: StockMovement[] };
      const loadedProducts = pJson.products ?? [];
      setProducts(loadedProducts);
      setMovements(mJson.movements ?? []);
      const target =
        loadedProducts.find((p) => p.id === selectedId) ??
        loadedProducts.find((p) => p.id === preselectId) ??
        loadedProducts[0];
      applySelectedProduct(target);
    } catch {
      showToast("Gagal memuat data stok.", "error");
    } finally {
      setLoading(false);
    }
  }, [preselectId, selectedId, applySelectedProduct, showToast]);

  useEffect(() => {
    let active = true;
    Promise.all([fetch("/api/products"), fetch("/api/stock-movements")])
      .then(async ([pRes, mRes]) => {
        const pJson = (await pRes.json()) as { products?: Product[] };
        const mJson = (await mRes.json()) as { movements?: StockMovement[] };
        if (!active) return;
        const loadedProducts = pJson.products ?? [];
        setProducts(loadedProducts);
        setMovements(mJson.movements ?? []);
        const target =
          loadedProducts.find((p) => p.id === preselectId) ?? loadedProducts[0];
        if (target) {
          setSelectedId(target.id);
          setUnitCost(String(target.costPrice));
          setNewStockValue(String(target.stock));
        }
      })
      .catch(() => {
        if (active) showToast("Gagal memuat data stok.", "error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [preselectId, showToast]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedId) ?? null,
    [products, selectedId]
  );

  const switchTab = (next: MovementTab) => {
    setTab(next);
    if (next === "IN") {
      setReason(STOCK_IN_REASONS[0]);
      setRecordAsLoss(false);
    } else if (next === "OUT") {
      setReason(STOCK_OUT_REASONS[0].label);
      setRecordAsLoss(STOCK_OUT_REASONS[0].isLossDefault);
    } else {
      setReason("Stok Opname / Penyesuaian Fisik");
      setRecordAsLoss(false);
    }
  };

  const handleScanDetected = (code: string) => {
    const found = products.find((p) => p.barcode === code);
    if (found) {
      applySelectedProduct(found);
      showToast(`Produk dipilih: ${found.name}`);
    } else {
      showToast(`Barcode "${code}" belum ada di daftar produk.`, "error");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) {
      showToast("Pilih produk terlebih dahulu.", "error");
      return;
    }
    setSaving(true);
    try {
      const payload =
        tab === "ADJUSTMENT"
          ? {
              productId: selectedProduct.id,
              type: "ADJUSTMENT" as const,
              qty: Math.max(1, Math.abs((Number(newStockValue) || 0) - selectedProduct.stock) || 1),
              newStockValue: Math.max(0, Math.round(Number(newStockValue) || 0)),
              unitCost: selectedProduct.costPrice,
              reason: reason.trim() || "Stok Opname",
              recordAsLoss: false,
            }
          : {
              productId: selectedProduct.id,
              type: tab,
              qty: Math.max(1, Math.round(Number(qty) || 1)),
              unitCost: Math.max(0, Math.round(Number(unitCost) || selectedProduct.costPrice)),
              updateProductCostPrice: tab === "IN" ? updateCostPrice : false,
              reason: reason.trim() || (tab === "IN" ? "Barang Masuk" : "Barang Keluar"),
              recordAsLoss: tab === "OUT" ? recordAsLoss : false,
            };

      const res = await fetch("/api/stock-movements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal mencatat perubahan stok.");

      showToast(
        tab === "IN"
          ? "Barang masuk berhasil dicatat!"
          : tab === "OUT"
            ? recordAsLoss
              ? "Barang keluar & kerugian stok berhasil dicatat!"
              : "Barang keluar berhasil dicatat!"
            : "Stok opname berhasil disimpan!"
      );
      setQty("1");
      setUpdateCostPrice(false);
      void loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan.", "error");
    } finally {
      setSaving(false);
    }
  };

  const filteredMovements = useMemo(
    () =>
      movements.filter((m) => (filterType === "ALL" ? true : m.type === filterType)),
    [movements, filterType]
  );

  const previewLoss =
    tab === "OUT" && recordAsLoss
      ? (Number(qty) || 0) * (Number(unitCost) || selectedProduct?.costPrice || 0)
      : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            Barang Masuk &amp; Keluar
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Catat kulakan supplier, barang rusak/kadaluarsa (rugi), atau stok opname.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setScannerOpen(true)}
          className="inline-flex h-11 items-center gap-2 rounded-2xl bg-teal-700 px-4 text-sm font-bold text-white shadow-sm hover:bg-teal-800"
        >
          <ScanBarcode className="h-4 w-4" />
          Scan Pilih Barang
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Form Card */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-5">
          {/* Tabs */}
          <div className="mb-4 grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => switchTab("IN")}
              className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold transition-colors ${
                tab === "IN"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ArrowDownLeft className="h-3.5 w-3.5" />
              Masuk
            </button>
            <button
              type="button"
              onClick={() => switchTab("OUT")}
              className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold transition-colors ${
                tab === "OUT"
                  ? "bg-rose-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
              Keluar
            </button>
            <button
              type="button"
              onClick={() => switchTab("ADJUSTMENT")}
              className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold transition-colors ${
                tab === "ADJUSTMENT"
                  ? "bg-amber-500 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              Opname
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Pilih Produk
              </label>
              <div className="flex gap-2">
                <select
                  value={selectedId}
                  onChange={(e) => {
                    const p = products.find((item) => item.id === e.target.value);
                    applySelectedProduct(p);
                  }}
                  className="h-11 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium outline-none focus:border-teal-600"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Stok: {p.stock} {p.unit})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100"
                  aria-label="Scan barcode produk"
                >
                  <ScanBarcode className="h-5 w-5" />
                </button>
              </div>
              {selectedProduct && (
                <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                  Stok sekarang:{" "}
                  <strong className="text-slate-800">
                    {selectedProduct.stock} {selectedProduct.unit}
                  </strong>{" "}
                  &middot; Modal: {formatRupiah(selectedProduct.costPrice)}
                </p>
              )}
            </div>

            {tab === "ADJUSTMENT" ? (
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Stok Fisik Sebenarnya ({selectedProduct?.unit ?? "pcs"})
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={newStockValue}
                  onChange={(e) => setNewStockValue(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-bold tabular-nums outline-none focus:border-teal-600"
                />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Jumlah ({selectedProduct?.unit ?? "pcs"})
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-bold tabular-nums outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700">
                    Harga Modal / {selectedProduct?.unit ?? "pcs"}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={unitCost}
                    onChange={(e) => setUnitCost(e.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-semibold tabular-nums outline-none focus:border-teal-600"
                  />
                </div>
              </div>
            )}

            {tab === "IN" && (
              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl bg-emerald-50/80 p-3 text-xs font-medium text-emerald-900">
                <input
                  type="checkbox"
                  checked={updateCostPrice}
                  onChange={(e) => setUpdateCostPrice(e.target.checked)}
                  className="h-4 w-4 rounded accent-emerald-600"
                />
                Perbarui juga harga modal produk dengan nominal di atas
              </label>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Alasan / Keterangan
              </label>
              {tab === "IN" && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {STOCK_IN_REASONS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setReason(r)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                        reason === r
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              )}
              {tab === "OUT" && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {STOCK_OUT_REASONS.map((r) => (
                    <button
                      key={r.label}
                      type="button"
                      onClick={() => {
                        setReason(r.label);
                        setRecordAsLoss(r.isLossDefault);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                        reason === r.label
                          ? "bg-rose-600 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              )}
              <input
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Contoh: Kulakan agen pasar induk"
                className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-teal-600"
              />
            </div>

            {tab === "OUT" && (
              <div className="space-y-2 rounded-xl border border-rose-200/80 bg-rose-50/70 p-3">
                <label className="flex cursor-pointer items-start gap-2.5 text-xs font-semibold text-rose-900">
                  <input
                    type="checkbox"
                    checked={recordAsLoss}
                    onChange={(e) => setRecordAsLoss(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded accent-rose-600"
                  />
                  <span>
                    Catat otomatis sebagai <strong>Kerugian Stok</strong> di laporan Laba Rugi
                  </span>
                </label>
                {recordAsLoss && (
                  <p className="pl-6 text-[11px] font-bold text-rose-700 tabular-nums">
                    Nilai kerugian yang dicatat: {formatRupiah(previewLoss)}
                  </p>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={saving || !selectedProduct}
              className={`h-12 w-full rounded-2xl text-sm font-bold text-white shadow-sm transition-colors disabled:opacity-50 ${
                tab === "IN"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : tab === "OUT"
                    ? "bg-rose-600 hover:bg-rose-700"
                    : "bg-amber-500 hover:bg-amber-600"
              }`}
            >
              {saving
                ? "Menyimpan..."
                : tab === "IN"
                  ? "Simpan Barang Masuk"
                  : tab === "OUT"
                    ? "Simpan Barang Keluar"
                    : "Simpan Hasil Opname"}
            </button>
          </form>
        </section>

        {/* History List */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">Riwayat Keluar Masuk</h2>
              <p className="text-xs text-slate-500">
                Semua pergerakan stok barang termasuk penjualan kasir.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "ALL", label: "Semua" },
                  { id: "IN", label: "Masuk" },
                  { id: "OUT", label: "Keluar" },
                  { id: "SALE", label: "Kasir" },
                  { id: "ADJUSTMENT", label: "Opname" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterType(f.id)}
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    filterType === f.id
                      ? "bg-teal-700 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-2xl bg-slate-100" />
              ))}
            </div>
          ) : filteredMovements.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 py-12 text-center text-sm text-slate-500">
              Belum ada catatan pergerakan stok pada filter ini.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredMovements.map((m) => {
                const isPlus = m.type === "IN";
                const isSale = m.type === "SALE";
                const isOut = m.type === "OUT";
                const Icon = isPlus
                  ? ArrowDownLeft
                  : isSale
                    ? ShoppingCart
                    : isOut
                      ? ArrowUpRight
                      : ClipboardCheck;
                const badgeClass = isPlus
                  ? "bg-emerald-50 text-emerald-700"
                  : isSale
                    ? "bg-teal-50 text-teal-700"
                    : isOut
                      ? "bg-rose-50 text-rose-700"
                      : "bg-amber-50 text-amber-700";

                return (
                  <div
                    key={m.id}
                    className="flex items-start justify-between gap-3 py-3"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${badgeClass}`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {m.productName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {m.reason}
                          {m.recordAsLoss && (
                            <span className="ml-1.5 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                              Rugi
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {formatDateTime(m.createdAt)} &middot; Stok {m.previousStock} &rarr;{" "}
                          <strong className="text-slate-600">{m.newStock}</strong>
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <p
                        className={`text-sm font-extrabold ${
                          isPlus
                            ? "text-emerald-700"
                            : isOut || isSale
                              ? "text-rose-600"
                              : "text-amber-700"
                        }`}
                      >
                        {isPlus ? "+" : isOut || isSale ? "-" : "±"}
                        {m.qty}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {formatRupiah(m.totalValue)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <BarcodeScannerModal
        open={scannerOpen}
        title="Scan Barang Masuk/Keluar"
        subtitle="Produk akan otomatis terpilih di formulir stok."
        onClose={() => setScannerOpen(false)}
        onDetected={handleScanDetected}
      />
    </div>
  );
}

export default function StokPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-white" />}>
      <StokContent />
    </Suspense>
  );
}

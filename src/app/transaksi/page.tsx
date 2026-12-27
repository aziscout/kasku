"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Banknote, Calendar, QrCode, RotateCcw, Receipt, X } from "lucide-react";
import type { PaymentMethod, ReportPeriod, Sale, StoreSettings } from "@/lib/types";
import { formatDateTime, formatRupiah } from "@/lib/format";
import { ReceiptModal } from "@/components/ReceiptModal";
import { ConfirmModal } from "@/components/ConfirmModal";
import { useToast } from "@/components/ToastProvider";

export default function TransaksiPage() {
  const { showToast } = useToast();

  const [period, setPeriod] = useState<ReportPeriod>("today");
  const [selectedDate, setSelectedDate] = useState("");
  const [paymentFilter, setPaymentFilter] = useState<PaymentMethod | "ALL">("ALL");
  const [sales, setSales] = useState<Sale[]>([]);
  const [store, setStore] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const [receiptSale, setReceiptSale] = useState<Sale | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Sale | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const buildSalesUrl = useCallback(() => {
    const params = new URLSearchParams();
    params.set("paymentMethod", paymentFilter);
    if (selectedDate) {
      params.set("startDate", selectedDate);
      params.set("endDate", selectedDate);
    } else {
      params.set("period", period);
    }
    return `/api/sales?${params.toString()}`;
  }, [period, selectedDate, paymentFilter]);

  const reload = useCallback(async () => {
    try {
      const [salRes, setRes] = await Promise.all([
        fetch(buildSalesUrl()),
        fetch("/api/settings"),
      ]);
      if (salRes.ok) {
        const sj = (await salRes.json()) as { sales?: Sale[] };
        setSales(sj.sales ?? []);
      }
      if (setRes.ok) {
        const stj = (await setRes.json()) as { settings?: StoreSettings };
        setStore(stj.settings ?? null);
      }
    } catch {
      showToast("Gagal memuat riwayat transaksi.", "error");
    } finally {
      setLoading(false);
    }
  }, [buildSalesUrl, showToast]);

  useEffect(() => {
    let active = true;
    Promise.all([fetch(buildSalesUrl()), fetch("/api/settings")])
      .then(async ([salRes, setRes]) => {
        if (!active) return;
        if (salRes.ok) {
          const sj = (await salRes.json()) as { sales?: Sale[] };
          if (active) setSales(sj.sales ?? []);
        }
        if (setRes.ok) {
          const stj = (await setRes.json()) as { settings?: StoreSettings };
          if (active) setStore(stj.settings ?? null);
        }
      })
      .catch(() => {
        if (active) showToast("Gagal memuat riwayat transaksi.", "error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [buildSalesUrl, showToast]);

  const handleCancelSale = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const res = await fetch(`/api/sales/${cancelTarget.id}/cancel`, {
        method: "POST",
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal membatalkan transaksi.");
      showToast(`Transaksi ${cancelTarget.invoiceNo} dibatalkan & stok dikembalikan.`);
      setCancelTarget(null);
      void reload();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal membatalkan.", "error");
    } finally {
      setCancelling(false);
    }
  };

  const completedSales = sales.filter((s) => s.status === "COMPLETED");
  const totalRevenue = completedSales.reduce((sum, s) => sum + s.total, 0);
  const totalItems = completedSales.reduce(
    (sum, s) => sum + s.items.reduce((a, it) => a + it.qty, 0),
    0
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
          Transaksi (Barang Keluar)
        </h1>
        <p className="text-xs text-slate-500 sm:text-sm">
          Riwayat barang dan produk yang terjual melalui kasir (CASH &amp; QRIS).
        </p>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Transaksi Selesai</p>
          <p className="mt-1 text-xl font-extrabold text-slate-900 tabular-nums">
            {completedSales.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Barang Terjual</p>
          <p className="mt-1 text-xl font-extrabold text-teal-700 tabular-nums">
            {totalItems} item
          </p>
        </div>
        <div className="col-span-2 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:col-span-1">
          <p className="text-xs font-semibold text-slate-500">Total Penjualan</p>
          <p className="mt-1 text-xl font-extrabold text-emerald-700 tabular-nums">
            {formatRupiah(totalRevenue)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {(
              [
                { id: "today", label: "Hari Ini" },
                { id: "7d", label: "7 Hari" },
                { id: "month", label: "Bulan Ini" },
                { id: "last_month", label: "Bulan Lalu" },
                { id: "all", label: "Semua" },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedDate("");
                  setPeriod(p.id);
                }}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  !selectedDate && period === p.id
                    ? "bg-teal-700 text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:flex-none">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                aria-label="Filter tanggal transaksi"
                className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs font-semibold text-slate-700 outline-none focus:border-teal-600"
              />
            </div>
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate("")}
                className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                title="Kembali ke Hari Ini"
              >
                <X className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5">
          {(["ALL", "CASH", "QRIS"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setPaymentFilter(m)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                paymentFilter === m
                  ? m === "QRIS"
                    ? "bg-blue-600 text-white"
                    : m === "CASH"
                      ? "bg-emerald-600 text-white"
                      : "bg-teal-700 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {m === "ALL" ? "Semua" : m}
            </button>
          ))}
        </div>
        <p className="text-[11px] font-medium text-slate-500">
          Reset harian otomatis pukul <strong>08:00 WITA</strong>
        </p>
        </div>
      </div>

      {/* Transaction List */}
      <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
        {loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-100" />
            ))}
          </div>
        ) : sales.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Receipt className="h-10 w-10 text-slate-300" />
            <p className="mt-2 text-sm font-bold text-slate-700">
              Belum ada transaksi pada filter ini
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Barang yang terjual lewat kasir akan otomatis tercatat di sini.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {sales.map((s) => (
              <div
                key={s.id}
                className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <button
                  type="button"
                  onClick={() => setReceiptSale(s)}
                  className="flex min-w-0 flex-1 items-start gap-3 text-left"
                >
                  <span
                    className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      s.status === "CANCELLED"
                        ? "bg-slate-100 text-slate-400"
                        : s.paymentMethod === "QRIS"
                          ? "bg-blue-50 text-blue-700"
                          : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {s.paymentMethod === "QRIS" ? (
                      <QrCode className="h-4 w-4" />
                    ) : (
                      <Banknote className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-slate-900">{s.invoiceNo}</p>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                          s.status === "CANCELLED"
                            ? "bg-rose-100 text-rose-700"
                            : s.paymentMethod === "QRIS"
                              ? "bg-blue-100 text-blue-700"
                              : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {s.status === "CANCELLED" ? "BATAL" : s.paymentMethod}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">{formatDateTime(s.createdAt)}</p>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                      {s.items.map((it) => `${it.productName} (${it.qty} ${it.unit})`).join(", ")}
                    </p>
                  </div>
                </button>

                <div className="flex items-center justify-between gap-3 pl-13 tabular-nums sm:justify-end sm:pl-0">
                  <div className="text-left sm:text-right">
                    <p
                      className={`text-sm font-extrabold ${
                        s.status === "CANCELLED"
                          ? "text-slate-400 line-through"
                          : "text-slate-900"
                      }`}
                    >
                      {formatRupiah(s.total)}
                    </p>
                    <p className="text-[11px] font-semibold text-emerald-700">
                      Untung {formatRupiah(s.grossProfit)}
                    </p>
                  </div>
                  {s.status === "COMPLETED" && (
                    <button
                      type="button"
                      onClick={() => setCancelTarget(s)}
                      className="rounded-xl border border-rose-200 px-2.5 py-1.5 text-[11px] font-bold text-rose-600 hover:bg-rose-50"
                      title="Batalkan & kembalikan stok"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ReceiptModal
        open={Boolean(receiptSale)}
        sale={receiptSale}
        store={store}
        onClose={() => setReceiptSale(null)}
      />

      <ConfirmModal
        open={Boolean(cancelTarget)}
        title="Batalkan Transaksi Ini?"
        description={`Struk ${cancelTarget?.invoiceNo ?? ""} akan ditandai BATAL dan stok semua barang pada transaksi ini akan dikembalikan otomatis ke produk.`}
        confirmLabel="Ya, Batalkan"
        loading={cancelling}
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => void handleCancelSale()}
      />
    </div>
  );
}

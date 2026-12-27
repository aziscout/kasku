"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Banknote,
  Calendar,
  Download,
  Loader2,
  Plus,
  QrCode,
  RotateCcw,
  ScanBarcode,
  Trash2,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  Expense,
  PaymentMethod,
  ProfitLossReport,
  ReportPeriod,
  Sale,
  StoreSettings,
} from "@/lib/types";
import {
  EXPENSE_CATEGORIES,
  csvCell,
  encodePurchaseMeta,
  formatDateFull,
  formatDateTime,
  formatRupiah,
  parsePurchaseMeta,
} from "@/lib/format";
import { BarcodeScannerModal } from "@/components/BarcodeScannerModal";
import { ReceiptModal } from "@/components/ReceiptModal";
import { ConfirmModal } from "@/components/ConfirmModal";
import { useToast } from "@/components/ToastProvider";

type MainTab = "ringkasan" | "pengeluaran" | "transaksi";

function LaporanContent() {
  const { showToast } = useToast();
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as MainTab) || "ringkasan";

  const [tab, setTab] = useState<MainTab>(initialTab === "pengeluaran" ? "pengeluaran" : "ringkasan");
  const [period, setPeriod] = useState<ReportPeriod>("today");
  const [selectedDate, setSelectedDate] = useState("");
  const [paymentFilter, setPaymentFilter] = useState<PaymentMethod | "ALL">("ALL");

  const [report, setReport] = useState<ProfitLossReport | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [store, setStore] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);

  // Add Expense Form
  const [expCat, setExpCat] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [expDesc, setExpDesc] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expBarcode, setExpBarcode] = useState("");
  const [expQty, setExpQty] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [expSaving, setExpSaving] = useState(false);

  // Modals
  const [receiptSale, setReceiptSale] = useState<Sale | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Sale | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const buildRangeQuery = useCallback(() => {
    const params = new URLSearchParams();
    if (selectedDate) {
      params.set("startDate", selectedDate);
      params.set("endDate", selectedDate);
    } else {
      params.set("period", period);
    }
    return params.toString();
  }, [period, selectedDate]);

  const loadAll = useCallback(async () => {
    try {
      const rq = buildRangeQuery();
      const [repRes, expRes, salRes, setRes] = await Promise.all([
        fetch(`/api/reports/pnl?${rq}`),
        fetch(`/api/expenses?${rq}`),
        fetch(`/api/sales?${rq}&paymentMethod=${paymentFilter}`),
        fetch("/api/settings"),
      ]);
      if (repRes.ok) setReport((await repRes.json()) as ProfitLossReport);
      if (expRes.ok) {
        const ej = (await expRes.json()) as { expenses?: Expense[] };
        setExpenses(ej.expenses ?? []);
      }
      if (salRes.ok) {
        const sj = (await salRes.json()) as { sales?: Sale[] };
        setSales(sj.sales ?? []);
      }
      if (setRes.ok) {
        const stj = (await setRes.json()) as { settings?: StoreSettings };
        setStore(stj.settings ?? null);
      }
    } catch {
      showToast("Gagal memuat laporan.", "error");
    } finally {
      setLoading(false);
    }
  }, [buildRangeQuery, paymentFilter, showToast]);

  useEffect(() => {
    let active = true;
    const rq = buildRangeQuery();
    Promise.all([
      fetch(`/api/reports/pnl?${rq}`),
      fetch(`/api/expenses?${rq}`),
      fetch(`/api/sales?${rq}&paymentMethod=${paymentFilter}`),
      fetch("/api/settings"),
    ])
      .then(async ([repRes, expRes, salRes, setRes]) => {
        if (!active) return;
        if (repRes.ok) {
          const rj = (await repRes.json()) as ProfitLossReport;
          if (active) setReport(rj);
        }
        if (expRes.ok) {
          const ej = (await expRes.json()) as { expenses?: Expense[] };
          if (active) setExpenses(ej.expenses ?? []);
        }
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
        if (active) showToast("Gagal memuat laporan.", "error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [buildRangeQuery, paymentFilter, showToast]);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expDesc.trim() || !expAmount) return;
    setExpSaving(true);
    try {
      const referenceId =
        expCat === "Barang Masuk / Kulakan"
          ? encodePurchaseMeta({
              barcode: expBarcode.trim() || null,
              qty: expQty ? Number(expQty) : null,
            })
          : null;

      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: expCat,
          description: expDesc.trim(),
          amount: Math.round(Number(expAmount) || 0),
          referenceId,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal menambah pengeluaran.");
      setExpDesc("");
      setExpAmount("");
      setExpBarcode("");
      setExpQty("");
      showToast("Pengeluaran berhasil dicatat.");
      void loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan.", "error");
    } finally {
      setExpSaving(false);
    }
  };

  const handleDeleteExpense = async (id: string) => {
    try {
      const res = await fetch(`/api/expenses/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Gagal menghapus catatan.");
      showToast("Catatan pengeluaran dihapus.");
      void loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menghapus.", "error");
    }
  };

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
      void loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal membatalkan.", "error");
    } finally {
      setCancelling(false);
    }
  };

  const handleExportCsv = () => {
    const header = [
      "No Struk",
      "Waktu",
      "Status",
      "Metode",
      "Subtotal",
      "Diskon",
      "Total",
      "Modal (HPP)",
      "Laba Kotor",
    ].join(",");
    const rows = sales.map((s) =>
      [
        csvCell(s.invoiceNo),
        csvCell(formatDateTime(s.createdAt)),
        csvCell(s.status),
        csvCell(s.paymentMethod),
        csvCell(s.subtotal),
        csvCell(s.discount),
        csvCell(s.total),
        csvCell(s.totalCost),
        csvCell(s.grossProfit),
      ].join(",")
    );
    const csv = [header, ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kasku-laporan-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Laporan CSV berhasil diunduh.");
  };

  const isNetProfit = (report?.netProfit ?? 0) >= 0;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            Laporan Laba Rugi
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Pantau keuntungan bersih, kerugian stok, biaya operasional, dan CASH vs QRIS.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          <Download className="h-4 w-4" />
          Export CSV
        </button>
      </div>

      {/* Period Filter + Sub Tabs */}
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

          <div className="inline-flex rounded-2xl bg-slate-200/70 p-1">
            {(
              [
                { id: "ringkasan", label: "Laba Rugi" },
                { id: "pengeluaran", label: "Pengeluaran" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-xl px-4 py-1.5 text-xs font-bold transition-colors ${
                  tab === t.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                aria-label="Filter tanggal laporan"
                className="h-9 rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs font-semibold text-slate-700 outline-none focus:border-teal-600"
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
          <p className="text-[11px] font-medium text-slate-500">
            Reset harian otomatis pukul <strong>08:00 WITA</strong>
          </p>
        </div>
      </div>

      {/* TAB: RINGKASAN LABA RUGI */}
      {tab === "ringkasan" && (
        <div className="space-y-4">
          {loading && !report ? (
            <div className="h-64 animate-pulse rounded-3xl bg-white" />
          ) : report ? (
            <>
              {/* Hero Net Profit Card */}
              <div
                className={`rounded-3xl p-5 text-white shadow-lg sm:p-6 ${
                  isNetProfit
                    ? "bg-gradient-to-br from-emerald-700 to-teal-800"
                    : "bg-gradient-to-br from-rose-700 to-red-800"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-white/80">
                      {isNetProfit ? (
                        <TrendingUp className="h-4 w-4" />
                      ) : (
                        <TrendingDown className="h-4 w-4" />
                      )}
                      {isNetProfit ? "Laba Bersih (Untung)" : "Rugi Bersih"}
                    </p>
                    <p className="mt-1 text-3xl font-extrabold tracking-tight tabular-nums sm:text-4xl">
                      {formatRupiah(report.netProfit)}
                    </p>
                    <p className="mt-1 text-xs text-white/85 tabular-nums">
                      Margin Bersih: {report.netMarginPct}% &middot; {report.transactionCount}{" "}
                      transaksi ({report.itemsSold} pcs terjual)
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs tabular-nums">
                    <div className="rounded-2xl bg-white/15 px-4 py-3 backdrop-blur">
                      <p className="flex items-center gap-1 text-white/80">
                        <Banknote className="h-3.5 w-3.5" /> CASH
                      </p>
                      <p className="mt-0.5 text-base font-extrabold">
                        {formatRupiah(report.cashRevenue)}
                      </p>
                      <p className="text-[10px] text-white/75">{report.cashCount} transaksi</p>
                    </div>
                    <div className="rounded-2xl bg-white/15 px-4 py-3 backdrop-blur">
                      <p className="flex items-center gap-1 text-white/80">
                        <QrCode className="h-3.5 w-3.5" /> QRIS
                      </p>
                      <p className="mt-0.5 text-base font-extrabold">
                        {formatRupiah(report.qrisRevenue)}
                      </p>
                      <p className="text-[10px] text-white/75">{report.qrisCount} transaksi</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* P&L Breakdown Statement */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-5">
                  <h2 className="mb-3 text-base font-bold text-slate-900">
                    Rincian Perhitungan Laba Rugi
                  </h2>
                  <div className="space-y-2.5 text-sm tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Total Penjualan (Omzet)</span>
                      <span className="font-bold text-slate-900">
                        {formatRupiah(report.revenue)}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs text-slate-500">
                      <span className="pl-3">Termasuk Diskon Diberikan</span>
                      <span>-{formatRupiah(report.discountTotal)}</span>
                    </div>
                    <div className="flex justify-between border-t border-slate-100 pt-2">
                      <span className="text-slate-600">Harga Pokok Barang (HPP/Modal)</span>
                      <span className="font-semibold text-rose-600">
                        -{formatRupiah(report.cogs)}
                      </span>
                    </div>
                    <div className="flex justify-between rounded-xl bg-emerald-50 px-3 py-2 font-bold text-emerald-800">
                      <span>Laba Kotor ({report.grossMarginPct}%)</span>
                      <span>{formatRupiah(report.grossProfit)}</span>
                    </div>
                    <div className="flex justify-between pt-1">
                      <span className="text-slate-600">Biaya Operasional</span>
                      <span className="font-semibold text-rose-600">
                        -{formatRupiah(report.operatingExpenses)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Kerugian Stok (Rusak/Hilang)</span>
                      <span className="font-semibold text-rose-600">
                        -{formatRupiah(report.stockLossExpenses)}
                      </span>
                    </div>
                    <div
                      className={`flex justify-between border-t-2 border-slate-200 pt-3 text-base font-extrabold ${
                        isNetProfit ? "text-emerald-700" : "text-rose-700"
                      }`}
                    >
                      <span>{isNetProfit ? "Laba Bersih" : "Rugi Bersih"}</span>
                      <span>{formatRupiah(report.netProfit)}</span>
                    </div>
                  </div>
                </div>

                {/* Daily Chart */}
                <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-7">
                  <h2 className="mb-3 text-base font-bold text-slate-900">
                    Grafik Pendapatan vs Laba Bersih
                  </h2>
                  {report.dailySeries.length === 0 ? (
                    <div className="flex h-60 items-center justify-center rounded-2xl bg-slate-50 text-sm text-slate-400">
                      Belum ada data transaksi pada periode ini.
                    </div>
                  ) : (
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={report.dailySeries}
                          margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                          <XAxis
                            dataKey="label"
                            tick={{ fontSize: 11, fill: "#64748b" }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            tick={{ fontSize: 11, fill: "#64748b" }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(v: number) =>
                              v >= 1000 ? `${Math.round(v / 1000)}rb` : String(v)
                            }
                          />
                          <Tooltip
                            formatter={(val) => formatRupiah(Number(val ?? 0))}
                            contentStyle={{
                              borderRadius: 12,
                              border: "1px solid #e2e8f0",
                              fontSize: 12,
                            }}
                          />
                          <Bar dataKey="revenue" name="Omzet" fill="#0f766e" radius={[6, 6, 0, 0]} />
                          <Bar
                            dataKey="grossProfit"
                            name="Laba Kotor"
                            fill="#10b981"
                            radius={[6, 6, 0, 0]}
                          />
                          <Bar dataKey="expense" name="Biaya/Rugi" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>

              {/* Top Products & Expense Breakdown */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
                  <h2 className="mb-3 text-base font-bold text-slate-900">
                    Produk Paling Menguntungkan
                  </h2>
                  {report.topProducts.length === 0 ? (
                    <p className="py-8 text-center text-sm text-slate-400">Belum ada penjualan.</p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {report.topProducts.map((tp, idx) => (
                        <div
                          key={`${tp.productId ?? tp.productName}-${idx}`}
                          className="flex items-center justify-between gap-3 py-2.5 text-sm"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-xs font-extrabold text-teal-700">
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-bold text-slate-900">
                                {tp.productName}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                Terjual {tp.qty} {tp.unit}
                              </p>
                            </div>
                          </div>
                          <div className="shrink-0 text-right tabular-nums">
                            <p className="font-bold text-slate-900">
                              {formatRupiah(tp.revenue)}
                            </p>
                            <p className="text-[11px] font-semibold text-emerald-700">
                              Untung {formatRupiah(tp.profit)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
                  <h2 className="mb-3 text-base font-bold text-slate-900">
                    Rincian Biaya &amp; Kerugian
                  </h2>
                  {report.expenseByCategory.length === 0 ? (
                    <p className="py-8 text-center text-sm text-slate-400">
                      Tidak ada pengeluaran tercatat di periode ini.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {report.expenseByCategory.map((c) => {
                        const pct =
                          report.totalExpenses > 0
                            ? Math.round((c.amount / report.totalExpenses) * 100)
                            : 0;
                        return (
                          <div key={c.category}>
                            <div className="mb-1 flex justify-between text-xs font-semibold">
                              <span className="text-slate-700">{c.category}</span>
                              <span className="text-rose-700 tabular-nums">
                                {formatRupiah(c.amount)} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-rose-500"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* TAB: PENGELUARAN / KERUGIAN */}
      {tab === "pengeluaran" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          <form
            onSubmit={handleAddExpense}
            className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm lg:sticky lg:top-6 lg:col-span-5"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Catat Pengeluaran / Barang Masuk
              </h2>
              <p className="text-xs text-slate-500">
                Otomatis mengurangi angka Laba Bersih di laporan.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  "Barang Masuk / Kulakan",
                  "Pemakaian Pribadi",
                  "Operasional",
                  "Lainnya",
                ] as const
              ).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setExpCat(q)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                    expCat === q
                      ? "bg-teal-700 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">Kategori</label>
              <select
                value={expCat}
                onChange={(e) => setExpCat(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-teal-600"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                {expCat === "Barang Masuk / Kulakan"
                  ? "Nama Barang yang Dibeli *"
                  : "Keterangan *"}
              </label>
              <input
                type="text"
                required
                value={expDesc}
                onChange={(e) => setExpDesc(e.target.value)}
                placeholder={
                  expCat === "Barang Masuk / Kulakan"
                    ? "Contoh: Minuman Gelas 1 Dus (isi 24)"
                    : "Contoh: Beli kantong kresek / Token listrik"
                }
                className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-teal-600"
              />
            </div>
            {expCat === "Barang Masuk / Kulakan" && (
              <div className="space-y-3 rounded-2xl border border-teal-200/70 bg-teal-50/50 p-3.5">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-teal-900">
                    Scan Barcode Barang <span className="font-normal text-teal-700">(opsional)</span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={expBarcode}
                      onChange={(e) => setExpBarcode(e.target.value)}
                      placeholder="Scan atau ketik kode barcode"
                      className="h-10 flex-1 rounded-xl border border-teal-200 bg-white px-3 font-mono text-xs outline-none focus:border-teal-600"
                    />
                    <button
                      type="button"
                      onClick={() => setScannerOpen(true)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-teal-700 px-3 text-xs font-bold text-white hover:bg-teal-800"
                    >
                      <ScanBarcode className="h-4 w-4" />
                      Scan
                    </button>
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-teal-900">
                    Isi / Jumlah Satuan <span className="font-normal text-teal-700">(opsional)</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={expQty}
                    onChange={(e) => setExpQty(e.target.value)}
                    placeholder="Contoh: 10 (untuk 1 pak isi 10 btl)"
                    className="h-10 w-full rounded-xl border border-teal-200 bg-white px-3 text-xs font-semibold tabular-nums outline-none focus:border-teal-600"
                  />
                  {Number(expAmount) > 0 && Number(expQty) > 0 && (
                    <p className="mt-1 text-[11px] font-semibold text-teal-800 tabular-nums">
                      Modal per satuan: {formatRupiah(Math.floor(Number(expAmount) / Number(expQty)))}
                    </p>
                  )}
                </div>
              </div>
            )}
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Nominal (Rp)
              </label>
              <input
                type="number"
                min={1}
                required
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                placeholder="0"
                className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-bold tabular-nums outline-none focus:border-teal-600"
              />
            </div>
            <button
              type="submit"
              disabled={expSaving}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-rose-600 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {expSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {expSaving ? "Menyimpan..." : "Simpan Pengeluaran"}
            </button>
          </form>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-7">
            <h2 className="mb-3 text-base font-bold text-slate-900">
              Daftar Pengeluaran ({expenses.length})
            </h2>
            {expenses.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-400">
                Belum ada pengeluaran tercatat di periode ini.
              </p>
            ) : (
              <div className="max-h-[540px] divide-y divide-slate-100 overflow-y-auto pr-1">
                {expenses.map((ex) => (
                  <div
                    key={ex.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                          ex.category === "Kerugian Stok"
                            ? "bg-rose-100 text-rose-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {ex.category}
                      </span>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {ex.description}
                      </p>
                      {(() => {
                        const meta = parsePurchaseMeta(ex.referenceId);
                        if (!meta.barcode && !meta.qty) return null;
                        return (
                          <p className="mt-0.5 text-[11px] text-teal-700">
                            {meta.qty ? `Isi: ${meta.qty}` : ""}
                            {meta.qty && meta.barcode ? " · " : ""}
                            {meta.barcode ? (
                              <span className="font-mono">Barcode: {meta.barcode}</span>
                            ) : null}
                          </p>
                        );
                      })()}
                      <p className="text-[11px] text-slate-400">
                        {formatDateFull(ex.expenseDate)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-sm font-extrabold text-rose-600 tabular-nums">
                        -{formatRupiah(ex.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleDeleteExpense(ex.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Hapus pengeluaran"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: RIWAYAT TRANSAKSI */}
      {tab === "transaksi" && (
        <div className="space-y-3 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              Riwayat Transaksi Kasir ({sales.length})
            </h2>
            <div className="flex gap-1.5">
              {(["ALL", "CASH", "QRIS"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentFilter(m)}
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    paymentFilter === m
                      ? m === "QRIS"
                        ? "bg-blue-600 text-white"
                        : m === "CASH"
                          ? "bg-emerald-600 text-white"
                          : "bg-teal-700 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {m === "ALL" ? "Semua" : m}
                </button>
              ))}
            </div>
          </div>

          {sales.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              Belum ada transaksi pada filter ini.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {sales.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <button
                    type="button"
                    onClick={() => setReceiptSale(s)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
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
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {s.invoiceNo}
                        </p>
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
                      <p className="text-xs text-slate-500">
                        {formatDateTime(s.createdAt)} &middot; {s.items.length} jenis barang
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-3 tabular-nums">
                    <div className="text-right">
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
      )}

      <ReceiptModal
        open={Boolean(receiptSale)}
        sale={receiptSale}
        store={store}
        onClose={() => setReceiptSale(null)}
      />

      <ConfirmModal
        open={Boolean(cancelTarget)}
        title="Batalkan Transaksi Ini?"
        description={`Struk ${cancelTarget?.invoiceNo ?? ""} akan ditandai BATAL dan stok semua barang pada transaksi ini akan dikembalikan otomatis ke gudang.`}
        confirmLabel="Ya, Batalkan"
        loading={cancelling}
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => void handleCancelSale()}
      />

      <BarcodeScannerModal
        open={scannerOpen}
        title="Scan Barcode Barang Masuk"
        subtitle="Barcode akan otomatis disimpan dan terisi saat tambah produk."
        onClose={() => setScannerOpen(false)}
        onDetected={(code) => {
          setExpBarcode(code);
          showToast(`Barcode terbaca: ${code}`, "info");
        }}
      />
    </div>
  );
}

export default function LaporanPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-white" />}>
      <LaporanContent />
    </Suspense>
  );
}

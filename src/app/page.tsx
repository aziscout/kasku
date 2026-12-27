"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Package,
  QrCode,
  RefreshCw,
  ScanBarcode,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
  Wallet,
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
import type { DashboardSummary, Sale, StoreSettings } from "@/lib/types";
import { formatCompactRupiah, formatDateTime, formatRupiah } from "@/lib/format";
import { ReceiptModal } from "@/components/ReceiptModal";

export default function DashboardPage() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [store, setStore] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);

  const load = useCallback(async (showSpinner = true) => {
    if (showSpinner) setLoading(true);
    setError(null);
    try {
      const [dashRes, setRes] = await Promise.all([
        fetch("/api/dashboard"),
        fetch("/api/settings"),
      ]);
      const dashJson = (await dashRes.json()) as DashboardSummary & { error?: string };
      if (!dashRes.ok) throw new Error(dashJson.error ?? "Gagal memuat ringkasan.");
      setData(dashJson);
      if (setRes.ok) {
        const setJson = (await setRes.json()) as { settings?: StoreSettings };
        setStore(setJson.settings ?? null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([fetch("/api/dashboard"), fetch("/api/settings")])
      .then(async ([dashRes, setRes]) => {
        const dashJson = (await dashRes.json()) as DashboardSummary & { error?: string };
        if (!active) return;
        if (!dashRes.ok) throw new Error(dashJson.error ?? "Gagal memuat ringkasan.");
        setData(dashJson);
        if (setRes.ok) {
          const setJson = (await setRes.json()) as { settings?: StoreSettings };
          if (active) setStore(setJson.settings ?? null);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Gagal memuat data.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-3xl bg-white" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-3xl bg-white" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-3xl border border-rose-200 bg-white p-6 text-center shadow-sm">
        <AlertTriangle className="mx-auto h-10 w-10 text-rose-500" />
        <h2 className="mt-3 text-base font-bold text-slate-900">Belum Bisa Memuat Dashboard</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">{error}</p>
        <div className="mt-4 flex justify-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-bold text-white"
          >
            <RefreshCw className="h-4 w-4" />
            Muat Ulang
          </button>
          <Link
            href="/pengaturan"
            className="inline-flex items-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700"
          >
            Buka Pengaturan
          </Link>
        </div>
      </div>
    );
  }

  const netPositive = data.todayNetProfit >= 0;

  return (
    <div className="space-y-5">
      {/* Hero Header */}
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-700 p-5 text-white shadow-lg shadow-teal-900/15 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-100">
              {store?.storeName ?? "Toko Sembako KASKU"}
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Halo, semangat jualan hari ini!
            </h1>
            <p className="mt-1 text-sm text-teal-50/90">
              {data.todayTransactions} transaksi hari ini &middot;{" "}
              {data.totalActiveProducts} produk aktif
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/kasir"
              className="inline-flex h-11 items-center gap-2 rounded-2xl bg-white px-4 text-sm font-bold text-teal-800 shadow-sm transition-transform hover:bg-teal-50 active:scale-[0.98]"
            >
              <ScanBarcode className="h-4 w-4" />
              Mulai Kasir
            </Link>
            <Link
              href="/stok"
              className="inline-flex h-11 items-center gap-2 rounded-2xl bg-white/15 px-4 text-sm font-semibold text-white ring-1 ring-white/25 hover:bg-white/25"
            >
              <ArrowDownLeft className="h-4 w-4" />
              Barang Masuk
            </Link>
          </div>
        </div>
      </section>

      {/* Primary KPI Cards */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Omzet Hari Ini</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <ShoppingBag className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2.5 text-lg font-extrabold tracking-tight text-slate-900 tabular-nums sm:text-2xl">
            {formatRupiah(data.todayRevenue)}
          </p>
          <p className="mt-1 text-[11px] font-medium text-slate-500">
            {data.todayTransactions} transaksi &middot; Laba kotor {formatCompactRupiah(data.todayProfit)}
          </p>
        </div>

        <Link
          href="/laporan?tab=pengeluaran"
          className="rounded-2xl border border-rose-200/70 bg-white p-4 shadow-sm transition-colors hover:bg-rose-50/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Pengeluaran Hari Ini</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2.5 text-lg font-extrabold tracking-tight text-rose-600 tabular-nums sm:text-2xl">
            {formatRupiah(data.todayExpenses)}
          </p>
          <p className="mt-1 text-[11px] font-medium text-slate-500">
            Reset 08:00 WITA &middot; Lihat rincian →
          </p>
        </Link>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Laba Bersih Hari Ini</span>
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                netPositive
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-rose-50 text-rose-600"
              }`}
            >
              {netPositive ? (
                <TrendingUp className="h-4 w-4" />
              ) : (
                <TrendingDown className="h-4 w-4" />
              )}
            </span>
          </div>
          <p
            className={`mt-2.5 text-lg font-extrabold tracking-tight tabular-nums sm:text-2xl ${
              netPositive ? "text-emerald-700" : "text-rose-600"
            }`}
          >
            {formatRupiah(data.todayNetProfit)}
          </p>
          <p className="mt-1 text-[11px] font-medium text-slate-500 tabular-nums">
            Laba Kotor {formatCompactRupiah(data.todayProfit)} &minus; Pengeluaran{" "}
            {formatCompactRupiah(data.todayExpenses)}
          </p>
        </div>

        <Link
          href="/produk?filter=low"
          className={`rounded-2xl border p-4 shadow-sm transition-colors ${
            data.lowStockCount > 0
              ? "border-rose-200 bg-rose-50/50 hover:bg-rose-50"
              : "border-slate-200/80 bg-white hover:bg-slate-50"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Stok Menipis</span>
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                data.lowStockCount > 0
                  ? "bg-rose-100 text-rose-600"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              <Package className="h-4 w-4" />
            </span>
          </div>
          <p
            className={`mt-2.5 text-lg font-extrabold tracking-tight tabular-nums sm:text-2xl ${
              data.lowStockCount > 0 ? "text-rose-600" : "text-slate-900"
            }`}
          >
            {data.lowStockCount} produk
          </p>
          <p className="mt-1 text-[11px] font-semibold text-slate-500">
            {data.lowStockCount > 0 ? "Ketuk untuk restok segera →" : "Semua stok masih aman"}
          </p>
        </Link>
      </section>

      {/* CASH vs QRIS Breakdown */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:gap-4">
        <div className="flex items-center gap-4 rounded-2xl border border-emerald-200/70 bg-white p-4 shadow-sm">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
            <Banknote className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-500">Pembayaran CASH Hari Ini</p>
            <p className="mt-0.5 text-xl font-extrabold text-slate-900 tabular-nums">
              {formatRupiah(data.todayCashRevenue)}
            </p>
            <p className="text-[11px] font-medium text-emerald-700">
              {data.todayCashCount} transaksi tunai
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-2xl border border-blue-200/70 bg-white p-4 shadow-sm">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
            <QrCode className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-500">Pembayaran QRIS Hari Ini</p>
            <p className="mt-0.5 text-xl font-extrabold text-slate-900 tabular-nums">
              {formatRupiah(data.todayQrisRevenue)}
            </p>
            <p className="text-[11px] font-medium text-blue-700">
              {data.todayQrisCount} transaksi non-tunai
            </p>
          </div>
        </div>
      </section>

      {/* Chart + Low Stock */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-2">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">Tren 7 Hari Terakhir</h2>
              <p className="text-xs text-slate-500">Perbandingan omzet, laba kotor, dan biaya</p>
            </div>
            <Link
              href="/laporan"
              className="text-xs font-bold text-teal-700 hover:text-teal-800"
            >
              Detail Laba Rugi →
            </Link>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.chart7Days} margin={{ top: 6, right: 6, left: -12, bottom: 0 }}>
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
                <Bar dataKey="profit" name="Laba Kotor" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expense" name="Biaya/Rugi" fill="#f43f5e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Stok Perlu Kulakan</h2>
            <Link href="/stok" className="text-xs font-bold text-teal-700">
              Restok
            </Link>
          </div>
          {data.lowStockProducts.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center rounded-2xl bg-emerald-50/60 p-4 text-center">
              <Package className="h-8 w-8 text-emerald-600" />
              <p className="mt-2 text-sm font-bold text-emerald-900">Semua stok aman</p>
              <p className="text-xs text-emerald-700">
                Belum ada barang di bawah batas minimum.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {data.lowStockProducts.map((p) => (
                <Link
                  key={p.id}
                  href={`/stok?productId=${p.id}`}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 transition-colors hover:border-teal-200 hover:bg-teal-50/40"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{p.name}</p>
                    <p className="text-[11px] text-slate-500">
                      Batas min: {p.minStock} {p.unit}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-rose-100 px-2.5 py-1 text-xs font-bold text-rose-700 tabular-nums">
                    Sisa {p.stock}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Recent Transactions */}
      <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Transaksi Terbaru</h2>
            <p className="text-xs text-slate-500">Ketuk transaksi untuk melihat / cetak struk</p>
          </div>
          <Link href="/laporan?tab=transaksi" className="text-xs font-bold text-teal-700">
            Lihat Semua →
          </Link>
        </div>

        {data.recentSales.length === 0 ? (
          <div className="rounded-2xl bg-slate-50 py-10 text-center text-sm text-slate-500">
            Belum ada transaksi. Buka menu{" "}
            <Link href="/kasir" className="font-bold text-teal-700 underline">
              Kasir
            </Link>{" "}
            untuk mulai menjual.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {data.recentSales.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedSale(s)}
                className="flex w-full items-center justify-between gap-3 py-3 text-left transition-colors hover:bg-slate-50/70"
              >
                <div className="flex min-w-0 items-center gap-3">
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
                    <p className="truncate text-xs text-slate-500">
                      {formatDateTime(s.createdAt)} &middot; {s.items.length} jenis barang
                    </p>
                  </div>
                </div>
                <div className="shrink-0 text-right tabular-nums">
                  <p
                    className={`text-sm font-extrabold ${
                      s.status === "CANCELLED"
                        ? "text-slate-400 line-through"
                        : "text-slate-900"
                    }`}
                  >
                    {formatRupiah(s.total)}
                  </p>
                  <p className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-600">
                    <ArrowUpRight className="h-3 w-3" />
                    +{formatRupiah(s.grossProfit)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      <ReceiptModal
        open={Boolean(selectedSale)}
        sale={selectedSale}
        store={store}
        onClose={() => setSelectedSale(null)}
      />
    </div>
  );
}

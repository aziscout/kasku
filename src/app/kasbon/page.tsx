"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Banknote,
  BookOpen,
  CheckCircle2,
  Loader2,
  MessageCircle,
  QrCode,
  Receipt,
  Search,
  X,
} from "lucide-react";
import type { Sale, StoreSettings } from "@/lib/types";
import { formatDateTime, formatRupiah, parseKasbonMeta } from "@/lib/format";
import { ReceiptModal } from "@/components/ReceiptModal";
import { useToast } from "@/components/ToastProvider";

type FilterTab = "UNPAID" | "PAID" | "ALL";

export default function KasbonPage() {
  const { showToast } = useToast();
  const [sales, setSales] = useState<Sale[]>([]);
  const [store, setStore] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const [tab, setTab] = useState<FilterTab>("UNPAID");
  const [search, setSearch] = useState("");
  const [receiptSale, setReceiptSale] = useState<Sale | null>(null);

  // Payment Modal State
  const [payTarget, setPayTarget] = useState<Sale | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<"CASH" | "QRIS">("CASH");
  const [paying, setPaying] = useState(false);

  const reload = useCallback(async () => {
    try {
      const [sRes, stRes] = await Promise.all([
        fetch("/api/sales?period=all&paymentMethod=KASBON"),
        fetch("/api/settings"),
      ]);
      if (sRes.ok) {
        const sj = (await sRes.json()) as { sales?: Sale[] };
        setSales((sj.sales ?? []).filter((s) => s.status === "COMPLETED"));
      }
      if (stRes.ok) {
        const stj = (await stRes.json()) as { settings?: StoreSettings };
        setStore(stj.settings ?? null);
      }
    } catch {
      showToast("Gagal memuat daftar kasbon.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/sales?period=all&paymentMethod=KASBON"),
      fetch("/api/settings"),
    ])
      .then(async ([sRes, stRes]) => {
        if (!active) return;
        if (sRes.ok) {
          const sj = (await sRes.json()) as { sales?: Sale[] };
          if (active) setSales((sj.sales ?? []).filter((s) => s.status === "COMPLETED"));
        }
        if (stRes.ok) {
          const stj = (await stRes.json()) as { settings?: StoreSettings };
          if (active) setStore(stj.settings ?? null);
        }
      })
      .catch(() => {
        if (active) showToast("Gagal memuat daftar kasbon.", "error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  const enriched = useMemo(() => {
    return sales.map((s) => {
      const meta = parseKasbonMeta(s.note) ?? {
        customerName: "Pelanggan",
        phone: null,
        paidAmount: s.cashReceived,
        payments: [],
        note: s.note,
      };
      const remaining = Math.max(0, s.total - meta.paidAmount);
      return { sale: s, meta, remaining, isPaid: remaining <= 0 };
    });
  }, [sales]);

  const stats = useMemo(() => {
    const unpaid = enriched.filter((x) => !x.isPaid);
    const totalOwed = unpaid.reduce((sum, x) => sum + x.remaining, 0);
    const totalPaid = enriched.reduce((sum, x) => sum + x.meta.paidAmount, 0);
    return {
      totalOwed,
      totalPaid,
      unpaidCount: unpaid.length,
    };
  }, [enriched]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter((x) => {
      if (tab === "UNPAID" && x.isPaid) return false;
      if (tab === "PAID" && !x.isPaid) return false;
      if (!q) return true;
      return (
        x.meta.customerName.toLowerCase().includes(q) ||
        x.sale.invoiceNo.toLowerCase().includes(q) ||
        (x.meta.phone ?? "").toLowerCase().includes(q)
      );
    });
  }, [enriched, tab, search]);

  const openPayModal = (sale: Sale, remaining: number) => {
    setPayTarget(sale);
    setPayAmount(String(remaining));
    setPayMethod("CASH");
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const amt = Math.round(Number(payAmount) || 0);
    if (amt <= 0) {
      showToast("Nominal pembayaran harus lebih dari 0.", "error");
      return;
    }
    setPaying(true);
    try {
      const res = await fetch(`/api/sales/${payTarget.id}/pay-debt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: amt, method: payMethod }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal mencatat pembayaran.");
      showToast("Pembayaran kasbon berhasil dicatat!");
      setPayTarget(null);
      void reload();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan.", "error");
    } finally {
      setPaying(false);
    }
  };

  const handleRemindWa = (customerName: string, phone: string | null | undefined, invoiceNo: string, remaining: number) => {
    const storeName = store?.storeName ?? "Toko Sembako KASKU";
    const text = `Halo ${customerName}, mengingatkan catatan kasbon di *${storeName}* (No: ${invoiceNo}) dengan sisa tagihan *${formatRupiah(remaining)}*. Terima kasih!`;
    const cleanPhone = (phone ?? "").replace(/[^\d]/g, "").replace(/^0/, "62");
    const url = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank", "noopener");
  };

  const targetRemaining = payTarget
    ? Math.max(
        0,
        payTarget.total - (parseKasbonMeta(payTarget.note)?.paidAmount ?? payTarget.cashReceived)
      )
    : 0;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
          Kasbon / Hutang Pelanggan
        </h1>
        <p className="text-xs text-slate-500 sm:text-sm">
          Pantau siapa saja yang masih menghutang, catat cicilan/pelunasan, dan tagih via WhatsApp.
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-rose-200/80 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Total Piutang (Belum Lunas)</p>
          <p className="mt-1 text-2xl font-extrabold text-rose-600 tabular-nums">
            {formatRupiah(stats.totalOwed)}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Jumlah Kasbon Aktif</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-700 tabular-nums">
            {stats.unpaidCount} transaksi
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Total Sudah Dibayar</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700 tabular-nums">
            {formatRupiah(stats.totalPaid)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1.5">
          {(
            [
              { id: "UNPAID", label: "Belum Lunas" },
              { id: "PAID", label: "Lunas" },
              { id: "ALL", label: "Semua" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                tab === t.id
                  ? "bg-teal-700 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama pelanggan / no. struk..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm outline-none focus:border-teal-600"
          />
        </div>
      </div>

      {/* Debt List */}
      <div className="space-y-3">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-28 animate-pulse rounded-2xl bg-white" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-200 bg-white py-12 text-center">
            <BookOpen className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-2 text-sm font-bold text-slate-700">
              {tab === "UNPAID"
                ? "Tidak ada kasbon yang belum lunas"
                : "Belum ada catatan kasbon"}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Pilih metode pembayaran <strong>KASBON</strong> di Kasir untuk mencatat hutang pembeli.
            </p>
          </div>
        ) : (
          filtered.map(({ sale, meta, remaining, isPaid }) => (
            <div
              key={sale.id}
              className={`rounded-2xl border bg-white p-4 shadow-sm transition-colors ${
                isPaid ? "border-emerald-200/80" : "border-amber-200/90"
              }`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-extrabold text-slate-900">
                      {meta.customerName}
                    </h3>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                        isPaid
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {isPaid ? "LUNAS" : "BELUM LUNAS"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {sale.invoiceNo} &middot; {formatDateTime(sale.createdAt)}
                    {meta.phone ? ` · WA: ${meta.phone}` : ""}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-600">
                    {sale.items.map((it) => `${it.productName} (${it.qty} ${it.unit})`).join(", ")}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-center tabular-nums sm:min-w-[260px]">
                  <div>
                    <p className="text-[10px] text-slate-500">Total</p>
                    <p className="text-xs font-bold text-slate-800">{formatRupiah(sale.total)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500">Dibayar</p>
                    <p className="text-xs font-bold text-emerald-700">
                      {formatRupiah(meta.paidAmount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500">Sisa</p>
                    <p
                      className={`text-xs font-extrabold ${
                        isPaid ? "text-emerald-700" : "text-rose-600"
                      }`}
                    >
                      {formatRupiah(remaining)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                {!isPaid && (
                  <>
                    <button
                      type="button"
                      onClick={() => openPayModal(sale, remaining)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 text-xs font-bold text-white hover:bg-teal-800"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Bayar / Cicil
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleRemindWa(meta.customerName, meta.phone, sale.invoiceNo, remaining)
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Tagih WA
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setReceiptSale(sale)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Receipt className="h-3.5 w-3.5" />
                  Struk
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Pay Debt Modal */}
      {payTarget && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/65 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <form
            onSubmit={handlePaySubmit}
            className="w-full max-w-sm space-y-4 rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Bayar / Cicil Kasbon
                </h2>
                <p className="text-xs text-slate-500">
                  Sisa hutang: <strong className="text-rose-600">{formatRupiah(targetRemaining)}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPayMethod("CASH")}
                className={`flex items-center justify-center gap-1.5 rounded-xl border-2 py-2.5 text-xs font-bold ${
                  payMethod === "CASH"
                    ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 text-slate-600"
                }`}
              >
                <Banknote className="h-4 w-4" />
                CASH
              </button>
              <button
                type="button"
                onClick={() => setPayMethod("QRIS")}
                className={`flex items-center justify-center gap-1.5 rounded-xl border-2 py-2.5 text-xs font-bold ${
                  payMethod === "QRIS"
                    ? "border-blue-600 bg-blue-50 text-blue-800"
                    : "border-slate-200 text-slate-600"
                }`}
              >
                <QrCode className="h-4 w-4" />
                QRIS
              </button>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Nominal Dibayar (Rp)
              </label>
              <input
                type="number"
                min={1}
                max={targetRemaining}
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="h-12 w-full rounded-xl border border-slate-300 px-3.5 text-lg font-extrabold tabular-nums outline-none focus:border-teal-600"
              />
              <button
                type="button"
                onClick={() => setPayAmount(String(targetRemaining))}
                className="mt-1.5 text-xs font-bold text-teal-700 hover:underline"
              >
                Lunasin Semua ({formatRupiah(targetRemaining)})
              </button>
            </div>

            <button
              type="submit"
              disabled={paying}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 text-sm font-bold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {paying && <Loader2 className="h-4 w-4 animate-spin" />}
              {paying ? "Menyimpan..." : "Simpan Pembayaran"}
            </button>
          </form>
        </div>
      )}

      <ReceiptModal
        open={Boolean(receiptSale)}
        sale={receiptSale}
        store={store}
        onClose={() => setReceiptSale(null)}
      />
    </div>
  );
}

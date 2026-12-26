"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  PackagePlus,
  Plus,
  ScanBarcode,
  Trash2,
  Wallet,
} from "lucide-react";
import type { Expense, ReportPeriod } from "@/lib/types";
import {
  EXPENSE_CATEGORIES,
  encodePurchaseMeta,
  formatDateFull,
  formatRupiah,
  parsePurchaseMeta,
} from "@/lib/format";
import { BarcodeScannerModal } from "@/components/BarcodeScannerModal";
import { useToast } from "@/components/ToastProvider";

const QUICK_CATEGORIES = [
  "Barang Masuk / Kulakan",
  "Pemakaian Pribadi",
  "Operasional",
  "Lainnya",
] as const;

export default function PengeluaranPage() {
  const { showToast } = useToast();

  const [period, setPeriod] = useState<ReportPeriod>("month");
  const [filterCategory, setFilterCategory] = useState("Semua");
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);

  const [category, setCategory] = useState<string>("Barang Masuk / Kulakan");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState("");
  const [barcode, setBarcode] = useState("");
  const [itemQty, setItemQty] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const reload = useCallback(async () => {
    try {
      const res = await fetch(`/api/expenses?period=${period}`);
      if (!res.ok) throw new Error("Gagal memuat pengeluaran.");
      const json = (await res.json()) as { expenses?: Expense[] };
      setExpenses(json.expenses ?? []);
    } catch {
      showToast("Gagal memuat data pengeluaran.", "error");
    } finally {
      setLoading(false);
    }
  }, [period, showToast]);

  useEffect(() => {
    let active = true;
    const today = new Date().toISOString().slice(0, 10);
    queueMicrotask(() => {
      if (active) setExpenseDate((prev) => prev || today);
    });
    fetch(`/api/expenses?period=${period}`)
      .then((r) => r.json())
      .then((json: { expenses?: Expense[] }) => {
        if (active) setExpenses(json.expenses ?? []);
      })
      .catch(() => {
        if (active) showToast("Gagal memuat data pengeluaran.", "error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [period, showToast]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim() || !amount) return;
    setSaving(true);
    try {
      const referenceId =
        category === "Barang Masuk / Kulakan"
          ? encodePurchaseMeta({
              barcode: barcode.trim() || null,
              qty: itemQty ? Number(itemQty) : null,
            })
          : null;

      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          description: description.trim(),
          amount: Math.round(Number(amount) || 0),
          expenseDate: expenseDate || undefined,
          referenceId,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal mencatat pengeluaran.");
      setDescription("");
      setAmount("");
      setBarcode("");
      setItemQty("");
      showToast("Pengeluaran berhasil dicatat!");
      void reload();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal menyimpan pengeluaran.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/expenses/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Gagal menghapus catatan.");
      showToast("Catatan pengeluaran dihapus.");
      void reload();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menghapus.", "error");
    }
  };

  const totals = useMemo(() => {
    const total = expenses.reduce((s, e) => s + e.amount, 0);
    const barangMasuk = expenses
      .filter((e) => e.category === "Barang Masuk / Kulakan")
      .reduce((s, e) => s + e.amount, 0);
    const pribadi = expenses
      .filter((e) => e.category === "Pemakaian Pribadi")
      .reduce((s, e) => s + e.amount, 0);
    const lainnya = total - barangMasuk - pribadi;
    return { total, barangMasuk, pribadi, lainnya };
  }, [expenses]);

  const filtered = useMemo(
    () =>
      filterCategory === "Semua"
        ? expenses
        : expenses.filter((e) => e.category === filterCategory),
    [expenses, filterCategory]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            Pengeluaran
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Catat pembelian barang masuk/kulakan, pemakaian pribadi, operasional, dan biaya lainnya.
          </p>
        </div>
        <Link
          href="/produk"
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3.5 text-xs font-bold text-teal-800 hover:bg-teal-100"
        >
          <PackagePlus className="h-4 w-4" />
          Tambah Produk dari Barang Masuk
        </Link>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Total Pengeluaran</p>
          <p className="mt-1 text-lg font-extrabold text-rose-600 tabular-nums sm:text-xl">
            {formatRupiah(totals.total)}
          </p>
        </div>
        <div className="rounded-2xl border border-teal-200/80 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Barang Masuk / Kulakan</p>
          <p className="mt-1 text-lg font-extrabold text-teal-700 tabular-nums sm:text-xl">
            {formatRupiah(totals.barangMasuk)}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Pemakaian Pribadi</p>
          <p className="mt-1 text-lg font-extrabold text-amber-700 tabular-nums sm:text-xl">
            {formatRupiah(totals.pribadi)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500">Operasional &amp; Lainnya</p>
          <p className="mt-1 text-lg font-extrabold text-slate-900 tabular-nums sm:text-xl">
            {formatRupiah(totals.lainnya)}
          </p>
        </div>
      </div>

      {/* Period Filter */}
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
            onClick={() => setPeriod(p.id)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
              period === p.id
                ? "bg-teal-700 text-white shadow-sm"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Form Card */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-5"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <Wallet className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900">Catat Pengeluaran</h2>
              <p className="text-xs text-slate-500">Pilih kategori lalu isi nominalnya.</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {QUICK_CATEGORIES.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setCategory(q)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  category === q
                    ? "bg-teal-700 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {q}
              </button>
            ))}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              Kategori Lengkap
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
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
              {category === "Barang Masuk / Kulakan"
                ? "Nama Barang yang Dibeli *"
                : "Keterangan *"}
            </label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                category === "Barang Masuk / Kulakan"
                  ? "Contoh: Minuman Gelas 1 Dus (isi 24)"
                  : "Contoh: Token listrik / Keperluan pribadi"
              }
              className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-teal-600"
            />
            {category === "Barang Masuk / Kulakan" && (
              <p className="mt-1.5 text-[11px] font-medium text-teal-700">
                Data ini otomatis bisa langsung dipilih saat Anda klik{" "}
                <strong>Tambah Produk</strong> di menu Produk.
              </p>
            )}
          </div>

          {category === "Barang Masuk / Kulakan" && (
            <div className="space-y-3 rounded-2xl border border-teal-200/70 bg-teal-50/50 p-3.5">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-teal-900">
                  Scan Barcode Barang <span className="font-normal text-teal-700">(opsional)</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={barcode}
                    onChange={(e) => setBarcode(e.target.value)}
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
                  value={itemQty}
                  onChange={(e) => setItemQty(e.target.value)}
                  placeholder="Contoh: 10 (untuk 1 pak isi 10 btl)"
                  className="h-10 w-full rounded-xl border border-teal-200 bg-white px-3 text-xs font-semibold tabular-nums outline-none focus:border-teal-600"
                />
                {Number(amount) > 0 && Number(itemQty) > 0 && (
                  <p className="mt-1 text-[11px] font-semibold text-teal-800 tabular-nums">
                    Modal per satuan: {formatRupiah(Math.floor(Number(amount) / Number(itemQty)))}
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Nominal (Rp) *
              </label>
              <input
                type="number"
                min={1}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm font-bold tabular-nums outline-none focus:border-teal-600"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                Tanggal
              </label>
              <input
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-teal-600"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            {saving ? "Menyimpan..." : "Simpan Pengeluaran"}
          </button>
        </form>

        {/* Expense List */}
        <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              Riwayat Pengeluaran ({filtered.length})
            </h2>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 outline-none"
            >
              <option value="Semua">Semua Kategori</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-2xl bg-slate-100" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-400">
              Belum ada catatan pengeluaran pada filter ini.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {filtered.map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                        ex.category === "Barang Masuk / Kulakan"
                          ? "bg-teal-100 text-teal-800"
                          : ex.category === "Pemakaian Pribadi"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {ex.category}
                    </span>
                    <p className="mt-1 text-sm font-bold text-slate-900">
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
                      onClick={() => void handleDelete(ex.id)}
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

      <BarcodeScannerModal
        open={scannerOpen}
        title="Scan Barcode Barang Masuk"
        subtitle="Barcode akan otomatis disimpan dan terisi saat tambah produk."
        onClose={() => setScannerOpen(false)}
        onDetected={(code) => {
          setBarcode(code);
          showToast(`Barcode terbaca: ${code}`, "info");
        }}
      />
    </div>
  );
}

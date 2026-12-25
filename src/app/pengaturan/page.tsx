"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Database,
  RefreshCw,
  Save,
  Smartphone,
  Store,
} from "lucide-react";
import type { DbMode, StoreSettings } from "@/lib/types";
import { ConfirmModal } from "@/components/ConfirmModal";
import { useToast } from "@/components/ToastProvider";

export default function PengaturanPage() {
  const { showToast } = useToast();
  const [dbMode, setDbMode] = useState<DbMode>("local");
  const [storeName, setStoreName] = useState("Toko Sembako KASKU");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [qrisNote, setQrisNote] = useState("");
  const [receiptFooter, setReceiptFooter] = useState("");
  const [saving, setSaving] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/settings");
      if (!res.ok) return;
      const json = (await res.json()) as { settings?: StoreSettings; dbMode?: DbMode };
      if (json.dbMode) setDbMode(json.dbMode);
      if (json.settings) {
        setStoreName(json.settings.storeName);
        setAddress(json.settings.address);
        setPhone(json.settings.phone);
        setQrisNote(json.settings.qrisNote);
        setReceiptFooter(json.settings.receiptFooter);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/settings")
      .then(async (res) => {
        if (!res.ok || !active) return;
        const json = (await res.json()) as { settings?: StoreSettings; dbMode?: DbMode };
        if (!active) return;
        if (json.dbMode) setDbMode(json.dbMode);
        if (json.settings) {
          setStoreName(json.settings.storeName);
          setAddress(json.settings.address);
          setPhone(json.settings.phone);
          setQrisNote(json.settings.qrisNote);
          setReceiptFooter(json.settings.receiptFooter);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeName: storeName.trim(),
          address: address.trim(),
          phone: phone.trim(),
          qrisNote: qrisNote.trim(),
          receiptFooter: receiptFooter.trim(),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Gagal menyimpan pengaturan.");
      showToast("Pengaturan toko berhasil disimpan!");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      const res = await fetch("/api/settings/reset-demo", { method: "POST" });
      if (!res.ok) throw new Error("Gagal mereset data demo.");
      showToast("Data demo lokal berhasil dikembalikan ke awal.");
      setResetOpen(false);
      void load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal reset.", "error");
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
          Pengaturan &amp; Database
        </h1>
        <p className="text-xs text-slate-500 sm:text-sm">
          Atur identitas toko pada struk dan cek panduan koneksi PostgreSQL gratis di Vercel.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Store Settings Form */}
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm lg:col-span-6"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Store className="h-5 w-5" />
            </span>
            <h2 className="text-base font-bold text-slate-900">Identitas Toko &amp; Struk</h2>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">Nama Toko</label>
            <input
              type="text"
              required
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-teal-600"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">Alamat Toko</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Contoh: Jl. Merdeka No. 10, Bandung"
              className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-teal-600"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              No. HP / WhatsApp
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0812-xxxx-xxxx"
              className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-teal-600"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              Catatan Pembayaran QRIS
            </label>
            <textarea
              rows={2}
              value={qrisNote}
              onChange={(e) => setQrisNote(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-teal-600"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              Pesan Penutup Struk
            </label>
            <input
              type="text"
              value={receiptFooter}
              onChange={(e) => setReceiptFooter(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-teal-600"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? "Menyimpan..." : "Simpan Pengaturan"}
          </button>
        </form>

        {/* Database Status & Vercel Free Postgres Guide */}
        <div className="space-y-4 lg:col-span-6">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <Database className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-900">Status Database</h2>
                  <p className="text-xs text-slate-500">
                    {dbMode === "postgres"
                      ? "Terhubung ke PostgreSQL Cloud (siap produksi)."
                      : dbMode === "local"
                        ? "Mode Lokal aktif (.kasku-local/store.json)."
                        : "DATABASE_URL belum diatur di server ini."}
                  </p>
                </div>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  dbMode === "postgres"
                    ? "bg-emerald-100 text-emerald-800"
                    : dbMode === "local"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-rose-100 text-rose-800"
                }`}
              >
                {dbMode === "postgres"
                  ? "PostgreSQL"
                  : dbMode === "local"
                    ? "Lokal"
                    : "Belum Diatur"}
              </span>
            </div>

            {dbMode === "local" && (
              <button
                type="button"
                onClick={() => setResetOpen(true)}
                className="mt-4 inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Reset Data Demo Lokal
              </button>
            )}
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">
              Panduan Deploy Gratis: Vercel + PostgreSQL
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              PostgreSQL <strong>bisa digunakan GRATIS</strong> di Vercel lewat integrasi{" "}
              <strong>Neon Serverless Postgres</strong> (rekomendasi utama) atau{" "}
              <strong>Supabase</strong> melalui Vercel Marketplace.
            </p>
            <ol className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-700">
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                <span>
                  Push folder proyek <strong>kasku</strong> ke repository GitHub Anda, lalu import
                  di <strong>Vercel</strong>.
                </span>
              </li>
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                <span>
                  Di dashboard Vercel, buka menu <strong>Storage &rarr; Browse Marketplace &rarr; Neon</strong>{" "}
                  (Free Plan) — Vercel otomatis mengisi{" "}
                  <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">DATABASE_URL</code>.
                </span>
              </li>
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                <span>
                  Salin <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">DATABASE_URL</code>{" "}
                  ke file <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">.env.local</code>,
                  lalu jalankan <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">npm run db:push</code>{" "}
                  (dan opsional <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">npm run db:seed</code>).
                </span>
              </li>
              <li className="flex gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                <span>
                  Redeploy di Vercel. Semua data stok, transaksi CASH/QRIS, dan laba rugi
                  otomatis sinkron di HP, tablet, dan laptop!
                </span>
              </li>
            </ol>
          </div>

          <div className="flex items-start gap-3 rounded-3xl border border-teal-200/70 bg-teal-50/70 p-4 text-xs leading-relaxed text-teal-900">
            <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
            <div>
              <p className="font-bold">Tips Pasang di HP seperti Aplikasi Kasir:</p>
              <p className="mt-0.5">
                Setelah dibuka lewat link HTTPS Vercel di Chrome (Android) atau Safari (iPhone),
                pilih menu <strong>&ldquo;Tambahkan ke Layar Utama&rdquo;</strong>. Kamera HP
                akan langsung aktif untuk scan barcode tanpa alat scanner tambahan.
              </p>
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={resetOpen}
        title="Reset Data Demo Lokal?"
        description="Seluruh perubahan uji coba pada mode lokal akan dikembalikan ke data awal sembako. Ini tidak memengaruhi database PostgreSQL cloud."
        confirmLabel="Ya, Reset"
        variant="primary"
        loading={resetting}
        onCancel={() => setResetOpen(false)}
        onConfirm={() => void handleResetDemo()}
      />
    </div>
  );
}

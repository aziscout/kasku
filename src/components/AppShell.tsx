"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  BarChart3,
  Database,
  LayoutDashboard,
  LogOut,
  Package,
  ScanBarcode,
  Settings,
  Store,
  Wallet,
} from "lucide-react";
import type { DbMode } from "@/lib/types";

const NAV_ITEMS = [
  { href: "/", label: "Beranda", shortLabel: "Beranda", icon: LayoutDashboard },
  { href: "/kasir", label: "Kasir", shortLabel: "Kasir", icon: ScanBarcode, highlight: true },
  { href: "/produk", label: "Produk", shortLabel: "Produk", icon: Package },
  { href: "/transaksi", label: "Transaksi", shortLabel: "Transaksi", icon: ArrowLeftRight },
  { href: "/pengeluaran", label: "Pengeluaran", shortLabel: "Biaya", icon: Wallet, mobileHidden: true },
  { href: "/laporan", label: "Laba Rugi", shortLabel: "Laba Rugi", icon: BarChart3 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [dbMode, setDbMode] = useState<DbMode | null>(null);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.replace("/login");
    router.refresh();
  };

  useEffect(() => {
    if (pathname === "/login") return;
    let active = true;
    fetch("/api/health")
      .then((r) => r.json())
      .then((d: { dbMode?: DbMode }) => {
        if (active && d.dbMode) setDbMode(d.dbMode);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  if (pathname === "/login") {
    return <>{children}</>;
  }

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const dbBadge =
    dbMode === "postgres" ? (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200/70">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        PostgreSQL
      </span>
    ) : dbMode === "local" ? (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200/80">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
        Mode Lokal
      </span>
    ) : dbMode === "unconfigured" ? (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
        DB Belum Diatur
      </span>
    ) : null;

  return (
    <div className="min-h-screen bg-[#f6f8f7]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-slate-200/80 lg:bg-white">
        <div className="flex h-16 items-center gap-3 border-b border-slate-100 px-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
            <Store className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-lg font-extrabold tracking-tight text-slate-900">KASKU</p>
            <p className="truncate text-[11px] font-medium text-slate-500">
              Kasir &amp; Buku Sembako
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                  active
                    ? "bg-teal-700 text-white shadow-sm shadow-teal-900/15"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className={`h-5 w-5 shrink-0 ${active ? "text-white" : "text-slate-400"}`} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}

          <div className="pt-4">
            <p className="px-3.5 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Lainnya
            </p>
            <Link
              href="/pengaturan"
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                isActive("/pengaturan")
                  ? "bg-teal-700 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Settings
                className={`h-5 w-5 shrink-0 ${
                  isActive("/pengaturan") ? "text-white" : "text-slate-400"
                }`}
              />
              <span>Pengaturan &amp; DB</span>
            </Link>
          </div>
        </nav>

        <div className="border-t border-slate-100 p-4">
          <Link
            href="/pengaturan"
            className="flex flex-col gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 transition-colors hover:bg-slate-100"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Database className="h-3.5 w-3.5 text-teal-700" />
                Status Data
              </span>
              {dbBadge}
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500">
              {dbMode === "postgres"
                ? "Tersimpan aman di PostgreSQL cloud."
                : dbMode === "local"
                  ? "Simulasi lokal aktif. Siap deploy ke Vercel + Neon gratis."
                  : "Buka pengaturan untuk menghubungkan database."}
            </p>
          </Link>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="mt-2.5 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-4 w-4" />
            Keluar (Logout)
          </button>
        </div>
      </aside>

      {/* Mobile / Tablet Top Header */}
      <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur lg:hidden">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white">
            <Store className="h-4 w-4" />
          </div>
          <span className="text-base font-extrabold tracking-tight text-slate-900">KASKU</span>
        </Link>
        <div className="flex items-center gap-2">
          {dbBadge}
          <Link
            href="/pengaturan"
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors ${
              isActive("/pengaturan")
                ? "bg-teal-700 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
            aria-label="Pengaturan"
          >
            <Settings className="h-5 w-5" />
          </Link>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-600"
            aria-label="Keluar"
            title="Keluar (Logout)"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="min-h-screen pb-24 lg:pb-10 lg:pl-64">
        {dbMode === "unconfigured" && (
          <div className="no-print border-b border-rose-200 bg-rose-50 px-4 py-2.5 text-center text-xs font-medium text-rose-800 sm:text-sm">
            Database PostgreSQL belum diatur di server ini. Tambahkan{" "}
            <code className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-xs">
              DATABASE_URL
            </code>{" "}
            (Neon/Supabase gratis) di Environment Variables Vercel.
          </div>
        )}
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-6 lg:px-8">{children}</div>
      </main>

      {/* Mobile / Tablet Bottom Navigation */}
      <nav
        className="no-print pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 bg-white/95 backdrop-blur lg:hidden"
        aria-label="Navigasi utama"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 items-center px-1 pt-1.5">
          {NAV_ITEMS.filter((item) => !item.mobileHidden).map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            if (item.highlight) {
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex flex-col items-center justify-center gap-0.5 py-1"
                >
                  <span
                    className={`-mt-4 flex h-12 w-12 items-center justify-center rounded-2xl shadow-md transition-transform active:scale-95 ${
                      active
                        ? "bg-teal-700 text-white shadow-teal-900/25 ring-4 ring-white"
                        : "bg-teal-600 text-white shadow-teal-900/20 ring-4 ring-white"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span
                    className={`text-[10px] font-bold ${
                      active ? "text-teal-700" : "text-slate-600"
                    }`}
                  >
                    {item.shortLabel}
                  </span>
                </Link>
              );
            }
            return (
              <Link
                key={item.href}
                href={item.href}
                className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl py-1 transition-colors active:bg-slate-100"
              >
                <Icon
                  className={`h-5 w-5 ${active ? "text-teal-700" : "text-slate-400"}`}
                />
                <span
                  className={`text-[10px] font-semibold ${
                    active ? "text-teal-700" : "text-slate-500"
                  }`}
                >
                  {item.shortLabel}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

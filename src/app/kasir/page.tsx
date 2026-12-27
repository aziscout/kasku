"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Banknote,
  BookOpen,
  CheckCircle2,
  Loader2,
  Minus,
  Plus,
  QrCode,
  ScanBarcode,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from "lucide-react";
import type { PaymentMethod, Product, Sale, StoreSettings } from "@/lib/types";
import { encodeKasbonMeta, formatRupiah } from "@/lib/format";
import { BarcodeScannerModal } from "@/components/BarcodeScannerModal";
import { ProductFormModal } from "@/components/ProductFormModal";
import { ReceiptModal } from "@/components/ReceiptModal";
import { useToast } from "@/components/ToastProvider";

interface CartLine {
  product: Product;
  qty: number;
}

export default function KasirPage() {
  const { showToast } = useToast();

  const [products, setProducts] = useState<Product[]>([]);
  const [store, setStore] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("Semua");

  const [cart, setCart] = useState<CartLine[]>([]);
  const [discountInput, setDiscountInput] = useState("");
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const [scannerOpen, setScannerOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [cashInput, setCashInput] = useState("");
  const [note, setNote] = useState("");
  const [kasbonName, setKasbonName] = useState("");
  const [kasbonPhone, setKasbonPhone] = useState("");
  const [kasbonDp, setKasbonDp] = useState("0");
  const [submitting, setSubmitting] = useState(false);

  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const [unknownBarcode, setUnknownBarcode] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [pRes, sRes] = await Promise.all([
        fetch("/api/products"),
        fetch("/api/settings"),
      ]);
      const pJson = (await pRes.json()) as { products?: Product[] };
      setProducts(pJson.products ?? []);
      if (sRes.ok) {
        const sJson = (await sRes.json()) as { settings?: StoreSettings };
        setStore(sJson.settings ?? null);
      }
    } catch {
      showToast("Gagal memuat daftar produk.", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    let active = true;
    Promise.all([fetch("/api/products"), fetch("/api/settings")])
      .then(async ([pRes, sRes]) => {
        const pJson = (await pRes.json()) as { products?: Product[] };
        if (!active) return;
        setProducts(pJson.products ?? []);
        if (sRes.ok) {
          const sJson = (await sRes.json()) as { settings?: StoreSettings };
          if (active) setStore(sJson.settings ?? null);
        }
      })
      .catch(() => {
        if (active) showToast("Gagal memuat daftar produk.", "error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  const categories = useMemo(() => {
    const set = new Set<string>(["Semua"]);
    products.forEach((p) => set.add(p.category));
    return Array.from(set);
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (activeCategory !== "Semua" && p.category !== activeCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.barcode ?? "").toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, search, activeCategory]);

  const addToCart = useCallback(
    (product: Product) => {
      if (product.stock <= 0) {
        showToast(`Stok "${product.name}" sedang habis.`, "error");
        return;
      }
      setCart((prev) => {
        const idx = prev.findIndex((line) => line.product.id === product.id);
        if (idx === -1) {
          return [...prev, { product, qty: 1 }];
        }
        const current = prev[idx];
        if (current.qty + 1 > product.stock) {
          showToast(`Maksimal stok tersedia: ${product.stock} ${product.unit}.`, "error");
          return prev;
        }
        const next = [...prev];
        next[idx] = { ...current, qty: current.qty + 1 };
        return next;
      });
    },
    [showToast]
  );

  const handleBarcodeLookup = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim();
      if (!code) return;

      // Fast lookup from already loaded list
      const localMatch = products.find((p) => p.barcode === code);
      if (localMatch) {
        addToCart(localMatch);
        showToast(`+1 ${localMatch.name}`);
        return;
      }

      // Check backend in case another device just added the product
      try {
        const res = await fetch(`/api/products/barcode/${encodeURIComponent(code)}`);
        if (res.ok) {
          const json = (await res.json()) as { product?: Product };
          if (json.product) {
            setProducts((prev) => [...prev, json.product!]);
            addToCart(json.product);
            showToast(`+1 ${json.product.name}`);
            return;
          }
        }
      } catch {
        // ignore network hiccup
      }

      setScannerOpen(false);
      setUnknownBarcode(code);
      showToast(`Barcode "${code}" belum terdaftar. Silakan tambahkan.`, "info");
    },
    [products, addToCart, showToast]
  );

  // Support USB/Bluetooth barcode scanner or pressing Enter on exact barcode in search input
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && search.trim().length > 0) {
      e.preventDefault();
      const exact = products.find((p) => p.barcode === search.trim());
      if (exact) {
        addToCart(exact);
        showToast(`+1 ${exact.name}`);
        setSearch("");
      } else if (/^\d{6,}$/.test(search.trim())) {
        void handleBarcodeLookup(search.trim());
        setSearch("");
      } else if (filteredProducts.length === 1) {
        addToCart(filteredProducts[0]);
        showToast(`+1 ${filteredProducts[0].name}`);
        setSearch("");
      }
    }
  };

  const updateQty = (productId: string, delta: number) => {
    setCart((prev) => {
      const idx = prev.findIndex((l) => l.product.id === productId);
      if (idx === -1) return prev;
      const line = prev[idx];
      const nextQty = line.qty + delta;
      if (nextQty <= 0) return prev.filter((l) => l.product.id !== productId);
      if (nextQty > line.product.stock) {
        showToast(`Stok tersisa hanya ${line.product.stock} ${line.product.unit}.`, "error");
        return prev;
      }
      const next = [...prev];
      next[idx] = { ...line, qty: nextQty };
      return next;
    });
  };

  const setExactQty = (productId: string, val: number) => {
    setCart((prev) =>
      prev.map((line) => {
        if (line.product.id !== productId) return line;
        const clamped = Math.max(1, Math.min(line.product.stock, Math.floor(val) || 1));
        return { ...line, qty: clamped };
      })
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((l) => l.product.id !== productId));
  };

  const totalItems = cart.reduce((s, l) => s + l.qty, 0);
  const subtotal = cart.reduce((s, l) => s + l.product.sellPrice * l.qty, 0);
  const discount = Math.min(subtotal, Math.max(0, Math.round(Number(discountInput) || 0)));
  const grandTotal = Math.max(0, subtotal - discount);

  const cashReceivedNum = Math.max(0, Math.round(Number(cashInput) || 0));
  const changeAmount = paymentMethod === "CASH" ? cashReceivedNum - grandTotal : 0;

  const openCheckout = () => {
    if (cart.length === 0) {
      showToast("Keranjang masih kosong. Scan atau pilih produk dulu.", "info");
      return;
    }
    setPaymentMethod("CASH");
    setCashInput(String(grandTotal));
    setNote("");
    setKasbonName("");
    setKasbonPhone("");
    setKasbonDp("0");
    setMobileCartOpen(false);
    setCheckoutOpen(true);
  };

  const handleCheckoutSubmit = async () => {
    if (cart.length === 0) return;
    if (paymentMethod === "CASH" && cashReceivedNum < grandTotal) {
      showToast("Uang tunai yang diterima masih kurang dari total.", "error");
      return;
    }
    if (paymentMethod === "KASBON" && !kasbonName.trim()) {
      showToast("Nama pembeli/penghutang wajib diisi untuk kasbon.", "error");
      return;
    }
    setSubmitting(true);
    try {
      const dpAmt = Math.min(grandTotal, Math.max(0, Math.round(Number(kasbonDp) || 0)));
      const finalNote =
        paymentMethod === "KASBON"
          ? encodeKasbonMeta({
              customerName: kasbonName.trim(),
              phone: kasbonPhone.trim() || null,
              paidAmount: dpAmt,
              payments:
                dpAmt > 0
                  ? [{ amount: dpAmt, method: "CASH", paidAt: new Date().toISOString() }]
                  : [],
              note: note.trim() || null,
            })
          : note.trim() || null;

      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentMethod,
          discount,
          cashReceived:
            paymentMethod === "CASH"
              ? cashReceivedNum
              : paymentMethod === "KASBON"
                ? dpAmt
                : grandTotal,
          note: finalNote,
          items: cart.map((l) => ({ productId: l.product.id, qty: l.qty })),
        }),
      });
      const json = (await res.json()) as { sale?: Sale; error?: string };
      if (!res.ok || !json.sale) {
        throw new Error(json.error ?? "Gagal memproses transaksi.");
      }

      setLastSale(json.sale);
      setCheckoutOpen(false);
      setCart([]);
      setDiscountInput("");
      setCashInput("");
      showToast(`Pembayaran ${json.sale.paymentMethod} berhasil dicatat!`);
      // Refresh stocks immediately
      void loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Gagal menyimpan transaksi.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const quickCashOptions = useMemo(() => {
    const set = new Set<number>([grandTotal]);
    [10000, 20000, 50000, 100000, 200000].forEach((n) => {
      if (n >= grandTotal) set.add(n);
    });
    const roundUp50 = Math.ceil(grandTotal / 50000) * 50000;
    if (roundUp50 > grandTotal) set.add(roundUp50);
    return Array.from(set).sort((a, b) => a - b).slice(0, 5);
  }, [grandTotal]);

  const cartContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
        <div className="flex items-center gap-2">
          <ShoppingCart className="h-5 w-5 text-teal-700" />
          <h2 className="text-sm font-bold text-slate-900">
            Keranjang ({totalItems})
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {cart.length > 0 && (
            <button
              type="button"
              onClick={() => setCart([])}
              className="text-xs font-semibold text-rose-600 hover:text-rose-700"
            >
              Kosongkan
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileCartOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3">
        {cart.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center">
            <ScanBarcode className="h-9 w-9 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-600">Keranjang kosong</p>
            <p className="mt-0.5 text-xs text-slate-400">
              Scan barcode kamera atau ketuk produk di sebelah kiri.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {cart.map((line) => (
              <div
                key={line.product.id}
                className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">
                      {line.product.name}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {formatRupiah(line.product.sellPrice)} / {line.product.unit}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromCart(line.product.id)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Hapus item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-0.5">
                    <button
                      type="button"
                      onClick={() => updateQty(line.product.id, -1)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 active:bg-slate-200"
                      aria-label="Kurangi jumlah"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={line.product.stock}
                      value={line.qty}
                      onChange={(e) => setExactQty(line.product.id, Number(e.target.value))}
                      className="w-10 text-center text-sm font-bold text-slate-900 tabular-nums outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => updateQty(line.product.id, 1)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-teal-700 hover:bg-teal-50 active:bg-teal-100"
                      aria-label="Tambah jumlah"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                    {formatRupiah(line.product.sellPrice * line.qty)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Summary & Pay CTA */}
      <div className="space-y-3 border-t border-slate-100 bg-white p-4">
        <div className="flex items-center justify-between gap-3">
          <label className="text-xs font-semibold text-slate-500">Diskon (Rp)</label>
          <input
            type="number"
            min={0}
            value={discountInput}
            onChange={(e) => setDiscountInput(e.target.value)}
            placeholder="0"
            className="h-9 w-32 rounded-xl border border-slate-200 px-3 text-right text-sm font-semibold tabular-nums outline-none focus:border-teal-600"
          />
        </div>
        <div className="space-y-1 text-sm tabular-nums">
          <div className="flex justify-between text-xs text-slate-500">
            <span>Subtotal</span>
            <span>{formatRupiah(subtotal)}</span>
          </div>
          {discount > 0 && (
            <div className="flex justify-between text-xs font-semibold text-rose-600">
              <span>Diskon</span>
              <span>-{formatRupiah(discount)}</span>
            </div>
          )}
          <div className="flex justify-between pt-1 text-base font-extrabold text-slate-900">
            <span>Total Bayar</span>
            <span className="text-teal-700">{formatRupiah(grandTotal)}</span>
          </div>
        </div>
        <button
          type="button"
          disabled={cart.length === 0}
          onClick={openCheckout}
          className="h-12 w-full rounded-2xl bg-teal-700 text-sm font-bold text-white shadow-md shadow-teal-900/15 transition-all hover:bg-teal-800 active:scale-[0.98] disabled:bg-slate-300 disabled:shadow-none"
        >
          Bayar Sekarang (CASH / QRIS)
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Page Title */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            Kasir (POS)
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Scan barcode pakai kamera HP/laptop atau pilih produk di bawah.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setScannerOpen(true)}
          className="inline-flex h-11 items-center gap-2 rounded-2xl bg-teal-700 px-4 text-sm font-bold text-white shadow-md shadow-teal-900/15 hover:bg-teal-800 active:scale-[0.98]"
        >
          <ScanBarcode className="h-5 w-5" />
          Scan Barcode Kamera
        </button>
      </div>

      {/* Main Responsive Split Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Catalog Side */}
        <div className="space-y-3 lg:col-span-8">
          {/* Search Bar + Quick Scan */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Cari nama sembako atau ketik/scan barcode..."
                className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-10 pr-4 text-sm shadow-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
              />
            </div>
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-teal-200 bg-teal-50 text-teal-700 hover:bg-teal-100 sm:hidden"
              aria-label="Scan barcode"
            >
              <ScanBarcode className="h-5 w-5" />
            </button>
          </div>

          {/* Category Pills */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  activeCategory === cat
                    ? "bg-teal-700 text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Product Grid */}
          {loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-28 animate-pulse rounded-2xl bg-white" />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-10 text-center">
              <p className="text-sm font-bold text-slate-700">Produk tidak ditemukan</p>
              <p className="mt-1 text-xs text-slate-500">
                Coba kata kunci lain atau tambahkan produk baru.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
              {filteredProducts.map((p) => {
                const inCart = cart.find((l) => l.product.id === p.id)?.qty ?? 0;
                const outOfStock = p.stock <= 0;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={outOfStock}
                    onClick={() => addToCart(p)}
                    className={`relative flex flex-col justify-between rounded-2xl border p-3.5 text-left transition-all active:scale-[0.98] ${
                      outOfStock
                        ? "cursor-not-allowed border-slate-200 bg-slate-50 opacity-60"
                        : inCart > 0
                          ? "border-teal-500 bg-teal-50/40 shadow-sm ring-1 ring-teal-500/20"
                          : "border-slate-200/80 bg-white shadow-sm hover:border-teal-300"
                    }`}
                  >
                    {inCart > 0 && (
                      <span className="absolute -right-1.5 -top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-teal-700 px-1.5 text-[11px] font-extrabold text-white shadow">
                        {inCart}
                      </span>
                    )}
                    <div>
                      <span className="inline-block rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                        {p.category}
                      </span>
                      <p className="mt-1.5 line-clamp-2 text-sm font-bold leading-snug text-slate-900">
                        {p.name}
                      </p>
                    </div>
                    <div className="mt-3 flex items-end justify-between gap-2">
                      <div>
                        <p className="text-sm font-extrabold text-teal-700 tabular-nums">
                          {formatRupiah(p.sellPrice)}
                        </p>
                        <p className="text-[10px] text-slate-400">per {p.unit}</p>
                      </div>
                      <span
                        className={`rounded-lg px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                          outOfStock
                            ? "bg-rose-100 text-rose-700"
                            : p.stock <= p.minStock
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        Stok {p.stock}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Desktop Sticky Cart Panel */}
        <aside className="hidden lg:col-span-4 lg:block">
          <div className="sticky top-6 h-[calc(100vh-3.5rem)] overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm">
            {cartContent}
          </div>
        </aside>
      </div>

      {/* Mobile Floating Cart Summary Bar */}
      {cart.length > 0 && !mobileCartOpen && (
        <div className="no-print fixed inset-x-4 bottom-[82px] z-20 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="flex h-14 w-full items-center justify-between rounded-2xl bg-slate-900 px-4 text-white shadow-xl shadow-slate-900/30 active:scale-[0.99]"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-600 text-xs font-extrabold">
                {totalItems}
              </span>
              <div className="text-left">
                <p className="text-[10px] font-medium text-slate-300">Total Belanja</p>
                <p className="text-sm font-extrabold tabular-nums">
                  {formatRupiah(grandTotal)}
                </p>
              </div>
            </div>
            <span className="rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold">
              Lihat &amp; Bayar →
            </span>
          </button>
        </div>
      )}

      {/* Mobile Cart Drawer */}
      {mobileCartOpen && (
        <div className="fixed inset-0 z-[65] flex flex-col justify-end bg-slate-950/60 backdrop-blur-sm lg:hidden">
          <div className="h-[82vh] overflow-hidden rounded-t-3xl bg-white shadow-2xl">
            {cartContent}
          </div>
        </div>
      )}

      {/* Checkout Payment Modal (CASH / QRIS) */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-[75] flex items-end justify-center bg-slate-950/65 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="flex max-h-[94vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Pilih Metode Pembayaran
                </h2>
                <p className="text-xs text-slate-500">
                  {totalItems} item &middot; Total {formatRupiah(grandTotal)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {/* Total Highlight */}
              <div className="rounded-2xl bg-slate-900 p-4 text-center text-white">
                <p className="text-xs font-medium text-slate-300">Total yang Harus Dibayar</p>
                <p className="mt-1 text-3xl font-extrabold tracking-tight tabular-nums">
                  {formatRupiah(grandTotal)}
                </p>
              </div>

              {/* CASH vs QRIS vs KASBON Selector */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPaymentMethod("CASH");
                    if (!cashInput) setCashInput(String(grandTotal));
                  }}
                  className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 p-3 transition-all ${
                    paymentMethod === "CASH"
                      ? "border-emerald-600 bg-emerald-50 text-emerald-800 shadow-sm"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Banknote className="h-6 w-6" />
                  <span className="text-xs font-extrabold">CASH</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("QRIS")}
                  className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 p-3 transition-all ${
                    paymentMethod === "QRIS"
                      ? "border-blue-600 bg-blue-50 text-blue-800 shadow-sm"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <QrCode className="h-6 w-6" />
                  <span className="text-xs font-extrabold">QRIS</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("KASBON")}
                  className={`flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 p-3 transition-all ${
                    paymentMethod === "KASBON"
                      ? "border-amber-500 bg-amber-50 text-amber-800 shadow-sm"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <BookOpen className="h-6 w-6" />
                  <span className="text-xs font-extrabold">KASBON</span>
                </button>
              </div>

              {paymentMethod === "CASH" ? (
                <div className="space-y-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-slate-700">
                      Uang Diterima (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={cashInput}
                      onChange={(e) => setCashInput(e.target.value)}
                      className="h-12 w-full rounded-2xl border border-slate-300 px-4 text-lg font-extrabold text-slate-900 tabular-nums outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {quickCashOptions.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setCashInput(String(amt))}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 tabular-nums hover:border-emerald-400 hover:bg-emerald-50"
                      >
                        {amt === grandTotal ? "Uang Pas" : formatRupiah(amt)}
                      </button>
                    ))}
                  </div>
                  <div
                    className={`flex items-center justify-between rounded-2xl px-4 py-3 text-sm font-bold tabular-nums ${
                      changeAmount >= 0
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    <span>{changeAmount >= 0 ? "Kembalian" : "Uang Kurang"}</span>
                    <span className="text-lg font-extrabold">
                      {formatRupiah(Math.abs(changeAmount))}
                    </span>
                  </div>
                </div>
              ) : paymentMethod === "KASBON" ? (
                <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-amber-900">
                      Nama Pembeli / Penghutang *
                    </label>
                    <input
                      type="text"
                      required
                      value={kasbonName}
                      onChange={(e) => setKasbonName(e.target.value)}
                      placeholder="Contoh: Bu Siti / Pak Budi"
                      className="h-10 w-full rounded-xl border border-amber-200 bg-white px-3 text-sm outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-amber-900">
                      No. HP / WhatsApp <span className="font-normal text-amber-700">(opsional)</span>
                    </label>
                    <input
                      type="tel"
                      value={kasbonPhone}
                      onChange={(e) => setKasbonPhone(e.target.value)}
                      placeholder="0812xxxxxxxx"
                      className="h-10 w-full rounded-xl border border-amber-200 bg-white px-3 text-sm outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-amber-900">
                      DP / Bayar Awal (Rp) <span className="font-normal text-amber-700">(opsional)</span>
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={grandTotal}
                      value={kasbonDp}
                      onChange={(e) => setKasbonDp(e.target.value)}
                      className="h-10 w-full rounded-xl border border-amber-200 bg-white px-3 text-sm font-bold tabular-nums outline-none focus:border-amber-500"
                    />
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs font-bold text-amber-900 tabular-nums">
                    <span>Sisa Hutang</span>
                    <span className="text-sm font-extrabold text-rose-600">
                      {formatRupiah(
                        Math.max(0, grandTotal - Math.max(0, Math.round(Number(kasbonDp) || 0)))
                      )}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="space-y-2 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-sm">
                    <QrCode className="h-8 w-8" />
                  </div>
                  <p className="text-sm font-extrabold text-blue-900">
                    Pembayaran Non-Tunai (QRIS)
                  </p>
                  <p className="text-xs leading-relaxed text-blue-800">
                    {store?.qrisNote ??
                      "Minta pembeli scan QRIS toko Anda dan pastikan notifikasi dana masuk sebelum menekan tombol konfirmasi di bawah."}
                  </p>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Catatan transaksi <span className="font-normal text-slate-400">(opsional)</span>
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: Atas nama Bu Siti / Ref QRIS"
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-teal-600"
                />
              </div>
            </div>

            <div className="border-t border-slate-100 bg-white px-5 py-4">
              <button
                type="button"
                disabled={
                  submitting ||
                  (paymentMethod === "CASH" && changeAmount < 0) ||
                  (paymentMethod === "KASBON" && !kasbonName.trim())
                }
                onClick={handleCheckoutSubmit}
                className={`flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold text-white shadow-md transition-all active:scale-[0.98] disabled:bg-slate-300 disabled:shadow-none ${
                  paymentMethod === "QRIS"
                    ? "bg-blue-600 hover:bg-blue-700"
                    : paymentMethod === "KASBON"
                      ? "bg-amber-500 hover:bg-amber-600"
                      : "bg-emerald-600 hover:bg-emerald-700"
                }`}
              >
                {submitting ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-5 w-5" />
                )}
                {submitting
                  ? "Menyimpan Transaksi..."
                  : paymentMethod === "QRIS"
                    ? "Konfirmasi Pembayaran QRIS"
                    : paymentMethod === "KASBON"
                      ? "Catat Transaksi KASBON"
                      : "Selesaikan Transaksi CASH"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Continuous Barcode Scanner Modal */}
      <BarcodeScannerModal
        open={scannerOpen}
        continuous
        title="Scan Barcode Kasir"
        subtitle="Scan satu atau banyak barang sekaligus, otomatis masuk ke keranjang."
        onClose={() => setScannerOpen(false)}
        onDetected={(code) => {
          void handleBarcodeLookup(code);
        }}
      />

      {/* Quick Add Unknown Product Modal */}
      <ProductFormModal
        open={Boolean(unknownBarcode)}
        prefillBarcode={unknownBarcode ?? ""}
        onClose={() => setUnknownBarcode(null)}
        onSaved={(product) => {
          setProducts((prev) => [...prev, product]);
          addToCart(product);
          showToast(`${product.name} ditambahkan & masuk keranjang!`);
        }}
      />

      {/* Receipt Modal */}
      <ReceiptModal
        open={Boolean(lastSale)}
        sale={lastSale}
        store={store}
        primaryActionLabel="Transaksi Baru"
        onClose={() => setLastSale(null)}
      />
    </div>
  );
}

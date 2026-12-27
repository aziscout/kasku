export const PRODUCT_CATEGORIES = [
  "Beras & Bahan Pokok",
  "Minyak & Margarin",
  "Gula & Pemanis",
  "Mi Instan",
  "Minuman",
  "Telur & Susu",
  "Bumbu Dapur",
  "Sabun & Kebersihan",
  "Rokok & Tembakau",
  "Snack & Roti",
  "Lainnya",
] as const;

export const PRODUCT_UNITS = [
  "pcs",
  "kg",
  "liter",
  "bks",
  "btl",
  "karton",
  "dus",
  "renceng",
  "sak",
  "kaleng",
  "ons",
  "tray",
] as const;

export const STOCK_IN_REASONS = [
  "Kulakan / Pembelian Supplier",
  "Stok Awal",
  "Retur dari Pembeli",
  "Bonus Supplier",
  "Lainnya",
] as const;

export const STOCK_OUT_REASONS = [
  { label: "Rusak / Bocor", isLossDefault: true },
  { label: "Kadaluarsa", isLossDefault: true },
  { label: "Hilang / Selisih", isLossDefault: true },
  { label: "Pemakaian Sendiri", isLossDefault: false },
  { label: "Retur ke Supplier", isLossDefault: false },
  { label: "Lainnya", isLossDefault: false },
] as const;

export const EXPENSE_CATEGORIES = [
  "Barang Masuk / Kulakan",
  "Pemakaian Pribadi",
  "Operasional",
  "Listrik & Air",
  "Sewa Tempat",
  "Transport / Bensin",
  "Kantong Plastik & Kemasan",
  "Gaji Karyawan",
  "Kerugian Stok",
  "Pulsa & Internet",
  "Perawatan Toko",
  "Lainnya",
] as const;

export interface PurchaseMeta {
  barcode?: string | null;
  qty?: number | null;
}

export function encodePurchaseMeta(meta: PurchaseMeta): string | null {
  const cleanBarcode = meta.barcode?.trim() || null;
  const cleanQty = meta.qty && meta.qty > 0 ? Math.floor(meta.qty) : null;
  if (!cleanBarcode && !cleanQty) return null;
  return `meta:${JSON.stringify({ barcode: cleanBarcode, qty: cleanQty })}`;
}

export function parsePurchaseMeta(referenceId: string | null | undefined): PurchaseMeta {
  if (!referenceId || !referenceId.startsWith("meta:")) return {};
  try {
    const parsed = JSON.parse(referenceId.slice(5)) as PurchaseMeta;
    return {
      barcode: parsed.barcode?.trim() || null,
      qty: typeof parsed.qty === "number" && parsed.qty > 0 ? parsed.qty : null,
    };
  } catch {
    return {};
  }
}

export interface KasbonPayment {
  amount: number;
  method: "CASH" | "QRIS";
  paidAt: string;
}

export interface KasbonMeta {
  customerName: string;
  phone?: string | null;
  paidAmount: number;
  payments: KasbonPayment[];
  note?: string | null;
}

export function encodeKasbonMeta(meta: KasbonMeta): string {
  return `kasbon:${JSON.stringify({
    customerName: meta.customerName.trim(),
    phone: meta.phone?.trim() || null,
    paidAmount: Math.max(0, Math.round(meta.paidAmount || 0)),
    payments: meta.payments ?? [],
    note: meta.note?.trim() || null,
  })}`;
}

export function parseKasbonMeta(note: string | null | undefined): KasbonMeta | null {
  if (!note || !note.startsWith("kasbon:")) return null;
  try {
    const parsed = JSON.parse(note.slice(7)) as Partial<KasbonMeta>;
    if (!parsed.customerName) return null;
    return {
      customerName: String(parsed.customerName),
      phone: parsed.phone ? String(parsed.phone) : null,
      paidAmount: Math.max(0, Number(parsed.paidAmount) || 0),
      payments: Array.isArray(parsed.payments) ? parsed.payments : [],
      note: parsed.note ? String(parsed.note) : null,
    };
  } catch {
    return null;
  }
}

export function formatRupiah(amount: number, withPrefix = true): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const abs = Math.abs(safe);
  const formatted = new Intl.NumberFormat("id-ID").format(abs);
  const sign = safe < 0 ? "-" : "";
  return withPrefix ? `${sign}Rp ${formatted}` : `${sign}${formatted}`;
}

export function formatCompactRupiah(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1_000_000_000) return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1)}M`;
  if (abs >= 1_000_000) return `${sign}Rp ${(abs / 1_000_000).toFixed(1)}jt`;
  if (abs >= 1_000) return `${sign}Rp ${Math.round(abs / 1_000)}rb`;
  return formatRupiah(amount);
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatDateShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
  }).format(d);
}

export function formatDateFull(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

/**
 * Menghitung kunci tanggal hari kerja KASKU yang reset setiap jam 08:00 WITA (00:00 UTC).
 * Artinya:
 *   08:00 WITA hari ini s/d 07:59:59 WITA besok = 1 hari kerja yang sama.
 */
export function toLocalDateKey(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return "Terjadi kesalahan pada server.";
}

export function csvCell(value: string | number | null | undefined): string {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (safe.includes(",") || safe.includes('"') || safe.includes("\n")) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildReceiptText(
  sale: {
    invoiceNo: string;
    createdAt: string;
    paymentMethod: string;
    subtotal: number;
    discount: number;
    total: number;
    cashReceived: number;
    changeAmount: number;
    items: Array<{ productName: string; qty: number; unitPrice: number; subtotal: number }>;
  },
  store: { storeName: string; address: string; phone: string; receiptFooter: string }
): string {
  const lines = [
    `*${store.storeName}*`,
    store.address || null,
    store.phone ? `Telp/WA: ${store.phone}` : null,
    "----------------------------",
    `No: ${sale.invoiceNo}`,
    `Waktu: ${formatDateTime(sale.createdAt)}`,
    `Bayar: ${sale.paymentMethod}`,
    "----------------------------",
    ...sale.items.map(
      (it) =>
        `${it.productName}\n  ${it.qty} x ${formatRupiah(it.unitPrice)} = ${formatRupiah(it.subtotal)}`
    ),
    "----------------------------",
    `Subtotal: ${formatRupiah(sale.subtotal)}`,
    sale.discount > 0 ? `Diskon: -${formatRupiah(sale.discount)}` : null,
    `*TOTAL: ${formatRupiah(sale.total)}*`,
    sale.paymentMethod === "CASH" ? `Tunai: ${formatRupiah(sale.cashReceived)}` : null,
    sale.paymentMethod === "CASH" ? `Kembali: ${formatRupiah(sale.changeAmount)}` : null,
    "----------------------------",
    store.receiptFooter || "Terima kasih sudah berbelanja!",
  ].filter(Boolean);
  return lines.join("\n");
}

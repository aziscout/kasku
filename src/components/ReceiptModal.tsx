"use client";

import React from "react";
import { CheckCircle2, Printer, Share2, X } from "lucide-react";
import type { Sale, StoreSettings } from "@/lib/types";
import { buildReceiptText, formatDateTime, formatRupiah } from "@/lib/format";

interface ReceiptModalProps {
  open: boolean;
  sale: Sale | null;
  store: StoreSettings | null;
  onClose: () => void;
  primaryActionLabel?: string;
}

export function ReceiptModal({
  open,
  sale,
  store,
  onClose,
  primaryActionLabel = "Tutup",
}: ReceiptModalProps) {
  if (!open || !sale) return null;

  const storeInfo = store ?? {
    storeName: "Toko Sembako KASKU",
    address: "",
    phone: "",
    receiptFooter: "Terima kasih sudah berbelanja di toko kami!",
  };

  const handleShareWa = () => {
    const text = buildReceiptText(sale, storeInfo);
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  };

  return (
    <div className="fixed inset-0 z-[85] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="flex max-h-[92vh] w-full max-w-sm flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        {/* Top bar */}
        <div className="no-print flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div className="flex items-center gap-2 text-emerald-700">
            <CheckCircle2 className="h-5 w-5" />
            <span className="text-sm font-bold">
              {sale.status === "CANCELLED" ? "Struk (Dibatalkan)" : "Transaksi Berhasil"}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup struk"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Printable Receipt Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div
            id="kasku-receipt-print"
            className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-4 font-mono text-xs text-slate-800"
          >
            <div className="text-center">
              <p className="text-sm font-extrabold uppercase tracking-wide text-slate-900">
                {storeInfo.storeName}
              </p>
              {storeInfo.address && <p className="mt-0.5 text-[11px]">{storeInfo.address}</p>}
              {storeInfo.phone && <p className="text-[11px]">WA/Telp: {storeInfo.phone}</p>}
            </div>

            <div className="my-3 border-t border-dashed border-slate-300" />

            <div className="space-y-1 text-[11px]">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">No. Struk</span>
                <span className="font-bold">{sale.invoiceNo}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Waktu</span>
                <span>{formatDateTime(sale.createdAt)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Metode</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    sale.paymentMethod === "QRIS"
                      ? "bg-blue-100 text-blue-800"
                      : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  {sale.paymentMethod}
                </span>
              </div>
            </div>

            <div className="my-3 border-t border-dashed border-slate-300" />

            <div className="space-y-2">
              {sale.items.map((item) => (
                <div key={item.id}>
                  <p className="font-semibold text-slate-900">{item.productName}</p>
                  <div className="flex justify-between text-[11px] text-slate-600 tabular-nums">
                    <span>
                      {item.qty} {item.unit} x {formatRupiah(item.unitPrice)}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatRupiah(item.subtotal)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="my-3 border-t border-dashed border-slate-300" />

            <div className="space-y-1 text-[11px] tabular-nums">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatRupiah(sale.subtotal)}</span>
              </div>
              {sale.discount > 0 && (
                <div className="flex justify-between text-rose-700">
                  <span>Diskon</span>
                  <span>-{formatRupiah(sale.discount)}</span>
                </div>
              )}
              <div className="flex justify-between pt-1 text-sm font-extrabold text-slate-900">
                <span>TOTAL</span>
                <span>{formatRupiah(sale.total)}</span>
              </div>
              {sale.paymentMethod === "CASH" && (
                <>
                  <div className="flex justify-between">
                    <span>Tunai</span>
                    <span>{formatRupiah(sale.cashReceived)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-emerald-700">
                    <span>Kembalian</span>
                    <span>{formatRupiah(sale.changeAmount)}</span>
                  </div>
                </>
              )}
            </div>

            {sale.status === "CANCELLED" && (
              <p className="mt-3 rounded bg-rose-100 py-1 text-center text-[11px] font-bold text-rose-800">
                TRANSAKSI DIBATALKAN
              </p>
            )}

            <div className="my-3 border-t border-dashed border-slate-300" />
            <p className="text-center text-[11px] text-slate-600">
              {storeInfo.receiptFooter || "Terima kasih sudah berbelanja!"}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="no-print space-y-2 border-t border-slate-100 bg-white px-5 py-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              <Printer className="h-4 w-4" />
              Cetak Struk
            </button>
            <button
              type="button"
              onClick={handleShareWa}
              className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <Share2 className="h-4 w-4" />
              Kirim WA
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-11 w-full rounded-xl bg-teal-700 text-sm font-bold text-white hover:bg-teal-800"
          >
            {primaryActionLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

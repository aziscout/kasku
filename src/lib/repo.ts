import crypto from "crypto";
import { and, desc, eq, gte, ilike, inArray, lte, or } from "drizzle-orm";
import { getDb, getDbMode } from "@/db";
import {
  expenses,
  products,
  saleItems,
  sales,
  stockMovements,
  storeSettings,
} from "@/db/schema";
import { mutateLocalStore, readLocalStore, resetLocalStore } from "./local-store";
import { encodeKasbonMeta, parseKasbonMeta, toLocalDateKey } from "./format";
import type {
  DashboardSummary,
  DbMode,
  Expense,
  PaymentMethod,
  Product,
  ProfitLossReport,
  ReportPeriod,
  Sale,
  SaleItem,
  StockMovement,
  StockMovementType,
  StoreSettings,
} from "./types";

function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
}

function generateInvoiceNo(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `KSK-${y}${m}${d}-${rand}`;
}

export class AppError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function ensureMode(): "postgres" | "local" {
  const mode: DbMode = getDbMode();
  if (mode === "unconfigured") {
    throw new AppError(
      "Database PostgreSQL belum terhubung. Tambahkan DATABASE_URL (Neon atau Supabase) di Environment Variables Vercel lalu redeploy.",
      503
    );
  }
  return mode;
}

function serializeProduct(row: typeof products.$inferSelect): Product {
  return {
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function serializeMovement(row: typeof stockMovements.$inferSelect): StockMovement {
  return {
    ...row,
    type: row.type as StockMovementType,
    createdAt: row.createdAt.toISOString(),
  };
}

function serializeExpense(row: typeof expenses.$inferSelect): Expense {
  return {
    ...row,
    expenseDate: row.expenseDate.toISOString(),
    createdAt: row.createdAt.toISOString(),
  };
}

function serializeSettings(row: typeof storeSettings.$inferSelect): StoreSettings {
  return {
    ...row,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function getPeriodRange(
  period: ReportPeriod,
  customStart?: string | null,
  customEnd?: string | null
): { start: Date | null; end: Date | null } {
  if (customStart || customEnd) {
    const start = customStart ? new Date(`${customStart}T00:00:00.000Z`) : null;
    const end = customEnd ? new Date(`${customEnd}T23:59:59.999Z`) : null;
    return {
      start: start && !Number.isNaN(start.getTime()) ? start : null,
      end: end && !Number.isNaN(end.getTime()) ? end : null,
    };
  }

  // Reset harian tepat jam 08:00 WITA (= 00:00:00 UTC)
  const now = new Date();
  const startOfToday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0)
  );
  const endOfToday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999)
  );

  switch (period) {
    case "today":
      return { start: startOfToday, end: endOfToday };
    case "7d": {
      const start = new Date(startOfToday);
      start.setUTCDate(start.getUTCDate() - 6);
      return { start, end: endOfToday };
    }
    case "month": {
      const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));
      return { start, end: endOfToday };
    }
    case "last_month": {
      const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1, 0, 0, 0, 0));
      const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0, 23, 59, 59, 999));
      return { start, end };
    }
    case "all":
    default:
      return { start: null, end: null };
  }
}

function dayLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
  }).format(dt);
}

// ============================================================
// PRODUCTS
// ============================================================

export async function listProducts(opts?: {
  search?: string;
  category?: string;
  includeInactive?: boolean;
  lowStockOnly?: boolean;
}): Promise<Product[]> {
  const mode = ensureMode();
  const search = opts?.search?.trim() ?? "";
  const category = opts?.category?.trim() ?? "";

  if (mode === "local") {
    const data = await readLocalStore();
    return data.products
      .filter((p) => {
        if (!opts?.includeInactive && !p.isActive) return false;
        if (category && category !== "Semua" && p.category !== category) return false;
        if (opts?.lowStockOnly && p.stock > p.minStock) return false;
        if (search) {
          const q = search.toLowerCase();
          return (
            p.name.toLowerCase().includes(q) ||
            (p.barcode ?? "").toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name, "id"));
  }

  const db = getDb();
  const conditions = [];
  if (!opts?.includeInactive) conditions.push(eq(products.isActive, true));
  if (category && category !== "Semua") conditions.push(eq(products.category, category));
  if (search) {
    conditions.push(
      or(
        ilike(products.name, `%${search}%`),
        ilike(products.barcode, `%${search}%`),
        ilike(products.category, `%${search}%`)
      )
    );
  }

  const rows = await db
    .select()
    .from(products)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(products.name);

  let result = rows.map(serializeProduct);
  if (opts?.lowStockOnly) {
    result = result.filter((p) => p.stock <= p.minStock);
  }
  return result;
}

export async function getProductByBarcode(barcode: string): Promise<Product | null> {
  const mode = ensureMode();
  const clean = barcode.trim();
  if (!clean) return null;

  if (mode === "local") {
    const data = await readLocalStore();
    return data.products.find((p) => p.barcode === clean && p.isActive) ?? null;
  }

  const db = getDb();
  const rows = await db
    .select()
    .from(products)
    .where(and(eq(products.barcode, clean), eq(products.isActive, true)))
    .limit(1);
  return rows[0] ? serializeProduct(rows[0]) : null;
}

export async function createProduct(input: {
  barcode: string | null;
  name: string;
  category: string;
  unit: string;
  costPrice: number;
  sellPrice: number;
  stock: number;
  minStock: number;
}): Promise<Product> {
  const mode = ensureMode();
  const now = new Date();
  const id = newId("prd");

  if (mode === "local") {
    return mutateLocalStore((data) => {
      if (input.barcode) {
        const existing = data.products.find((p) => p.barcode === input.barcode);
        if (existing) {
          const prevStock = existing.isActive ? existing.stock : 0;
          const nextStock = prevStock + input.stock;
          existing.name = input.name;
          existing.category = input.category;
          existing.unit = input.unit;
          existing.costPrice = input.costPrice;
          existing.sellPrice = input.sellPrice;
          existing.stock = nextStock;
          existing.minStock = input.minStock;
          existing.isActive = true;
          existing.updatedAt = now.toISOString();
          if (input.stock > 0) {
            data.stockMovements.unshift({
              id: newId("mov"),
              productId: existing.id,
              productName: existing.name,
              type: "IN",
              qty: input.stock,
              previousStock: prevStock,
              newStock: nextStock,
              unitCost: input.costPrice,
              totalValue: input.costPrice * input.stock,
              reason: "Barang Masuk / Restok",
              recordAsLoss: false,
              referenceId: null,
              createdAt: now.toISOString(),
            });
          }
          return { ...existing };
        }
      }
      const product: Product = {
        id,
        barcode: input.barcode,
        name: input.name,
        category: input.category,
        unit: input.unit,
        costPrice: input.costPrice,
        sellPrice: input.sellPrice,
        stock: input.stock,
        minStock: input.minStock,
        isActive: true,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };
      data.products.push(product);
      if (input.stock > 0) {
        data.stockMovements.unshift({
          id: newId("mov"),
          productId: product.id,
          productName: product.name,
          type: "IN",
          qty: input.stock,
          previousStock: 0,
          newStock: input.stock,
          unitCost: input.costPrice,
          totalValue: input.costPrice * input.stock,
          reason: "Stok Awal",
          recordAsLoss: false,
          referenceId: null,
          createdAt: now.toISOString(),
        });
      }
      return product;
    });
  }

  const db = getDb();
  if (input.barcode) {
    const existingRows = await db
      .select()
      .from(products)
      .where(eq(products.barcode, input.barcode))
      .limit(1);
    const existing = existingRows[0];
    if (existing) {
      const updated = await db.transaction(async (tx) => {
        const prevStock = existing.isActive ? existing.stock : 0;
        const nextStock = prevStock + input.stock;
        const [row] = await tx
          .update(products)
          .set({
            name: input.name,
            category: input.category,
            unit: input.unit,
            costPrice: input.costPrice,
            sellPrice: input.sellPrice,
            stock: nextStock,
            minStock: input.minStock,
            isActive: true,
            updatedAt: now,
          })
          .where(eq(products.id, existing.id))
          .returning();

        if (input.stock > 0) {
          await tx.insert(stockMovements).values({
            id: newId("mov"),
            productId: row.id,
            productName: row.name,
            type: "IN",
            qty: input.stock,
            previousStock: prevStock,
            newStock: nextStock,
            unitCost: input.costPrice,
            totalValue: input.costPrice * input.stock,
            reason: "Barang Masuk / Restok",
            recordAsLoss: false,
            referenceId: null,
            createdAt: now,
          });
        }
        return row;
      });
      return serializeProduct(updated);
    }
  }

  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(products)
      .values({
        id,
        barcode: input.barcode,
        name: input.name,
        category: input.category,
        unit: input.unit,
        costPrice: input.costPrice,
        sellPrice: input.sellPrice,
        stock: input.stock,
        minStock: input.minStock,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    if (input.stock > 0) {
      await tx.insert(stockMovements).values({
        id: newId("mov"),
        productId: row.id,
        productName: row.name,
        type: "IN",
        qty: input.stock,
        previousStock: 0,
        newStock: input.stock,
        unitCost: input.costPrice,
        totalValue: input.costPrice * input.stock,
        reason: "Stok Awal",
        recordAsLoss: false,
        referenceId: null,
        createdAt: now,
      });
    }
    return row;
  });

  return serializeProduct(created);
}

export async function updateProduct(
  id: string,
  input: Partial<{
    barcode: string | null;
    name: string;
    category: string;
    unit: string;
    costPrice: number;
    sellPrice: number;
    stock: number;
    minStock: number;
    isActive: boolean;
  }>
): Promise<Product> {
  const mode = ensureMode();
  const now = new Date();

  if (mode === "local") {
    return mutateLocalStore((data) => {
      const idx = data.products.findIndex((p) => p.id === id);
      if (idx === -1) throw new AppError("Produk tidak ditemukan.", 404);
      const current = data.products[idx];
      if (
        input.barcode &&
        data.products.some((p) => p.id !== id && p.barcode === input.barcode)
      ) {
        throw new AppError(`Barcode "${input.barcode}" sudah digunakan produk lain.`, 409);
      }
      const next: Product = {
        ...current,
        ...input,
        barcode: input.barcode !== undefined ? input.barcode : current.barcode,
        updatedAt: now.toISOString(),
      };
      data.products[idx] = next;
      return next;
    });
  }

  const db = getDb();
  const existingRows = await db
    .select()
    .from(products)
    .where(eq(products.id, id))
    .limit(1);
  if (!existingRows[0]) throw new AppError("Produk tidak ditemukan.", 404);

  if (input.barcode) {
    const dup = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.barcode, input.barcode))
      .limit(1);
    if (dup[0] && dup[0].id !== id) {
      throw new AppError(`Barcode "${input.barcode}" sudah digunakan produk lain.`, 409);
    }
  }

  const [updated] = await db
    .update(products)
    .set({
      ...input,
      updatedAt: now,
    })
    .where(eq(products.id, id))
    .returning();

  return serializeProduct(updated);
}

export async function deleteProduct(id: string): Promise<void> {
  // Soft delete to preserve sales & stock history integrity
  await updateProduct(id, { isActive: false });
}

// ============================================================
// SALES / POS
// ============================================================

export async function listSales(opts?: {
  period?: ReportPeriod;
  paymentMethod?: PaymentMethod | "ALL";
  limit?: number;
  startDate?: string | null;
  endDate?: string | null;
}): Promise<Sale[]> {
  const mode = ensureMode();
  const { start, end } = getPeriodRange(opts?.period ?? "all", opts?.startDate, opts?.endDate);
  const limit = opts?.limit ?? 200;

  if (mode === "local") {
    const data = await readLocalStore();
    return data.sales
      .filter((s) => {
        const dt = new Date(s.createdAt);
        if (start && dt < start) return false;
        if (end && dt > end) return false;
        if (opts?.paymentMethod && opts.paymentMethod !== "ALL" && s.paymentMethod !== opts.paymentMethod)
          return false;
        return true;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);
  }

  const db = getDb();
  const conditions = [];
  if (start) conditions.push(gte(sales.createdAt, start));
  if (end) conditions.push(lte(sales.createdAt, end));
  if (opts?.paymentMethod && opts.paymentMethod !== "ALL") {
    conditions.push(eq(sales.paymentMethod, opts.paymentMethod));
  }

  const saleRows = await db
    .select()
    .from(sales)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(sales.createdAt))
    .limit(limit);

  if (saleRows.length === 0) return [];

  const saleIds = saleRows.map((s) => s.id);
  const itemRows = await db
    .select()
    .from(saleItems)
    .where(inArray(saleItems.saleId, saleIds));

  const itemsBySale = new Map<string, SaleItem[]>();
  for (const row of itemRows) {
    const arr = itemsBySale.get(row.saleId) ?? [];
    arr.push(row);
    itemsBySale.set(row.saleId, arr);
  }

  return saleRows.map((s) => ({
    ...s,
    paymentMethod: s.paymentMethod as PaymentMethod,
    status: s.status as "COMPLETED" | "CANCELLED",
    createdAt: s.createdAt.toISOString(),
    items: itemsBySale.get(s.id) ?? [],
  }));
}

export async function createSale(input: {
  paymentMethod: PaymentMethod;
  discount: number;
  cashReceived?: number;
  note?: string | null;
  items: Array<{ productId: string; qty: number }>;
}): Promise<Sale> {
  const mode = ensureMode();
  const now = new Date();
  const merged = new Map<string, number>();
  for (const item of input.items) {
    merged.set(item.productId, (merged.get(item.productId) ?? 0) + item.qty);
  }

  const saleId = newId("sale");
  const invoiceNo = generateInvoiceNo();

  if (mode === "local") {
    return mutateLocalStore((data) => {
      const builtItems: SaleItem[] = [];
      let subtotal = 0;
      let totalCost = 0;

      for (const [productId, qty] of merged.entries()) {
        const p = data.products.find((pr) => pr.id === productId && pr.isActive);
        if (!p) throw new AppError("Salah satu produk di keranjang tidak ditemukan.", 404);
        if (p.stock < qty) {
          throw new AppError(
            `Stok "${p.name}" tidak mencukupi (tersisa ${p.stock} ${p.unit}).`,
            409
          );
        }
        const lineSubtotal = p.sellPrice * qty;
        const lineCost = p.costPrice * qty;
        subtotal += lineSubtotal;
        totalCost += lineCost;
        builtItems.push({
          id: newId("sit"),
          saleId,
          productId: p.id,
          productName: p.name,
          barcode: p.barcode,
          unit: p.unit,
          qty,
          unitCost: p.costPrice,
          unitPrice: p.sellPrice,
          subtotal: lineSubtotal,
          profit: lineSubtotal - lineCost,
        });
      }

      if (input.discount > subtotal) {
        throw new AppError("Diskon tidak boleh melebihi subtotal belanja.");
      }

      const total = subtotal - input.discount;
      const grossProfit = total - totalCost;
      const cashReceived =
        input.paymentMethod === "CASH"
          ? (input.cashReceived ?? 0)
          : input.paymentMethod === "KASBON"
            ? Math.min(total, Math.max(0, input.cashReceived ?? 0))
            : total;
      if (input.paymentMethod === "CASH" && cashReceived < total) {
        throw new AppError("Uang tunai yang diterima kurang dari total belanja.");
      }
      const changeAmount = input.paymentMethod === "CASH" ? cashReceived - total : 0;

      for (const it of builtItems) {
        const p = data.products.find((pr) => pr.id === it.productId)!;
        const prev = p.stock;
        p.stock = prev - it.qty;
        p.updatedAt = now.toISOString();
        data.stockMovements.unshift({
          id: newId("mov"),
          productId: p.id,
          productName: p.name,
          type: "SALE",
          qty: it.qty,
          previousStock: prev,
          newStock: p.stock,
          unitCost: p.costPrice,
          totalValue: it.subtotal,
          reason: `Penjualan ${invoiceNo} (${input.paymentMethod})`,
          recordAsLoss: false,
          referenceId: saleId,
          createdAt: now.toISOString(),
        });
      }

      const sale: Sale = {
        id: saleId,
        invoiceNo,
        paymentMethod: input.paymentMethod,
        status: "COMPLETED",
        subtotal,
        discount: input.discount,
        total,
        cashReceived,
        changeAmount,
        totalCost,
        grossProfit,
        note: input.note ?? null,
        createdAt: now.toISOString(),
        items: builtItems,
      };
      data.sales.unshift(sale);
      return sale;
    });
  }

  const db = getDb();
  return db.transaction(async (tx) => {
    const productIds = Array.from(merged.keys());
    const dbProducts = await tx
      .select()
      .from(products)
      .where(and(inArray(products.id, productIds), eq(products.isActive, true)));

    const productMap = new Map(dbProducts.map((p) => [p.id, p]));
    const builtItems: SaleItem[] = [];
    let subtotal = 0;
    let totalCost = 0;

    for (const [productId, qty] of merged.entries()) {
      const p = productMap.get(productId);
      if (!p) throw new AppError("Salah satu produk di keranjang tidak ditemukan.", 404);
      if (p.stock < qty) {
        throw new AppError(
          `Stok "${p.name}" tidak mencukupi (tersisa ${p.stock} ${p.unit}).`,
          409
        );
      }
      const lineSubtotal = p.sellPrice * qty;
      const lineCost = p.costPrice * qty;
      subtotal += lineSubtotal;
      totalCost += lineCost;
      builtItems.push({
        id: newId("sit"),
        saleId,
        productId: p.id,
        productName: p.name,
        barcode: p.barcode,
        unit: p.unit,
        qty,
        unitCost: p.costPrice,
        unitPrice: p.sellPrice,
        subtotal: lineSubtotal,
        profit: lineSubtotal - lineCost,
      });
    }

    if (input.discount > subtotal) {
      throw new AppError("Diskon tidak boleh melebihi subtotal belanja.");
    }

    const total = subtotal - input.discount;
    const grossProfit = total - totalCost;
    const cashReceived =
      input.paymentMethod === "CASH" ? (input.cashReceived ?? 0) : total;
    if (input.paymentMethod === "CASH" && cashReceived < total) {
      throw new AppError("Uang tunai yang diterima kurang dari total belanja.");
    }
    const changeAmount = input.paymentMethod === "CASH" ? cashReceived - total : 0;

    const [createdSale] = await tx
      .insert(sales)
      .values({
        id: saleId,
        invoiceNo,
        paymentMethod: input.paymentMethod,
        status: "COMPLETED",
        subtotal,
        discount: input.discount,
        total,
        cashReceived,
        changeAmount,
        totalCost,
        grossProfit,
        note: input.note ?? null,
        createdAt: now,
      })
      .returning();

    await tx.insert(saleItems).values(builtItems);

    for (const it of builtItems) {
      const p = productMap.get(it.productId!)!;
      const nextStock = p.stock - it.qty;
      await tx
        .update(products)
        .set({ stock: nextStock, updatedAt: now })
        .where(eq(products.id, p.id));

      await tx.insert(stockMovements).values({
        id: newId("mov"),
        productId: p.id,
        productName: p.name,
        type: "SALE",
        qty: it.qty,
        previousStock: p.stock,
        newStock: nextStock,
        unitCost: p.costPrice,
        totalValue: it.subtotal,
        reason: `Penjualan ${invoiceNo} (${input.paymentMethod})`,
        recordAsLoss: false,
        referenceId: saleId,
        createdAt: now,
      });
    }

    return {
      ...createdSale,
      paymentMethod: createdSale.paymentMethod as PaymentMethod,
      status: createdSale.status as "COMPLETED" | "CANCELLED",
      createdAt: createdSale.createdAt.toISOString(),
      items: builtItems,
    };
  });
}

export async function cancelSale(id: string): Promise<Sale> {
  const mode = ensureMode();
  const now = new Date();

  if (mode === "local") {
    return mutateLocalStore((data) => {
      const sale = data.sales.find((s) => s.id === id);
      if (!sale) throw new AppError("Transaksi tidak ditemukan.", 404);
      if (sale.status === "CANCELLED") {
        throw new AppError("Transaksi ini sudah dibatalkan sebelumnya.", 409);
      }
      sale.status = "CANCELLED";
      for (const it of sale.items) {
        if (!it.productId) continue;
        const p = data.products.find((pr) => pr.id === it.productId);
        if (!p) continue;
        const prev = p.stock;
        p.stock = prev + it.qty;
        p.updatedAt = now.toISOString();
        data.stockMovements.unshift({
          id: newId("mov"),
          productId: p.id,
          productName: p.name,
          type: "ADJUSTMENT",
          qty: it.qty,
          previousStock: prev,
          newStock: p.stock,
          unitCost: p.costPrice,
          totalValue: it.subtotal,
          reason: `Batal transaksi ${sale.invoiceNo} (stok kembali)`,
          recordAsLoss: false,
          referenceId: sale.id,
          createdAt: now.toISOString(),
        });
      }
      return sale;
    });
  }

  const db = getDb();
  return db.transaction(async (tx) => {
    const [sale] = await tx.select().from(sales).where(eq(sales.id, id)).limit(1);
    if (!sale) throw new AppError("Transaksi tidak ditemukan.", 404);
    if (sale.status === "CANCELLED") {
      throw new AppError("Transaksi ini sudah dibatalkan sebelumnya.", 409);
    }
    const items = await tx.select().from(saleItems).where(eq(saleItems.saleId, id));

    const [updated] = await tx
      .update(sales)
      .set({ status: "CANCELLED" })
      .where(eq(sales.id, id))
      .returning();

    for (const it of items) {
      if (!it.productId) continue;
      const [p] = await tx
        .select()
        .from(products)
        .where(eq(products.id, it.productId))
        .limit(1);
      if (!p) continue;
      const nextStock = p.stock + it.qty;
      await tx
        .update(products)
        .set({ stock: nextStock, updatedAt: now })
        .where(eq(products.id, p.id));
      await tx.insert(stockMovements).values({
        id: newId("mov"),
        productId: p.id,
        productName: p.name,
        type: "ADJUSTMENT",
        qty: it.qty,
        previousStock: p.stock,
        newStock: nextStock,
        unitCost: p.costPrice,
        totalValue: it.subtotal,
        reason: `Batal transaksi ${sale.invoiceNo} (stok kembali)`,
        recordAsLoss: false,
        referenceId: sale.id,
        createdAt: now,
      });
    }

    return {
      ...updated,
      paymentMethod: updated.paymentMethod as PaymentMethod,
      status: updated.status as "COMPLETED" | "CANCELLED",
      createdAt: updated.createdAt.toISOString(),
      items,
    };
  });
}

export async function paySaleDebt(
  id: string,
  input: { amount: number; method: "CASH" | "QRIS" }
): Promise<Sale> {
  const mode = ensureMode();
  const now = new Date();

  const applyPayment = (sale: { total: number; cashReceived: number; note: string | null }) => {
    const meta = parseKasbonMeta(sale.note) ?? {
      customerName: "Pelanggan",
      phone: null,
      paidAmount: sale.cashReceived,
      payments: [],
      note: null,
    };
    const remaining = Math.max(0, sale.total - meta.paidAmount);
    if (remaining <= 0) {
      throw new AppError("Kasbon ini sudah lunas.", 409);
    }
    const payAmt = Math.min(remaining, Math.max(1, Math.round(input.amount)));
    const nextPaid = meta.paidAmount + payAmt;
    const nextMeta = {
      ...meta,
      paidAmount: nextPaid,
      payments: [
        ...meta.payments,
        { amount: payAmt, method: input.method, paidAt: now.toISOString() },
      ],
    };
    return {
      nextPaid,
      nextNote: encodeKasbonMeta(nextMeta),
    };
  };

  if (mode === "local") {
    return mutateLocalStore((data) => {
      const sale = data.sales.find((s) => s.id === id);
      if (!sale) throw new AppError("Data kasbon tidak ditemukan.", 404);
      if (sale.paymentMethod !== "KASBON") {
        throw new AppError("Transaksi ini bukan kasbon.", 400);
      }
      const { nextPaid, nextNote } = applyPayment(sale);
      sale.cashReceived = nextPaid;
      sale.note = nextNote;
      return { ...sale };
    });
  }

  const db = getDb();
  const [sale] = await db.select().from(sales).where(eq(sales.id, id)).limit(1);
  if (!sale) throw new AppError("Data kasbon tidak ditemukan.", 404);
  if (sale.paymentMethod !== "KASBON") {
    throw new AppError("Transaksi ini bukan kasbon.", 400);
  }
  const { nextPaid, nextNote } = applyPayment(sale);
  const [updated] = await db
    .update(sales)
    .set({ cashReceived: nextPaid, note: nextNote })
    .where(eq(sales.id, id))
    .returning();
  const items = await db.select().from(saleItems).where(eq(saleItems.saleId, id));

  return {
    ...updated,
    paymentMethod: updated.paymentMethod as PaymentMethod,
    status: updated.status as "COMPLETED" | "CANCELLED",
    createdAt: updated.createdAt.toISOString(),
    items,
  };
}

// ============================================================
// STOCK MOVEMENTS (BARANG MASUK & KELUAR)
// ============================================================

export async function listStockMovements(opts?: {
  type?: StockMovementType | "ALL";
  limit?: number;
}): Promise<StockMovement[]> {
  const mode = ensureMode();
  const limit = opts?.limit ?? 150;

  if (mode === "local") {
    const data = await readLocalStore();
    return data.stockMovements
      .filter((m) => (!opts?.type || opts.type === "ALL" ? true : m.type === opts.type))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);
  }

  const db = getDb();
  const rows = await db
    .select()
    .from(stockMovements)
    .where(opts?.type && opts.type !== "ALL" ? eq(stockMovements.type, opts.type) : undefined)
    .orderBy(desc(stockMovements.createdAt))
    .limit(limit);

  return rows.map(serializeMovement);
}

export async function createStockMovement(input: {
  productId: string;
  type: "IN" | "OUT" | "ADJUSTMENT";
  qty: number;
  unitCost?: number;
  updateProductCostPrice?: boolean;
  reason: string;
  recordAsLoss?: boolean;
  newStockValue?: number;
}): Promise<{ movement: StockMovement; product: Product }> {
  const mode = ensureMode();
  const now = new Date();
  const movId = newId("mov");

  if (mode === "local") {
    return mutateLocalStore((data) => {
      const p = data.products.find((pr) => pr.id === input.productId);
      if (!p) throw new AppError("Produk tidak ditemukan.", 404);

      const prev = p.stock;
      let next = prev;
      let effectiveQty = input.qty;
      const effectiveCost = input.unitCost ?? p.costPrice;

      if (input.type === "IN") {
        next = prev + input.qty;
        if (input.updateProductCostPrice && input.unitCost !== undefined && input.unitCost >= 0) {
          p.costPrice = input.unitCost;
        }
      } else if (input.type === "OUT") {
        if (prev < input.qty) {
          throw new AppError(
            `Stok "${p.name}" tidak mencukupi untuk dikurangi (tersisa ${prev} ${p.unit}).`,
            409
          );
        }
        next = prev - input.qty;
      } else {
        if (input.newStockValue === undefined) {
          throw new AppError("Masukkan jumlah stok hasil opname.");
        }
        next = input.newStockValue;
        effectiveQty = Math.abs(next - prev);
      }

      p.stock = next;
      p.updatedAt = now.toISOString();

      const totalValue = effectiveCost * effectiveQty;
      let refId: string | null = null;
      const shouldLogLoss = input.type === "OUT" && Boolean(input.recordAsLoss) && totalValue > 0;
      if (shouldLogLoss) {
        const expId = newId("exp");
        refId = expId;
        data.expenses.unshift({
          id: expId,
          category: "Kerugian Stok",
          description: `Barang keluar (${input.reason}): ${p.name} x ${effectiveQty} ${p.unit}`,
          amount: totalValue,
          expenseDate: now.toISOString(),
          referenceId: movId,
          createdAt: now.toISOString(),
        });
      }

      const movement: StockMovement = {
        id: movId,
        productId: p.id,
        productName: p.name,
        type: input.type,
        qty: effectiveQty,
        previousStock: prev,
        newStock: next,
        unitCost: effectiveCost,
        totalValue,
        reason: input.reason,
        recordAsLoss: shouldLogLoss,
        referenceId: refId,
        createdAt: now.toISOString(),
      };
      data.stockMovements.unshift(movement);
      return { movement, product: { ...p } };
    });
  }

  const db = getDb();
  return db.transaction(async (tx) => {
    const [p] = await tx
      .select()
      .from(products)
      .where(eq(products.id, input.productId))
      .limit(1);
    if (!p) throw new AppError("Produk tidak ditemukan.", 404);

    const prev = p.stock;
    let next = prev;
    let effectiveQty = input.qty;
    const effectiveCost = input.unitCost ?? p.costPrice;
    let nextCostPrice = p.costPrice;

    if (input.type === "IN") {
      next = prev + input.qty;
      if (input.updateProductCostPrice && input.unitCost !== undefined && input.unitCost >= 0) {
        nextCostPrice = input.unitCost;
      }
    } else if (input.type === "OUT") {
      if (prev < input.qty) {
        throw new AppError(
          `Stok "${p.name}" tidak mencukupi untuk dikurangi (tersisa ${prev} ${p.unit}).`,
          409
        );
      }
      next = prev - input.qty;
    } else {
      if (input.newStockValue === undefined) {
        throw new AppError("Masukkan jumlah stok hasil opname.");
      }
      next = input.newStockValue;
      effectiveQty = Math.abs(next - prev);
    }

    const [updatedProduct] = await tx
      .update(products)
      .set({ stock: next, costPrice: nextCostPrice, updatedAt: now })
      .where(eq(products.id, p.id))
      .returning();

    const totalValue = effectiveCost * effectiveQty;
    let refId: string | null = null;
    const shouldLogLoss = input.type === "OUT" && Boolean(input.recordAsLoss) && totalValue > 0;
    if (shouldLogLoss) {
      const expId = newId("exp");
      refId = expId;
      await tx.insert(expenses).values({
        id: expId,
        category: "Kerugian Stok",
        description: `Barang keluar (${input.reason}): ${p.name} x ${effectiveQty} ${p.unit}`,
        amount: totalValue,
        expenseDate: now,
        referenceId: movId,
        createdAt: now,
      });
    }

    const [movRow] = await tx
      .insert(stockMovements)
      .values({
        id: movId,
        productId: p.id,
        productName: p.name,
        type: input.type,
        qty: effectiveQty,
        previousStock: prev,
        newStock: next,
        unitCost: effectiveCost,
        totalValue,
        reason: input.reason,
        recordAsLoss: shouldLogLoss,
        referenceId: refId,
        createdAt: now,
      })
      .returning();

    return {
      movement: serializeMovement(movRow),
      product: serializeProduct(updatedProduct),
    };
  });
}

// ============================================================
// EXPENSES (PENGELUARAN / RUGI)
// ============================================================

export async function listExpenses(opts?: {
  period?: ReportPeriod;
  startDate?: string | null;
  endDate?: string | null;
}): Promise<Expense[]> {
  const mode = ensureMode();
  const { start, end } = getPeriodRange(opts?.period ?? "all", opts?.startDate, opts?.endDate);

  if (mode === "local") {
    const data = await readLocalStore();
    return data.expenses
      .filter((e) => {
        const dt = new Date(e.expenseDate);
        if (start && dt < start) return false;
        if (end && dt > end) return false;
        return true;
      })
      .sort((a, b) => new Date(b.expenseDate).getTime() - new Date(a.expenseDate).getTime());
  }

  const db = getDb();
  const conditions = [];
  if (start) conditions.push(gte(expenses.expenseDate, start));
  if (end) conditions.push(lte(expenses.expenseDate, end));

  const rows = await db
    .select()
    .from(expenses)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(expenses.expenseDate));

  return rows.map(serializeExpense);
}

export async function createExpense(input: {
  category: string;
  description: string;
  amount: number;
  expenseDate?: string;
  referenceId?: string | null;
}): Promise<Expense> {
  const mode = ensureMode();
  const now = new Date();
  const parsedDate = input.expenseDate ? new Date(input.expenseDate) : now;
  const expenseDate = Number.isNaN(parsedDate.getTime()) ? now : parsedDate;
  const id = newId("exp");
  const refId = input.referenceId?.trim() || null;

  if (mode === "local") {
    return mutateLocalStore((data) => {
      const exp: Expense = {
        id,
        category: input.category,
        description: input.description,
        amount: input.amount,
        expenseDate: expenseDate.toISOString(),
        referenceId: refId,
        createdAt: now.toISOString(),
      };
      data.expenses.unshift(exp);
      return exp;
    });
  }

  const db = getDb();
  const [row] = await db
    .insert(expenses)
    .values({
      id,
      category: input.category,
      description: input.description,
      amount: input.amount,
      expenseDate,
      referenceId: refId,
      createdAt: now,
    })
    .returning();
  return serializeExpense(row);
}

export async function deleteExpense(id: string): Promise<void> {
  const mode = ensureMode();
  if (mode === "local") {
    await mutateLocalStore((data) => {
      const idx = data.expenses.findIndex((e) => e.id === id);
      if (idx === -1) throw new AppError("Catatan pengeluaran tidak ditemukan.", 404);
      data.expenses.splice(idx, 1);
    });
    return;
  }

  const db = getDb();
  await db.delete(expenses).where(eq(expenses.id, id));
}

// ============================================================
// SETTINGS
// ============================================================

export async function getSettings(): Promise<StoreSettings> {
  const mode = ensureMode();
  const fallback: StoreSettings = {
    id: "default",
    storeName: "Toko Sembako KASKU",
    address: "",
    phone: "",
    qrisNote: "Pastikan notifikasi QRIS sudah masuk sebelum menekan Selesai.",
    receiptFooter: "Terima kasih sudah berbelanja di toko kami!",
    updatedAt: new Date().toISOString(),
  };

  if (mode === "local") {
    const data = await readLocalStore();
    return data.settings ?? fallback;
  }

  const db = getDb();
  const rows = await db
    .select()
    .from(storeSettings)
    .where(eq(storeSettings.id, "default"))
    .limit(1);
  return rows[0] ? serializeSettings(rows[0]) : fallback;
}

export async function updateSettings(input: {
  storeName: string;
  address: string;
  phone: string;
  qrisNote: string;
  receiptFooter: string;
}): Promise<StoreSettings> {
  const mode = ensureMode();
  const now = new Date();

  if (mode === "local") {
    return mutateLocalStore((data) => {
      data.settings = {
        id: "default",
        ...input,
        updatedAt: now.toISOString(),
      };
      return data.settings;
    });
  }

  const db = getDb();
  const [row] = await db
    .insert(storeSettings)
    .values({
      id: "default",
      ...input,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: storeSettings.id,
      set: {
        ...input,
        updatedAt: now,
      },
    })
    .returning();
  return serializeSettings(row);
}

export async function resetDemoData(): Promise<void> {
  const mode = getDbMode();
  if (mode !== "local") {
    throw new AppError("Reset data demo hanya tersedia pada mode lokal (non-produksi).", 403);
  }
  await resetLocalStore();
}

// ============================================================
// DASHBOARD & PROFIT/LOSS REPORTS
// ============================================================

function isSalePaid(sale: {
  paymentMethod: string;
  total: number;
  cashReceived: number;
  note: string | null;
}): boolean {
  if (sale.paymentMethod !== "KASBON") return true;
  const meta = parseKasbonMeta(sale.note);
  const paid = meta ? meta.paidAmount : sale.cashReceived;
  return paid >= sale.total;
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  const dbMode = getDbMode();
  ensureMode();

  const [allProducts, recentSales7d, allExpenses7d] = await Promise.all([
    listProducts({ includeInactive: false }),
    listSales({ period: "7d", limit: 500 }),
    listExpenses({ period: "7d" }),
  ]);

  const todayKey = toLocalDateKey(new Date());
  const todaySales = recentSales7d.filter(
    (s) =>
      s.status === "COMPLETED" &&
      isSalePaid(s) &&
      toLocalDateKey(s.createdAt) === todayKey
  );
  const todayExpensesList = allExpenses7d.filter(
    (e) => toLocalDateKey(e.expenseDate) === todayKey
  );

  const todayRevenue = todaySales.reduce((s, x) => s + x.total, 0);
  const todayProfit = todaySales.reduce((s, x) => s + x.grossProfit, 0);
  const todayExpenses = todayExpensesList.reduce((s, x) => s + x.amount, 0);
  const todayCash = todaySales.filter((s) => s.paymentMethod === "CASH");
  const todayQris = todaySales.filter((s) => s.paymentMethod === "QRIS");

  const lowStockProducts = allProducts
    .filter((p) => p.stock <= p.minStock)
    .sort((a, b) => a.stock - b.stock);

  const totalInventoryValue = allProducts.reduce(
    (sum, p) => sum + p.costPrice * Math.max(0, p.stock),
    0
  );

  const chartMap = new Map<
    string,
    { date: string; label: string; revenue: number; profit: number; expense: number }
  >();
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - i);
    const key = toLocalDateKey(d);
    chartMap.set(key, {
      date: key,
      label: dayLabel(key),
      revenue: 0,
      profit: 0,
      expense: 0,
    });
  }

  for (const s of recentSales7d) {
    if (s.status !== "COMPLETED" || !isSalePaid(s)) continue;
    const key = toLocalDateKey(s.createdAt);
    const bucket = chartMap.get(key);
    if (bucket) {
      bucket.revenue += s.total;
      bucket.profit += s.grossProfit;
    }
  }
  for (const e of allExpenses7d) {
    const key = toLocalDateKey(e.expenseDate);
    const bucket = chartMap.get(key);
    if (bucket) {
      bucket.expense += e.amount;
    }
  }

  return {
    dbMode,
    todayRevenue,
    todayProfit,
    todayExpenses,
    todayNetProfit: todayProfit - todayExpenses,
    todayTransactions: todaySales.length,
    todayCashRevenue: todayCash.reduce((s, x) => s + x.total, 0),
    todayCashCount: todayCash.length,
    todayQrisRevenue: todayQris.reduce((s, x) => s + x.total, 0),
    todayQrisCount: todayQris.length,
    totalInventoryValue,
    totalActiveProducts: allProducts.length,
    lowStockCount: lowStockProducts.length,
    lowStockProducts: lowStockProducts.slice(0, 6),
    recentSales: recentSales7d.slice(0, 6),
    chart7Days: Array.from(chartMap.values()),
  };
}

export async function getProfitLossReport(opts: {
  period: ReportPeriod;
  startDate?: string | null;
  endDate?: string | null;
}): Promise<ProfitLossReport> {
  ensureMode();
  const [periodSales, periodExpenses] = await Promise.all([
    listSales({
      period: opts.period,
      startDate: opts.startDate,
      endDate: opts.endDate,
      limit: 5000,
    }),
    listExpenses({
      period: opts.period,
      startDate: opts.startDate,
      endDate: opts.endDate,
    }),
  ]);

  const completedSales = periodSales.filter(
    (s) => s.status === "COMPLETED" && isSalePaid(s)
  );
  const cancelledCount = periodSales.filter((s) => s.status === "CANCELLED").length;

  const revenue = completedSales.reduce((s, x) => s + x.total, 0);
  const discountTotal = completedSales.reduce((s, x) => s + x.discount, 0);
  const cogs = completedSales.reduce((s, x) => s + x.totalCost, 0);
  const grossProfit = revenue - cogs;
  const grossMarginPct = revenue > 0 ? Math.round((grossProfit / revenue) * 1000) / 10 : 0;

  const stockLossExpenses = periodExpenses
    .filter((e) => e.category === "Kerugian Stok")
    .reduce((s, e) => s + e.amount, 0);
  const operatingExpenses = periodExpenses
    .filter((e) => e.category !== "Kerugian Stok")
    .reduce((s, e) => s + e.amount, 0);
  const totalExpenses = stockLossExpenses + operatingExpenses;
  const netProfit = grossProfit - totalExpenses;
  const netMarginPct = revenue > 0 ? Math.round((netProfit / revenue) * 1000) / 10 : 0;

  const cashSales = completedSales.filter((s) => s.paymentMethod === "CASH");
  const qrisSales = completedSales.filter((s) => s.paymentMethod === "QRIS");

  let itemsSold = 0;
  const productAgg = new Map<
    string,
    { productId: string | null; productName: string; unit: string; qty: number; revenue: number; profit: number }
  >();
  const dailyMap = new Map<
    string,
    { date: string; label: string; revenue: number; cogs: number; grossProfit: number; expense: number; netProfit: number }
  >();

  const ensureDay = (key: string) => {
    let bucket = dailyMap.get(key);
    if (!bucket) {
      bucket = {
        date: key,
        label: dayLabel(key),
        revenue: 0,
        cogs: 0,
        grossProfit: 0,
        expense: 0,
        netProfit: 0,
      };
      dailyMap.set(key, bucket);
    }
    return bucket;
  };

  for (const s of completedSales) {
    const bucket = ensureDay(toLocalDateKey(s.createdAt));
    bucket.revenue += s.total;
    bucket.cogs += s.totalCost;
    bucket.grossProfit += s.grossProfit;
    for (const it of s.items) {
      itemsSold += it.qty;
      const pKey = it.productId ?? it.productName;
      const existing = productAgg.get(pKey) ?? {
        productId: it.productId,
        productName: it.productName,
        unit: it.unit,
        qty: 0,
        revenue: 0,
        profit: 0,
      };
      existing.qty += it.qty;
      existing.revenue += it.subtotal;
      existing.profit += it.profit;
      productAgg.set(pKey, existing);
    }
  }

  const catMap = new Map<string, number>();
  for (const e of periodExpenses) {
    const bucket = ensureDay(toLocalDateKey(e.expenseDate));
    bucket.expense += e.amount;
    catMap.set(e.category, (catMap.get(e.category) ?? 0) + e.amount);
  }

  const dailySeries = Array.from(dailyMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => ({ ...d, netProfit: d.grossProfit - d.expense }));

  const topProducts = Array.from(productAgg.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 8);

  const expenseByCategory = Array.from(catMap.entries())
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);

  return {
    period: opts.period,
    startDate: opts.startDate ?? null,
    endDate: opts.endDate ?? null,
    revenue,
    discountTotal,
    cogs,
    grossProfit,
    grossMarginPct,
    operatingExpenses,
    stockLossExpenses,
    totalExpenses,
    netProfit,
    netMarginPct,
    transactionCount: completedSales.length,
    cancelledCount,
    cashRevenue: cashSales.reduce((s, x) => s + x.total, 0),
    cashCount: cashSales.length,
    qrisRevenue: qrisSales.reduce((s, x) => s + x.total, 0),
    qrisCount: qrisSales.length,
    itemsSold,
    dailySeries,
    topProducts,
    expenseByCategory,
  };
}

import { getDb, isPostgresConfigured } from "./index";
import {
  expenses,
  products,
  saleItems,
  sales,
  stockMovements,
  storeSettings,
} from "./schema";
import { createSeedData } from "../lib/seed-data";

async function main() {
  if (!isPostgresConfigured()) {
    console.error(
      "ERROR: DATABASE_URL belum diset. Salin .env.example ke .env.local lalu isi DATABASE_URL Neon/Supabase Anda."
    );
    process.exit(1);
  }

  const db = getDb();
  const seed = createSeedData();

  console.log("Menyisipkan data awal KASKU ke PostgreSQL...");

  await db
    .insert(storeSettings)
    .values({
      ...seed.settings,
      updatedAt: new Date(seed.settings.updatedAt),
    })
    .onConflictDoNothing();

  for (const p of seed.products) {
    await db
      .insert(products)
      .values({
        ...p,
        createdAt: new Date(p.createdAt),
        updatedAt: new Date(p.updatedAt),
      })
      .onConflictDoNothing();
  }

  for (const s of seed.sales) {
    await db
      .insert(sales)
      .values({
        id: s.id,
        invoiceNo: s.invoiceNo,
        paymentMethod: s.paymentMethod,
        status: s.status,
        subtotal: s.subtotal,
        discount: s.discount,
        total: s.total,
        cashReceived: s.cashReceived,
        changeAmount: s.changeAmount,
        totalCost: s.totalCost,
        grossProfit: s.grossProfit,
        note: s.note,
        createdAt: new Date(s.createdAt),
      })
      .onConflictDoNothing();

    for (const item of s.items) {
      await db.insert(saleItems).values(item).onConflictDoNothing();
    }
  }

  for (const m of seed.stockMovements) {
    await db
      .insert(stockMovements)
      .values({
        ...m,
        createdAt: new Date(m.createdAt),
      })
      .onConflictDoNothing();
  }

  for (const e of seed.expenses) {
    await db
      .insert(expenses)
      .values({
        ...e,
        expenseDate: new Date(e.expenseDate),
        createdAt: new Date(e.createdAt),
      })
      .onConflictDoNothing();
  }

  console.log("Selesai! Data awal sembako berhasil dimuat.");
  process.exit(0);
}

main().catch((err) => {
  console.error("Gagal menjalankan seed:", err);
  process.exit(1);
});

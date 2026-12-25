import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

export const products = pgTable(
  "products",
  {
    id: text("id").primaryKey(),
    barcode: text("barcode").unique(),
    name: text("name").notNull(),
    category: text("category").notNull().default("Lainnya"),
    unit: text("unit").notNull().default("pcs"),
    costPrice: integer("cost_price").notNull().default(0),
    sellPrice: integer("sell_price").notNull().default(0),
    stock: integer("stock").notNull().default(0),
    minStock: integer("min_stock").notNull().default(5),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("products_barcode_idx").on(table.barcode),
    index("products_category_idx").on(table.category),
  ]
);

export const sales = pgTable(
  "sales",
  {
    id: text("id").primaryKey(),
    invoiceNo: text("invoice_no").notNull().unique(),
    paymentMethod: text("payment_method").notNull(), // 'CASH' | 'QRIS'
    status: text("status").notNull().default("COMPLETED"), // 'COMPLETED' | 'CANCELLED'
    subtotal: integer("subtotal").notNull(),
    discount: integer("discount").notNull().default(0),
    total: integer("total").notNull(),
    cashReceived: integer("cash_received").notNull().default(0),
    changeAmount: integer("change_amount").notNull().default(0),
    totalCost: integer("total_cost").notNull().default(0),
    grossProfit: integer("gross_profit").notNull().default(0),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("sales_created_at_idx").on(table.createdAt),
    index("sales_payment_method_idx").on(table.paymentMethod),
  ]
);

export const saleItems = pgTable(
  "sale_items",
  {
    id: text("id").primaryKey(),
    saleId: text("sale_id")
      .notNull()
      .references(() => sales.id, { onDelete: "cascade" }),
    productId: text("product_id").references(() => products.id, {
      onDelete: "set null",
    }),
    productName: text("product_name").notNull(),
    barcode: text("barcode"),
    unit: text("unit").notNull().default("pcs"),
    qty: integer("qty").notNull(),
    unitCost: integer("unit_cost").notNull(),
    unitPrice: integer("unit_price").notNull(),
    subtotal: integer("subtotal").notNull(),
    profit: integer("profit").notNull(),
  },
  (table) => [index("sale_items_sale_id_idx").on(table.saleId)]
);

export const stockMovements = pgTable(
  "stock_movements",
  {
    id: text("id").primaryKey(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    productName: text("product_name").notNull(),
    type: text("type").notNull(), // 'IN' | 'OUT' | 'SALE' | 'ADJUSTMENT'
    qty: integer("qty").notNull(),
    previousStock: integer("previous_stock").notNull(),
    newStock: integer("new_stock").notNull(),
    unitCost: integer("unit_cost").notNull().default(0),
    totalValue: integer("total_value").notNull().default(0),
    reason: text("reason").notNull(),
    recordAsLoss: boolean("record_as_loss").notNull().default(false),
    referenceId: text("reference_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("stock_movements_product_id_idx").on(table.productId),
    index("stock_movements_created_at_idx").on(table.createdAt),
    index("stock_movements_type_idx").on(table.type),
  ]
);

export const expenses = pgTable(
  "expenses",
  {
    id: text("id").primaryKey(),
    category: text("category").notNull(),
    description: text("description").notNull(),
    amount: integer("amount").notNull(),
    expenseDate: timestamp("expense_date", { withTimezone: true })
      .notNull()
      .defaultNow(),
    referenceId: text("reference_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("expenses_date_idx").on(table.expenseDate)]
);

export const storeSettings = pgTable("store_settings", {
  id: text("id").primaryKey(),
  storeName: text("store_name").notNull().default("Toko Sembako KASKU"),
  address: text("address").notNull().default(""),
  phone: text("phone").notNull().default(""),
  qrisNote: text("qris_note")
    .notNull()
    .default("Pastikan notifikasi pembayaran QRIS sudah masuk sebelum menekan Selesai."),
  receiptFooter: text("receipt_footer")
    .notNull()
    .default("Terima kasih sudah berbelanja di toko kami!"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

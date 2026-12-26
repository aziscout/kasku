import { z } from "zod";

export const createProductSchema = z.object({
  barcode: z
    .string()
    .trim()
    .max(64, "Barcode terlalu panjang")
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  name: z.string().trim().min(1, "Nama produk wajib diisi").max(120),
  category: z.string().trim().min(1).max(60).default("Lainnya"),
  unit: z.string().trim().min(1).max(24).default("pcs"),
  costPrice: z.coerce.number().int().min(0, "Harga modal tidak boleh negatif"),
  sellPrice: z.coerce.number().int().min(0, "Harga jual tidak boleh negatif"),
  stock: z.coerce.number().int().min(0, "Stok tidak boleh negatif").default(0),
  minStock: z.coerce.number().int().min(0, "Stok minimum tidak boleh negatif").default(5),
});

export const updateProductSchema = createProductSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const createSaleSchema = z.object({
  paymentMethod: z.enum(["CASH", "QRIS", "KASBON"]),
  discount: z.coerce.number().int().min(0).default(0),
  cashReceived: z.coerce.number().int().min(0).optional(),
  note: z.string().trim().max(1000).optional().nullable(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        qty: z.coerce.number().int().min(1, "Jumlah minimal 1"),
      })
    )
    .min(1, "Keranjang masih kosong"),
});

export const payDebtSchema = z.object({
  amount: z.coerce.number().int().min(1, "Nominal pembayaran harus lebih dari 0"),
  method: z.enum(["CASH", "QRIS"]).default("CASH"),
});

export const createStockMovementSchema = z.object({
  productId: z.string().min(1, "Pilih produk terlebih dahulu"),
  type: z.enum(["IN", "OUT", "ADJUSTMENT"]),
  qty: z.coerce.number().int().min(1, "Jumlah minimal 1"),
  unitCost: z.coerce.number().int().min(0).optional(),
  updateProductCostPrice: z.boolean().optional().default(false),
  reason: z.string().trim().min(1, "Alasan wajib diisi").max(150),
  recordAsLoss: z.boolean().optional().default(false),
  newStockValue: z.coerce.number().int().min(0).optional(),
});

export const createExpenseSchema = z.object({
  category: z.string().trim().min(1, "Kategori wajib diisi").max(60),
  description: z.string().trim().min(1, "Keterangan wajib diisi").max(200),
  amount: z.coerce.number().int().min(1, "Nominal harus lebih dari 0"),
  expenseDate: z.string().optional(),
  referenceId: z.string().max(250).optional().nullable(),
});

export const updateSettingsSchema = z.object({
  storeName: z.string().trim().min(1, "Nama toko wajib diisi").max(100),
  address: z.string().trim().max(250).default(""),
  phone: z.string().trim().max(40).default(""),
  qrisNote: z.string().trim().max(300).default(""),
  receiptFooter: z.string().trim().max(200).default(""),
});

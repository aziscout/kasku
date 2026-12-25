import type { Expense, Product, Sale, StockMovement, StoreSettings } from "./types";

function daysAgoIso(daysAgo: number, hour = 10, minute = 15): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export interface LocalDatabaseData {
  products: Product[];
  sales: Sale[];
  stockMovements: StockMovement[];
  expenses: Expense[];
  settings: StoreSettings;
}

export function createSeedData(): LocalDatabaseData {
  const now = new Date().toISOString();

  const products: Product[] = [
    {
      id: "prd-beras-5kg",
      barcode: "8991002101011",
      name: "Beras Ramos Premium 5kg",
      category: "Beras & Bahan Pokok",
      unit: "sak",
      costPrice: 66000,
      sellPrice: 74000,
      stock: 14,
      minStock: 5,
      isActive: true,
      createdAt: daysAgoIso(14, 8, 0),
      updatedAt: now,
    },
    {
      id: "prd-minyak-2l",
      barcode: "8992753123456",
      name: "Minyak Goreng Bimoli 2L",
      category: "Minyak & Margarin",
      unit: "bks",
      costPrice: 33500,
      sellPrice: 38000,
      stock: 18,
      minStock: 6,
      isActive: true,
      createdAt: daysAgoIso(14, 8, 10),
      updatedAt: now,
    },
    {
      id: "prd-gula-1kg",
      barcode: "8992933110012",
      name: "Gula Pasir Gulaku 1kg",
      category: "Gula & Pemanis",
      unit: "kg",
      costPrice: 15500,
      sellPrice: 18000,
      stock: 4,
      minStock: 8,
      isActive: true,
      createdAt: daysAgoIso(14, 8, 15),
      updatedAt: now,
    },
    {
      id: "prd-indomie-grg",
      barcode: "089686010015",
      name: "Indomie Goreng Original 85g",
      category: "Mi Instan",
      unit: "bks",
      costPrice: 2800,
      sellPrice: 3500,
      stock: 80,
      minStock: 20,
      isActive: true,
      createdAt: daysAgoIso(14, 8, 20),
      updatedAt: now,
    },
    {
      id: "prd-indomie-soto",
      barcode: "089686010527",
      name: "Indomie Kuah Soto Mie 70g",
      category: "Mi Instan",
      unit: "bks",
      costPrice: 2700,
      sellPrice: 3500,
      stock: 45,
      minStock: 15,
      isActive: true,
      createdAt: daysAgoIso(14, 8, 25),
      updatedAt: now,
    },
    {
      id: "prd-telur-1kg",
      barcode: "2000000000018",
      name: "Telur Ayam Negeri 1kg",
      category: "Telur & Susu",
      unit: "kg",
      costPrice: 25000,
      sellPrice: 29000,
      stock: 3,
      minStock: 5,
      isActive: true,
      createdAt: daysAgoIso(14, 8, 30),
      updatedAt: now,
    },
    {
      id: "prd-skm-frisian",
      barcode: "8992753101102",
      name: "Susu Kental Manis Frisian Flag 370g",
      category: "Telur & Susu",
      unit: "kaleng",
      costPrice: 11200,
      sellPrice: 13500,
      stock: 16,
      minStock: 6,
      isActive: true,
      createdAt: daysAgoIso(14, 8, 35),
      updatedAt: now,
    },
    {
      id: "prd-kopi-kapal",
      barcode: "8991002105484",
      name: "Kopi Kapal Api Special Mix 1 Renceng",
      category: "Minuman",
      unit: "renceng",
      costPrice: 14000,
      sellPrice: 17000,
      stock: 12,
      minStock: 5,
      isActive: true,
      createdAt: daysAgoIso(14, 8, 40),
      updatedAt: now,
    },
    {
      id: "prd-teh-sariwangi",
      barcode: "8999999038811",
      name: "Teh Celup Sariwangi Isi 25",
      category: "Minuman",
      unit: "pcs",
      costPrice: 6800,
      sellPrice: 8500,
      stock: 20,
      minStock: 5,
      isActive: true,
      createdAt: daysAgoIso(14, 8, 45),
      updatedAt: now,
    },
    {
      id: "prd-aqua-600",
      barcode: "8886008101053",
      name: "Aqua Air Mineral 600ml",
      category: "Minuman",
      unit: "btl",
      costPrice: 2700,
      sellPrice: 4000,
      stock: 36,
      minStock: 12,
      isActive: true,
      createdAt: daysAgoIso(14, 8, 50),
      updatedAt: now,
    },
    {
      id: "prd-kecap-bango",
      barcode: "8999999052121",
      name: "Kecap Manis Bango 220ml",
      category: "Bumbu Dapur",
      unit: "bks",
      costPrice: 10500,
      sellPrice: 13000,
      stock: 11,
      minStock: 5,
      isActive: true,
      createdAt: daysAgoIso(14, 8, 55),
      updatedAt: now,
    },
    {
      id: "prd-garam-refina",
      barcode: "8992761001012",
      name: "Garam Halus Refina 500g",
      category: "Bumbu Dapur",
      unit: "bks",
      costPrice: 4200,
      sellPrice: 6000,
      stock: 3,
      minStock: 6,
      isActive: true,
      createdAt: daysAgoIso(14, 9, 0),
      updatedAt: now,
    },
    {
      id: "prd-rinso-770",
      barcode: "8999999044126",
      name: "Rinso Anti Noda 770g",
      category: "Sabun & Kebersihan",
      unit: "bks",
      costPrice: 21500,
      sellPrice: 26000,
      stock: 9,
      minStock: 4,
      isActive: true,
      createdAt: daysAgoIso(14, 9, 5),
      updatedAt: now,
    },
    {
      id: "prd-lifebuoy-4p",
      barcode: "8999999012347",
      name: "Sabun Lifebuoy Merah 4x70g",
      category: "Sabun & Kebersihan",
      unit: "pcs",
      costPrice: 15000,
      sellPrice: 18500,
      stock: 10,
      minStock: 4,
      isActive: true,
      createdAt: daysAgoIso(14, 9, 10),
      updatedAt: now,
    },
    {
      id: "prd-tepung-segitiga",
      barcode: "8992759110023",
      name: "Tepung Terigu Segitiga Biru 1kg",
      category: "Beras & Bahan Pokok",
      unit: "kg",
      costPrice: 11000,
      sellPrice: 13500,
      stock: 15,
      minStock: 5,
      isActive: true,
      createdAt: daysAgoIso(14, 9, 15),
      updatedAt: now,
    },
  ];

  const byId = new Map(products.map((p) => [p.id, p]));

  function buildSale(
    id: string,
    invoiceNo: string,
    paymentMethod: "CASH" | "QRIS",
    createdAt: string,
    lines: Array<{ productId: string; qty: number }>,
    discount = 0
  ): Sale {
    const items = lines.map((line, idx) => {
      const p = byId.get(line.productId)!;
      const subtotal = p.sellPrice * line.qty;
      const profit = (p.sellPrice - p.costPrice) * line.qty;
      return {
        id: `${id}-it-${idx + 1}`,
        saleId: id,
        productId: p.id,
        productName: p.name,
        barcode: p.barcode,
        unit: p.unit,
        qty: line.qty,
        unitCost: p.costPrice,
        unitPrice: p.sellPrice,
        subtotal,
        profit,
      };
    });
    const subtotal = items.reduce((s, i) => s + i.subtotal, 0);
    const totalCost = items.reduce((s, i) => s + i.unitCost * i.qty, 0);
    const total = Math.max(0, subtotal - discount);
    const grossProfit = total - totalCost;
    const cashReceived =
      paymentMethod === "CASH" ? Math.ceil(total / 50000) * 50000 || total : total;
    const changeAmount = paymentMethod === "CASH" ? Math.max(0, cashReceived - total) : 0;
    return {
      id,
      invoiceNo,
      paymentMethod,
      status: "COMPLETED",
      subtotal,
      discount,
      total,
      cashReceived,
      changeAmount,
      totalCost,
      grossProfit,
      note: null,
      createdAt,
      items,
    };
  }

  const sales: Sale[] = [
    buildSale("sale-1", "KSK-DEMO-0001", "CASH", daysAgoIso(5, 9, 20), [
      { productId: "prd-beras-5kg", qty: 2 },
      { productId: "prd-minyak-2l", qty: 1 },
      { productId: "prd-gula-1kg", qty: 2 },
    ]),
    buildSale("sale-2", "KSK-DEMO-0002", "QRIS", daysAgoIso(4, 15, 40), [
      { productId: "prd-indomie-grg", qty: 10 },
      { productId: "prd-telur-1kg", qty: 2 },
      { productId: "prd-aqua-600", qty: 4 },
    ]),
    buildSale("sale-3", "KSK-DEMO-0003", "CASH", daysAgoIso(3, 11, 10), [
      { productId: "prd-minyak-2l", qty: 2 },
      { productId: "prd-kopi-kapal", qty: 2 },
      { productId: "prd-skm-frisian", qty: 2 },
    ]),
    buildSale("sale-4", "KSK-DEMO-0004", "QRIS", daysAgoIso(2, 18, 5), [
      { productId: "prd-beras-5kg", qty: 1 },
      { productId: "prd-rinso-770", qty: 1 },
      { productId: "prd-kecap-bango", qty: 2 },
    ]),
    buildSale("sale-5", "KSK-DEMO-0005", "CASH", daysAgoIso(1, 10, 30), [
      { productId: "prd-indomie-grg", qty: 6 },
      { productId: "prd-indomie-soto", qty: 4 },
      { productId: "prd-telur-1kg", qty: 1 },
      { productId: "prd-tepung-segitiga", qty: 2 },
    ]),
    buildSale("sale-6", "KSK-DEMO-0006", "QRIS", daysAgoIso(0, 8, 45), [
      { productId: "prd-beras-5kg", qty: 1 },
      { productId: "prd-minyak-2l", qty: 1 },
      { productId: "prd-gula-1kg", qty: 1 },
    ]),
    buildSale("sale-7", "KSK-DEMO-0007", "CASH", daysAgoIso(0, 11, 15), [
      { productId: "prd-indomie-grg", qty: 5 },
      { productId: "prd-aqua-600", qty: 3 },
      { productId: "prd-teh-sariwangi", qty: 1 },
    ]),
  ];

  const stockMovements: StockMovement[] = [
    {
      id: "mov-1",
      productId: "prd-beras-5kg",
      productName: "Beras Ramos Premium 5kg",
      type: "IN",
      qty: 10,
      previousStock: 8,
      newStock: 18,
      unitCost: 66000,
      totalValue: 660000,
      reason: "Kulakan / Pembelian Supplier",
      recordAsLoss: false,
      referenceId: null,
      createdAt: daysAgoIso(6, 7, 30),
    },
    {
      id: "mov-2",
      productId: "prd-minyak-2l",
      productName: "Minyak Goreng Bimoli 2L",
      type: "IN",
      qty: 12,
      previousStock: 10,
      newStock: 22,
      unitCost: 33500,
      totalValue: 402000,
      reason: "Kulakan / Pembelian Supplier",
      recordAsLoss: false,
      referenceId: null,
      createdAt: daysAgoIso(5, 7, 45),
    },
    {
      id: "mov-3",
      productId: "prd-telur-1kg",
      productName: "Telur Ayam Negeri 1kg",
      type: "OUT",
      qty: 1,
      previousStock: 7,
      newStock: 6,
      unitCost: 25000,
      totalValue: 25000,
      reason: "Rusak / Bocor",
      recordAsLoss: true,
      referenceId: "exp-loss-1",
      createdAt: daysAgoIso(2, 16, 0),
    },
  ];

  const expenses: Expense[] = [
    {
      id: "exp-1",
      category: "Kantong Plastik & Kemasan",
      description: "Beli kresek ukuran tanggung & besar (3 pack)",
      amount: 35000,
      expenseDate: daysAgoIso(4, 14, 0),
      referenceId: null,
      createdAt: daysAgoIso(4, 14, 0),
    },
    {
      id: "exp-2",
      category: "Transport / Bensin",
      description: "Bensin kulakan ke agen pasar induk",
      amount: 25000,
      expenseDate: daysAgoIso(3, 9, 0),
      referenceId: null,
      createdAt: daysAgoIso(3, 9, 0),
    },
    {
      id: "exp-loss-1",
      category: "Kerugian Stok",
      description: "Barang keluar (Rusak / Bocor): Telur Ayam Negeri 1kg x 1",
      amount: 25000,
      expenseDate: daysAgoIso(2, 16, 0),
      referenceId: "mov-3",
      createdAt: daysAgoIso(2, 16, 0),
    },
    {
      id: "exp-3",
      category: "Listrik & Air",
      description: "Token listrik toko (mingguan)",
      amount: 20000,
      expenseDate: daysAgoIso(0, 7, 15),
      referenceId: null,
      createdAt: daysAgoIso(0, 7, 15),
    },
  ];

  const settings: StoreSettings = {
    id: "default",
    storeName: "Toko Sembako KASKU",
    address: "Jl. Contoh Raya No. 12",
    phone: "0812-3456-7890",
    qrisNote: "Pastikan notifikasi QRIS sudah masuk di HP/aplikasi merchant sebelum menekan Selesai.",
    receiptFooter: "Terima kasih sudah berbelanja di toko kami!",
    updatedAt: now,
  };

  return { products, sales, stockMovements, expenses, settings };
}

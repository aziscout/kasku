export type PaymentMethod = "CASH" | "QRIS" | "KASBON";
export type SaleStatus = "COMPLETED" | "CANCELLED";
export type StockMovementType = "IN" | "OUT" | "SALE" | "ADJUSTMENT";
export type ReportPeriod = "today" | "7d" | "month" | "last_month" | "all";
export type DbMode = "postgres" | "local" | "unconfigured";

export interface Product {
  id: string;
  barcode: string | null;
  name: string;
  category: string;
  unit: string;
  costPrice: number;
  sellPrice: number;
  stock: number;
  minStock: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SaleItem {
  id: string;
  saleId: string;
  productId: string | null;
  productName: string;
  barcode: string | null;
  unit: string;
  qty: number;
  unitCost: number;
  unitPrice: number;
  subtotal: number;
  profit: number;
}

export interface Sale {
  id: string;
  invoiceNo: string;
  paymentMethod: PaymentMethod;
  status: SaleStatus;
  subtotal: number;
  discount: number;
  total: number;
  cashReceived: number;
  changeAmount: number;
  totalCost: number;
  grossProfit: number;
  note: string | null;
  createdAt: string;
  items: SaleItem[];
}

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  type: StockMovementType;
  qty: number;
  previousStock: number;
  newStock: number;
  unitCost: number;
  totalValue: number;
  reason: string;
  recordAsLoss: boolean;
  referenceId: string | null;
  createdAt: string;
}

export interface Expense {
  id: string;
  category: string;
  description: string;
  amount: number;
  expenseDate: string;
  referenceId: string | null;
  createdAt: string;
}

export interface StoreSettings {
  id: string;
  storeName: string;
  address: string;
  phone: string;
  qrisNote: string;
  receiptFooter: string;
  updatedAt: string;
}

export interface DashboardSummary {
  dbMode: DbMode;
  todayRevenue: number;
  todayProfit: number;
  todayExpenses: number;
  todayNetProfit: number;
  todayTransactions: number;
  todayCashRevenue: number;
  todayCashCount: number;
  todayQrisRevenue: number;
  todayQrisCount: number;
  totalInventoryValue: number;
  totalActiveProducts: number;
  lowStockCount: number;
  lowStockProducts: Product[];
  recentSales: Sale[];
  chart7Days: Array<{
    date: string;
    label: string;
    revenue: number;
    profit: number;
    expense: number;
  }>;
}

export interface ProfitLossReport {
  period: ReportPeriod;
  startDate: string | null;
  endDate: string | null;
  revenue: number;
  discountTotal: number;
  cogs: number;
  grossProfit: number;
  grossMarginPct: number;
  operatingExpenses: number;
  stockLossExpenses: number;
  totalExpenses: number;
  netProfit: number;
  netMarginPct: number;
  transactionCount: number;
  cancelledCount: number;
  cashRevenue: number;
  cashCount: number;
  qrisRevenue: number;
  qrisCount: number;
  itemsSold: number;
  dailySeries: Array<{
    date: string;
    label: string;
    revenue: number;
    cogs: number;
    grossProfit: number;
    expense: number;
    netProfit: number;
  }>;
  topProducts: Array<{
    productId: string | null;
    productName: string;
    unit: string;
    qty: number;
    revenue: number;
    profit: number;
  }>;
  expenseByCategory: Array<{
    category: string;
    amount: number;
  }>;
}

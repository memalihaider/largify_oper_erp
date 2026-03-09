// Types for the BuildBlock ERP System

export interface Dealer {
  id: string;
  name: string;
  nameUrdu: string;
  city: string;
  phone: string;
  address: string;
  billingType: "daily" | "monthly";
  createdAt: string;
}

export interface DispatchEntry {
  id: string;
  dealerId: string;
  dealerName: string;
  date: string; // YYYY-MM-DD
  blockType: string;
  quantity: number;
  ratePerBlock: number;
  totalAmount: number;
  vehicleNumber: string;
  notes: string;
  createdAt: string;
}

export interface Bill {
  id: string;
  billNumber: string;
  dealerId: string;
  dealerName: string;
  billType: "daily" | "monthly";
  date: string;
  periodFrom: string;
  periodTo: string;
  items: BillItem[];
  totalQuantity: number;
  totalAmount: number;
  status: "pending" | "paid" | "partial";
  paidAmount: number;
  createdAt: string;
}

export interface BillItem {
  date: string;
  blockType: string;
  quantity: number;
  rate: number;
  amount: number;
}

export interface LedgerEntry {
  id: string;
  dealerId: string;
  dealerName: string;
  date: string;
  description: string;
  debit: number;
  credit: number;
  balance: number;
  referenceType: "dispatch" | "payment" | "bill" | "adjustment";
  referenceId: string;
  createdAt: string;
}

export interface Payment {
  id: string;
  dealerId: string;
  dealerName: string;
  date: string;
  amount: number;
  paymentMethod: "cash" | "bank";
  bankName?: string;
  chequeNumber?: string;
  transactionId?: string;
  notes: string;
  createdAt: string;
}

export interface CostingEntry {
  id: string;
  date: string;
  rawMaterialCost: number;
  laborCost: number;
  overheadCost: number;
  totalProductionCost: number;
  totalBlocksProduced: number;
  costPerBlock: number;
  totalSalesRevenue: number;
  totalBlocksSold: number;
  grossProfit: number;
  profitMargin: number;
  createdAt: string;
}

export interface VendorPayment {
  id: string;
  vendorName: string;
  date: string;
  amount: number;
  paymentMethod: "cash" | "bank";
  description: string;
  createdAt: string;
}

export type Language = "en" | "ur";

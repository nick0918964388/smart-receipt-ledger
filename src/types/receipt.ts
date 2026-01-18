/**
 * Receipt type definitions
 */

export interface ReceiptItem {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

export interface Receipt {
  id: number;
  storeName: string;
  date: string;
  totalAmount: number;
  category: string;
  imageUri: string | null;
  rawText: string | null;
  items: ReceiptItem[];
  createdAt: string;
  updatedAt: string;
}

export interface ParsedReceipt {
  storeName: string;
  date: string;
  items: {
    name: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
  }[];
  totalAmount: number;
  category?: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
}

export interface NewReceipt {
  storeName: string;
  date: string;
  totalAmount: number;
  category: string;
  imageUri: string | null;
  rawText: string | null;
  items: Omit<ReceiptItem, 'id'>[];
}

export interface MonthlyStats {
  year: number;
  month: number;
  total: number;
  count: number;
  categoryBreakdown: {
    category: string;
    total: number;
    count: number;
  }[];
}

/**
 * Database Service Layer
 * Handles all SQLite database operations
 * Note: Only works on native platforms (iOS/Android), not web
 */

import { Platform } from 'react-native';
import {
  Receipt,
  ReceiptItem,
  NewReceipt,
  MonthlyStats,
} from '@/src/types/receipt';
import { Budget } from '@/src/types/budget';

const DB_NAME = 'smart_receipt_ledger.db';

// Dynamically import SQLite only on native platforms
let SQLite: typeof import('expo-sqlite') | null = null;

class DatabaseService {
  private db: any = null;
  private isWeb = Platform.OS === 'web';

  async initialize(): Promise<void> {
    if (this.isWeb) {
      console.log('Database: Running on web, using mock data');
      return;
    }

    // Dynamically import expo-sqlite for native platforms
    if (!SQLite) {
      SQLite = await import('expo-sqlite');
    }

    this.db = await SQLite.openDatabaseAsync(DB_NAME);

    // Enable foreign keys
    await this.db.execAsync('PRAGMA foreign_keys = ON;');

    // Create tables
    await this.db.execAsync(`
      CREATE TABLE IF NOT EXISTS receipts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        store_name TEXT NOT NULL,
        date TEXT NOT NULL,
        total_amount REAL NOT NULL,
        category TEXT NOT NULL DEFAULT 'other',
        image_uri TEXT,
        raw_text TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS receipt_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        receipt_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 1,
        unit_price REAL NOT NULL,
        total_price REAL NOT NULL,
        FOREIGN KEY (receipt_id) REFERENCES receipts(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS budget (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        monthly_budget REAL NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE INDEX IF NOT EXISTS idx_receipts_date ON receipts(date);
      CREATE INDEX IF NOT EXISTS idx_receipts_category ON receipts(category);
      CREATE INDEX IF NOT EXISTS idx_receipt_items_receipt_id ON receipt_items(receipt_id);
    `);
  }

  async saveReceipt(receipt: NewReceipt): Promise<number> {
    if (this.isWeb) {
      console.log('Database: Mock save receipt', receipt);
      return Date.now();
    }

    if (!this.db) throw new Error('Database not initialized');

    const now = new Date().toISOString();

    // Insert receipt
    const result = await this.db.runAsync(
      `INSERT INTO receipts (store_name, date, total_amount, category, image_uri, raw_text, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        receipt.storeName,
        receipt.date,
        receipt.totalAmount,
        receipt.category,
        receipt.imageUri,
        receipt.rawText,
        now,
        now,
      ]
    );

    const receiptId = result.lastInsertRowId;

    // Insert items
    for (const item of receipt.items) {
      await this.db.runAsync(
        `INSERT INTO receipt_items (receipt_id, name, quantity, unit_price, total_price)
         VALUES (?, ?, ?, ?, ?)`,
        [receiptId, item.name, item.quantity, item.unitPrice, item.totalPrice]
      );
    }

    return receiptId;
  }

  async getReceiptById(id: number): Promise<Receipt | null> {
    if (this.isWeb) return null;
    if (!this.db) throw new Error('Database not initialized');

    const receipt = await this.db.getFirstAsync<{
      id: number;
      store_name: string;
      date: string;
      total_amount: number;
      category: string;
      image_uri: string | null;
      raw_text: string | null;
      created_at: string;
      updated_at: string;
    }>('SELECT * FROM receipts WHERE id = ?', [id]);

    if (!receipt) return null;

    const items = await this.db.getAllAsync<{
      id: number;
      name: string;
      quantity: number;
      unit_price: number;
      total_price: number;
    }>('SELECT * FROM receipt_items WHERE receipt_id = ?', [id]);

    return {
      id: receipt.id,
      storeName: receipt.store_name,
      date: receipt.date,
      totalAmount: receipt.total_amount,
      category: receipt.category,
      imageUri: receipt.image_uri,
      rawText: receipt.raw_text,
      createdAt: receipt.created_at,
      updatedAt: receipt.updated_at,
      items: items.map((item) => ({
        id: item.id.toString(),
        name: item.name,
        quantity: item.quantity,
        unitPrice: item.unit_price,
        totalPrice: item.total_price,
      })),
    };
  }

  async getRecentReceipts(limit: number = 10): Promise<Receipt[]> {
    if (this.isWeb) return [];
    if (!this.db) throw new Error('Database not initialized');

    const receipts = await this.db.getAllAsync<{
      id: number;
      store_name: string;
      date: string;
      total_amount: number;
      category: string;
      image_uri: string | null;
      raw_text: string | null;
      created_at: string;
      updated_at: string;
    }>(
      'SELECT * FROM receipts ORDER BY created_at DESC LIMIT ?',
      [limit]
    );

    const result: Receipt[] = [];

    for (const receipt of receipts) {
      const items = await this.db.getAllAsync<{
        id: number;
        name: string;
        quantity: number;
        unit_price: number;
        total_price: number;
      }>('SELECT * FROM receipt_items WHERE receipt_id = ?', [receipt.id]);

      result.push({
        id: receipt.id,
        storeName: receipt.store_name,
        date: receipt.date,
        totalAmount: receipt.total_amount,
        category: receipt.category,
        imageUri: receipt.image_uri,
        rawText: receipt.raw_text,
        createdAt: receipt.created_at,
        updatedAt: receipt.updated_at,
        items: items.map((item) => ({
          id: item.id.toString(),
          name: item.name,
          quantity: item.quantity,
          unitPrice: item.unit_price,
          totalPrice: item.total_price,
        })),
      });
    }

    return result;
  }

  async getReceiptsByMonth(year: number, month: number): Promise<Receipt[]> {
    if (this.isWeb) return [];
    if (!this.db) throw new Error('Database not initialized');

    const startDate = `${year}-${month.toString().padStart(2, '0')}-01`;
    const endDate =
      month === 12
        ? `${year + 1}-01-01`
        : `${year}-${(month + 1).toString().padStart(2, '0')}-01`;

    const receipts = await this.db.getAllAsync<{
      id: number;
      store_name: string;
      date: string;
      total_amount: number;
      category: string;
      image_uri: string | null;
      raw_text: string | null;
      created_at: string;
      updated_at: string;
    }>(
      `SELECT * FROM receipts WHERE date >= ? AND date < ? ORDER BY date ASC`,
      [startDate, endDate]
    );

    const result: Receipt[] = [];

    for (const receipt of receipts) {
      const items = await this.db.getAllAsync<{
        id: number;
        name: string;
        quantity: number;
        unit_price: number;
        total_price: number;
      }>('SELECT * FROM receipt_items WHERE receipt_id = ?', [receipt.id]);

      result.push({
        id: receipt.id,
        storeName: receipt.store_name,
        date: receipt.date,
        totalAmount: receipt.total_amount,
        category: receipt.category,
        imageUri: receipt.image_uri,
        rawText: receipt.raw_text,
        createdAt: receipt.created_at,
        updatedAt: receipt.updated_at,
        items: items.map((item) => ({
          id: item.id.toString(),
          name: item.name,
          quantity: item.quantity,
          unitPrice: item.unit_price,
          totalPrice: item.total_price,
        })),
      });
    }

    return result;
  }

  async getMonthlyStats(year: number, month: number): Promise<MonthlyStats> {
    if (this.isWeb) {
      return { year, month, total: 0, count: 0, categoryBreakdown: [] };
    }
    if (!this.db) throw new Error('Database not initialized');

    const startDate = `${year}-${month.toString().padStart(2, '0')}-01`;
    const endDate =
      month === 12
        ? `${year + 1}-01-01`
        : `${year}-${(month + 1).toString().padStart(2, '0')}-01`;

    const stats = await this.db.getFirstAsync<{
      total: number | null;
      count: number;
    }>(
      `SELECT SUM(total_amount) as total, COUNT(*) as count
       FROM receipts WHERE date >= ? AND date < ?`,
      [startDate, endDate]
    );

    const categoryStats = await this.db.getAllAsync<{
      category: string;
      total: number;
      count: number;
    }>(
      `SELECT category, SUM(total_amount) as total, COUNT(*) as count
       FROM receipts WHERE date >= ? AND date < ?
       GROUP BY category`,
      [startDate, endDate]
    );

    return {
      year,
      month,
      total: stats?.total || 0,
      count: stats?.count || 0,
      categoryBreakdown: categoryStats,
    };
  }

  async deleteReceipt(id: number): Promise<void> {
    if (this.isWeb) return;
    if (!this.db) throw new Error('Database not initialized');

    await this.db.runAsync('DELETE FROM receipts WHERE id = ?', [id]);
  }

  async getBudget(): Promise<Budget | null> {
    if (this.isWeb) return null;
    if (!this.db) throw new Error('Database not initialized');

    const budget = await this.db.getFirstAsync<{
      id: number;
      monthly_budget: number;
      created_at: string;
      updated_at: string;
    }>('SELECT * FROM budget ORDER BY id DESC LIMIT 1');

    if (!budget) return null;

    return {
      id: budget.id,
      monthlyBudget: budget.monthly_budget,
      createdAt: budget.created_at,
      updatedAt: budget.updated_at,
    };
  }

  async setBudget(monthlyBudget: number): Promise<void> {
    if (this.isWeb) return;
    if (!this.db) throw new Error('Database not initialized');

    const now = new Date().toISOString();

    // Check if budget exists
    const existing = await this.getBudget();

    if (existing) {
      await this.db.runAsync(
        'UPDATE budget SET monthly_budget = ?, updated_at = ? WHERE id = ?',
        [monthlyBudget, now, existing.id]
      );
    } else {
      await this.db.runAsync(
        'INSERT INTO budget (monthly_budget, created_at, updated_at) VALUES (?, ?, ?)',
        [monthlyBudget, now, now]
      );
    }
  }

  async clearAllData(): Promise<void> {
    if (this.isWeb) return;
    if (!this.db) throw new Error('Database not initialized');

    await this.db.execAsync(`
      DELETE FROM receipt_items;
      DELETE FROM receipts;
    `);
  }

  async close(): Promise<void> {
    if (this.isWeb) return;
    if (this.db) {
      await this.db.closeAsync();
      this.db = null;
    }
  }
}

export const databaseService = new DatabaseService();

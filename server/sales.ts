import { eq, desc, sql, like } from "drizzle-orm";
import { getDb } from "./db";
import { stockCategories, suppliers, stockProducts, counterSales, counterSaleItems, counterSalePayments, incomes } from "../drizzle/schema";

// ===== STOCK CATEGORIES =====
export async function getStockCategories() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(stockCategories).orderBy(stockCategories.name);
}

export async function createStockCategory(name: string) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  const result = await db.insert(stockCategories).values({ name });
  return { id: result[0].insertId, name };
}

export async function deleteStockCategory(id: number) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db.delete(stockCategories).where(eq(stockCategories.id, id));
}

// ===== SUPPLIERS =====
export async function getSuppliers() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(suppliers).orderBy(suppliers.name);
}

export async function createSupplier(name: string) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  const result = await db.insert(suppliers).values({ name });
  return { id: result[0].insertId, name };
}

export async function deleteSupplier(id: number) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db.delete(suppliers).where(eq(suppliers.id, id));
}

// ===== STOCK PRODUCTS =====
export async function getStockProducts() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(stockProducts).orderBy(stockProducts.description);
}

export async function createStockProduct(data: { description: string; categoryId?: number; supplierId?: number; quantity: number; cost: number; publicPrice: number; partNumber?: string; model?: string }) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  const result = await db.insert(stockProducts).values(data);
  return { id: result[0].insertId };
}

export async function updateStockProduct(id: number, data: { description?: string; categoryId?: number | null; supplierId?: number | null; quantity?: number; cost?: number; publicPrice?: number; partNumber?: string | null; model?: string | null }) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db.update(stockProducts).set(data).where(eq(stockProducts.id, id));
}

export async function deleteStockProduct(id: number) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db.delete(stockProducts).where(eq(stockProducts.id, id));
}

export async function addStockQuantity(id: number, quantity: number) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db.update(stockProducts).set({ quantity: sql`${stockProducts.quantity} + ${quantity}` }).where(eq(stockProducts.id, id));
  return { success: true };
}

export async function bulkImportStock(items: { description: string; categoryId?: number; supplierId?: number; quantity: number; cost: number; publicPrice: number }[]) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  if (items.length === 0) return { created: 0 };
  await db.insert(stockProducts).values(items);
  return { created: items.length };
}

export async function bulkUpdateStock(items: { id: number; description?: string; categoryId?: number; supplierId?: number; quantity?: number; cost?: number; publicPrice?: number }[]) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  let updated = 0;
  for (const item of items) {
    const { id, ...data } = item;
    await db.update(stockProducts).set(data).where(eq(stockProducts.id, id));
    updated++;
  }
  return { updated };
}

// ===== COUNTER SALES =====
export async function getCounterSales() {
  const db = await getDb();
  if (!db) return [];
  const sales = await db.select().from(counterSales).orderBy(desc(counterSales.createdAt));
  const result = [];
  for (const sale of sales) {
    const payments = await db.select().from(counterSalePayments).where(eq(counterSalePayments.saleId, sale.id));
    const items = await db.select().from(counterSaleItems).where(eq(counterSaleItems.saleId, sale.id));
    const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
    // Get client name
    let clientName: string | null = null;
    let clientPhone: string | null = null;
    if (sale.clientId) {
      const { clients } = await import("../drizzle/schema");
      const clientResult = await db.select().from(clients).where(eq(clients.id, sale.clientId)).limit(1);
      if (clientResult.length > 0) {
        clientName = clientResult[0].name;
        clientPhone = clientResult[0].phone;
      }
    }
    // Get bank names for payments
    const { banks } = await import("../drizzle/schema");
    const bankList = await db.select().from(banks);
    const paymentsWithBank = payments.map(p => ({
      ...p,
      bankName: bankList.find(b => b.id === p.bankId)?.name || null,
    }));
    result.push({ ...sale, items, payments: paymentsWithBank, totalPaid, pending: sale.total - totalPaid, clientName, clientPhone });
  }
  return result;
}

export async function getCounterSaleById(id: number) {
  const db = await getDb();
  if (!db) return null;
  const saleResult = await db.select().from(counterSales).where(eq(counterSales.id, id)).limit(1);
  if (saleResult.length === 0) return null;
  const sale = saleResult[0];
  const items = await db.select().from(counterSaleItems).where(eq(counterSaleItems.saleId, id));
  const payments = await db.select().from(counterSalePayments).where(eq(counterSalePayments.saleId, id));
  const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
  return { ...sale, items, payments, totalPaid, pending: sale.total - totalPaid };
}

export async function createCounterSale(data: { clientId?: number; items: { stockProductId?: number; concept: string; quantity: number; unitPrice: number }[]; createdBy?: number }) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");

  // Generate folio
  const countResult = await db.select({ count: sql<number>`COUNT(*)` }).from(counterSales);
  const count = countResult[0]?.count || 0;
  const folio = `VM-${String(count + 1).padStart(4, "0")}`;

  const total = data.items.reduce((sum, i) => sum + (i.quantity * i.unitPrice), 0);

  const result = await db.insert(counterSales).values({ folio, clientId: data.clientId, total, createdBy: data.createdBy });
  const saleId = result[0].insertId;

  // Insert items
  for (const item of data.items) {
    await db.insert(counterSaleItems).values({ saleId, stockProductId: item.stockProductId, concept: item.concept, quantity: item.quantity, unitPrice: item.unitPrice });
    // Decrease stock
    if (item.stockProductId) {
      await db.update(stockProducts).set({ quantity: sql`${stockProducts.quantity} - ${item.quantity}` }).where(eq(stockProducts.id, item.stockProductId));
    }
  }

  return { id: saleId, folio, total };
}

export async function addCounterSalePayment(data: { saleId: number; amount: number; bankId: number; date?: string; userId?: number }) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");

  const dateVal = data.date ? new Date(data.date) : new Date();
  await db.insert(counterSalePayments).values({ saleId: data.saleId, amount: data.amount, bankId: data.bankId, date: dateVal });

  // Get sale folio for income reference
  const saleResult = await db.select({ folio: counterSales.folio }).from(counterSales).where(eq(counterSales.id, data.saleId)).limit(1);
  const folio = saleResult[0]?.folio || "VM";

  // Find "Ventas de mostrador" category
  const { incomeCategories: incomeCats } = await import("../drizzle/schema");
  const catResult = await db.select().from(incomeCats).where(like(incomeCats.name, "%mostrador%")).limit(1);
  const categoryId = catResult[0]?.id || 1;

  // Register income in cash flow
  await db.insert(incomes).values({
    concept: `Venta ${folio}`,
    amount: data.amount,
    bankId: data.bankId,
    categoryId,
    paymentTypeId: 1,
    date: dateVal,
    createdBy: data.userId || 0,
  });

  return { success: true };
}

export async function updateCounterSale(id: number, data: { clientId?: number | null; items: { stockProductId?: number; concept: string; quantity: number; unitPrice: number }[] }) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");

  // Restore stock for old items
  const oldItems = await db.select().from(counterSaleItems).where(eq(counterSaleItems.saleId, id));
  for (const item of oldItems) {
    if (item.stockProductId) {
      await db.update(stockProducts).set({ quantity: sql`${stockProducts.quantity} + ${item.quantity}` }).where(eq(stockProducts.id, item.stockProductId));
    }
  }

  // Delete old items
  await db.delete(counterSaleItems).where(eq(counterSaleItems.saleId, id));

  // Calculate new total
  const total = data.items.reduce((sum, i) => sum + (i.quantity * i.unitPrice), 0);

  // Update sale
  await db.update(counterSales).set({ clientId: data.clientId ?? null, total }).where(eq(counterSales.id, id));

  // Insert new items and update stock
  for (const item of data.items) {
    await db.insert(counterSaleItems).values({ saleId: id, stockProductId: item.stockProductId, concept: item.concept, quantity: item.quantity, unitPrice: item.unitPrice });
    if (item.stockProductId) {
      await db.update(stockProducts).set({ quantity: sql`${stockProducts.quantity} - ${item.quantity}` }).where(eq(stockProducts.id, item.stockProductId));
    }
  }

  return { success: true };
}

export async function deleteCounterSale(id: number) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");

  // Restore stock for items
  const items = await db.select().from(counterSaleItems).where(eq(counterSaleItems.saleId, id));
  for (const item of items) {
    if (item.stockProductId) {
      await db.update(stockProducts).set({ quantity: sql`${stockProducts.quantity} + ${item.quantity}` }).where(eq(stockProducts.id, item.stockProductId));
    }
  }

  // Delete related records
  await db.delete(counterSaleItems).where(eq(counterSaleItems.saleId, id));
  await db.delete(counterSalePayments).where(eq(counterSalePayments.saleId, id));
  await db.delete(counterSales).where(eq(counterSales.id, id));

  return { success: true };
}

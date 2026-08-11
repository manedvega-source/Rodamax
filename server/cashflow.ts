import { eq, desc, sql, and, gte, lte } from "drizzle-orm";
import { getDb } from "./db";
import {
  banks,
  incomeCategories,
  expenseCategories,
  paymentTypes,
  incomes,
  expenses,
} from "../drizzle/schema";

// ─── Catálogos ──────────────────────────────────────────────────────────────

export async function getBanks() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(banks).orderBy(banks.name);
}

export async function createBank(name: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(banks).values({ name });
  return result[0].insertId;
}

export async function deleteBank(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(banks).where(eq(banks.id, id));
}

export async function getIncomeCategories() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(incomeCategories).orderBy(incomeCategories.name);
}

export async function createIncomeCategory(name: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(incomeCategories).values({ name });
  return result[0].insertId;
}

export async function deleteIncomeCategory(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(incomeCategories).where(eq(incomeCategories.id, id));
}

export async function getExpenseCategories() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(expenseCategories).orderBy(expenseCategories.name);
}

export async function createExpenseCategory(name: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(expenseCategories).values({ name });
  return result[0].insertId;
}

export async function deleteExpenseCategory(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(expenseCategories).where(eq(expenseCategories.id, id));
}

export async function getPaymentTypes() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(paymentTypes).orderBy(paymentTypes.name);
}

export async function createPaymentType(name: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(paymentTypes).values({ name });
  return result[0].insertId;
}

export async function deletePaymentType(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(paymentTypes).where(eq(paymentTypes.id, id));
}

// ─── Ingresos ────────────────────────────────────────────────────────────────

export async function getIncomes(options?: { startDate?: Date; endDate?: Date }) {
  const db = await getDb();
  if (!db) return [];

  const conditions = [];
  if (options?.startDate) {
    conditions.push(gte(incomes.date, options.startDate));
  }
  if (options?.endDate) {
    conditions.push(lte(incomes.date, options.endDate));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  return db
    .select({
      id: incomes.id,
      date: incomes.date,
      bankId: incomes.bankId,
      categoryId: incomes.categoryId,
      paymentTypeId: incomes.paymentTypeId,
      amount: incomes.amount,
      concept: incomes.concept,
      createdAt: incomes.createdAt,
      bankName: banks.name,
      categoryName: incomeCategories.name,
      paymentTypeName: paymentTypes.name,
    })
    .from(incomes)
    .leftJoin(banks, eq(incomes.bankId, banks.id))
    .leftJoin(incomeCategories, eq(incomes.categoryId, incomeCategories.id))
    .leftJoin(paymentTypes, eq(incomes.paymentTypeId, paymentTypes.id))
    .where(whereClause)
    .orderBy(desc(incomes.date));
}

export async function createIncome(data: {
  date: Date;
  bankId: number;
  categoryId: number;
  paymentTypeId: number;
  amount: number;
  concept: string;
  createdBy: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(incomes).values(data);
  return result[0].insertId;
}

export async function deleteIncome(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(incomes).where(eq(incomes.id, id));
}

export async function updateIncome(id: number, data: {
  date?: Date;
  bankId?: number;
  categoryId?: number;
  paymentTypeId?: number;
  amount?: number;
  concept?: string;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(incomes).set(data).where(eq(incomes.id, id));
}

// ─── Egresos ─────────────────────────────────────────────────────────────────

export async function getExpenses(options?: { startDate?: Date; endDate?: Date }) {
  const db = await getDb();
  if (!db) return [];

  const conditions = [];
  if (options?.startDate) {
    conditions.push(gte(expenses.date, options.startDate));
  }
  if (options?.endDate) {
    conditions.push(lte(expenses.date, options.endDate));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  return db
    .select({
      id: expenses.id,
      date: expenses.date,
      bankId: expenses.bankId,
      categoryId: expenses.categoryId,
      amount: expenses.amount,
      concept: expenses.concept,
      createdAt: expenses.createdAt,
      bankName: banks.name,
      categoryName: expenseCategories.name,
    })
    .from(expenses)
    .leftJoin(banks, eq(expenses.bankId, banks.id))
    .leftJoin(expenseCategories, eq(expenses.categoryId, expenseCategories.id))
    .where(whereClause)
    .orderBy(desc(expenses.date));
}

export async function createExpense(data: {
  date: Date;
  bankId: number;
  categoryId: number;
  amount: number;
  concept: string;
  createdBy: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(expenses).values(data);
  return result[0].insertId;
}

export async function deleteExpense(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(expenses).where(eq(expenses.id, id));
}

export async function updateExpense(id: number, data: {
  date?: Date;
  bankId?: number;
  categoryId?: number;
  amount?: number;
  concept?: string;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(expenses).set(data).where(eq(expenses.id, id));
}

// ─── Reportes Filtrados ──────────────────────────────────────────────────────

export async function getFilteredReport(options: {
  startDate: Date;
  endDate: Date;
  type: "income" | "expense";
  categoryIds?: number[];
  bankIds?: number[];
}) {
  const db = await getDb();
  if (!db) return { movements: [], totalAmount: 0 };

  if (options.type === "income") {
    const conditions = [
      gte(incomes.date, options.startDate),
      lte(incomes.date, options.endDate),
    ];
    if (options.categoryIds && options.categoryIds.length > 0) {
      const { inArray } = await import("drizzle-orm");
      conditions.push(inArray(incomes.categoryId, options.categoryIds));
    }
    if (options.bankIds && options.bankIds.length > 0) {
      const { inArray } = await import("drizzle-orm");
      conditions.push(inArray(incomes.bankId, options.bankIds));
    }

    const movements = await db
      .select({
        id: incomes.id,
        date: incomes.date,
        bankId: incomes.bankId,
        categoryId: incomes.categoryId,
        paymentTypeId: incomes.paymentTypeId,
        amount: incomes.amount,
        concept: incomes.concept,
        bankName: banks.name,
        categoryName: incomeCategories.name,
        paymentTypeName: paymentTypes.name,
      })
      .from(incomes)
      .leftJoin(banks, eq(incomes.bankId, banks.id))
      .leftJoin(incomeCategories, eq(incomes.categoryId, incomeCategories.id))
      .leftJoin(paymentTypes, eq(incomes.paymentTypeId, paymentTypes.id))
      .where(and(...conditions))
      .orderBy(desc(incomes.date));

    const totalAmount = movements.reduce((sum, m) => sum + m.amount, 0);
    return { movements, totalAmount };
  } else {
    const conditions = [
      gte(expenses.date, options.startDate),
      lte(expenses.date, options.endDate),
    ];
    if (options.categoryIds && options.categoryIds.length > 0) {
      const { inArray } = await import("drizzle-orm");
      conditions.push(inArray(expenses.categoryId, options.categoryIds));
    }
    if (options.bankIds && options.bankIds.length > 0) {
      const { inArray } = await import("drizzle-orm");
      conditions.push(inArray(expenses.bankId, options.bankIds));
    }

    const movements = await db
      .select({
        id: expenses.id,
        date: expenses.date,
        bankId: expenses.bankId,
        categoryId: expenses.categoryId,
        amount: expenses.amount,
        concept: expenses.concept,
        bankName: banks.name,
        categoryName: expenseCategories.name,
      })
      .from(expenses)
      .leftJoin(banks, eq(expenses.bankId, banks.id))
      .leftJoin(expenseCategories, eq(expenses.categoryId, expenseCategories.id))
      .where(and(...conditions))
      .orderBy(desc(expenses.date));

    const totalAmount = movements.reduce((sum, m) => sum + m.amount, 0);
    return { movements, totalAmount };
  }
}

// ─── Dashboard Financiero ────────────────────────────────────────────────────

export async function getCashflowSummary(startDate: Date, endDate: Date) {
  const db = await getDb();
  if (!db) return { totalIncome: 0, totalExpense: 0, netFlow: 0, accumulatedBalance: 0 };

  const [incomeResult] = await db
    .select({ total: sql<number>`COALESCE(SUM(amount), 0)` })
    .from(incomes)
    .where(and(gte(incomes.date, startDate), lte(incomes.date, endDate)));

  const [expenseResult] = await db
    .select({ total: sql<number>`COALESCE(SUM(amount), 0)` })
    .from(expenses)
    .where(and(gte(expenses.date, startDate), lte(expenses.date, endDate)));

  // Accumulated balance = all-time income - all-time expenses
  const [allTimeIncome] = await db
    .select({ total: sql<number>`COALESCE(SUM(amount), 0)` })
    .from(incomes);

  const [allTimeExpense] = await db
    .select({ total: sql<number>`COALESCE(SUM(amount), 0)` })
    .from(expenses);

  const totalIncome = Number(incomeResult?.total ?? 0);
  const totalExpense = Number(expenseResult?.total ?? 0);
  const allIncome = Number(allTimeIncome?.total ?? 0);
  const allExpense = Number(allTimeExpense?.total ?? 0);

  return {
    totalIncome,
    totalExpense,
    netFlow: totalIncome - totalExpense,
    accumulatedBalance: allIncome - allExpense,
  };
}

export async function getBankBalances(startDate: Date, endDate: Date) {
  const db = await getDb();
  if (!db) return [];

  const bankList = await db.select().from(banks).orderBy(banks.name);

  const balances = await Promise.all(
    bankList.map(async (bank) => {
      const [monthIncome] = await db
        .select({ total: sql<number>`COALESCE(SUM(amount), 0)` })
        .from(incomes)
        .where(
          and(
            eq(incomes.bankId, bank.id),
            gte(incomes.date, startDate),
            lte(incomes.date, endDate)
          )
        );

      const [monthExpense] = await db
        .select({ total: sql<number>`COALESCE(SUM(amount), 0)` })
        .from(expenses)
        .where(
          and(
            eq(expenses.bankId, bank.id),
            gte(expenses.date, startDate),
            lte(expenses.date, endDate)
          )
        );

      const [allIncome] = await db
        .select({ total: sql<number>`COALESCE(SUM(amount), 0)` })
        .from(incomes)
        .where(eq(incomes.bankId, bank.id));

      const [allExpense] = await db
        .select({ total: sql<number>`COALESCE(SUM(amount), 0)` })
        .from(expenses)
        .where(eq(expenses.bankId, bank.id));

      return {
        bankName: bank.name,
        monthIncome: Number(monthIncome?.total ?? 0),
        monthExpense: Number(monthExpense?.total ?? 0),
        accumulatedBalance: Number(allIncome?.total ?? 0) - Number(allExpense?.total ?? 0),
      };
    })
  );

  return balances;
}

export async function getRecentMovements(limit = 10) {
  const db = await getDb();
  if (!db) return [];

  const recentIncomes = await db
    .select({
      id: incomes.id,
      date: incomes.date,
      type: sql<string>`'ingreso'`,
      bankName: banks.name,
      categoryName: incomeCategories.name,
      concept: incomes.concept,
      amount: incomes.amount,
    })
    .from(incomes)
    .leftJoin(banks, eq(incomes.bankId, banks.id))
    .leftJoin(incomeCategories, eq(incomes.categoryId, incomeCategories.id))
    .orderBy(desc(incomes.date))
    .limit(limit);

  const recentExpenses = await db
    .select({
      id: expenses.id,
      date: expenses.date,
      type: sql<string>`'egreso'`,
      bankName: banks.name,
      categoryName: expenseCategories.name,
      concept: expenses.concept,
      amount: expenses.amount,
    })
    .from(expenses)
    .leftJoin(banks, eq(expenses.bankId, banks.id))
    .leftJoin(expenseCategories, eq(expenses.categoryId, expenseCategories.id))
    .orderBy(desc(expenses.date))
    .limit(limit);

  // Merge and sort by date
  const all = [...recentIncomes, ...recentExpenses].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  return all.slice(0, limit);
}

export async function getReferralSources() {
  const db = await getDb();
  if (!db) return [];
  const [rows] = await db.execute(sql`SELECT * FROM referral_sources ORDER BY name`);
  return rows as unknown as any[];
}

export async function createReferralSource(name: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.execute(sql`INSERT INTO referral_sources (name) VALUES (${name})`);
  return (result[0] as any).insertId;
}

export async function deleteReferralSource(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.execute(sql`DELETE FROM referral_sources WHERE id = ${id}`);
}

// ─── Reporte de Clientes ─────────────────────────────────────────────────────

export async function getClientsReport(params: {
  startDate: Date;
  endDate: Date;
  referralSource?: string;
}) {
  const db = await getDb();
  if (!db) return { clients: [], total: 0 };

  const { startDate, endDate, referralSource } = params;

  const rows = await db.execute(sql`
    SELECT
      c.id,
      c.name,
      c.phone,
      c.phone2,
      c.email,
      c.referralSource,
      c.createdAt,
      COUNT(DISTINCT so.id) AS totalOrders,
      COUNT(DISTINCT cs.id) AS totalSales
    FROM clients c
    LEFT JOIN service_orders so ON so.clientId = c.id
    LEFT JOIN counter_sales cs ON cs.clientId = c.id
    WHERE c.createdAt >= ${startDate} AND c.createdAt <= ${endDate}
    ${referralSource ? sql`AND c.referralSource = ${referralSource}` : sql``}
    GROUP BY c.id, c.name, c.phone, c.phone2, c.email, c.referralSource, c.createdAt
    ORDER BY c.createdAt DESC
  `);

  const clients = (rows[0] as unknown as any[]) ?? [];
  return {
    clients,
    total: clients.length,
    byReferral: clients.reduce((acc: Record<string, number>, c: any) => {
      const key = c.referralSource || "Sin especificar";
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {}),
  };
}

// ─── Reporte de Pagos / Adeudos ──────────────────────────────────────────────

export async function getPaymentsReport(params: {
  startDate: Date;
  endDate: Date;
}) {
  const db = await getDb();
  if (!db) return { payments: [], totalAmount: 0 };

  const { startDate, endDate } = params;

  const rows = await db.execute(sql`
    SELECT
      op.id,
      op.orderId,
      so.folio,
      c.name AS clientName,
      c.phone AS clientPhone,
      op.amount,
      op.date,
      b.name AS bankName
    FROM order_payments op
    JOIN service_orders so ON so.id = op.orderId
    JOIN clients c ON c.id = so.clientId
    LEFT JOIN banks b ON b.id = op.bankId
    WHERE op.date >= ${startDate} AND op.date <= ${endDate}
    ORDER BY op.date DESC
  `);

  const payments = (rows[0] as unknown as any[]) ?? [];
  const totalAmount = payments.reduce((sum: number, p: any) => sum + (p.amount || 0), 0);

  return { payments, totalAmount };
}

export async function getDebtsReport(params: {
  startDate?: Date;
  endDate?: Date;
}) {
  const db = await getDb();
  if (!db) return { orders: [], totalDebt: 0 };

  // Órdenes que NO están completamente pagadas y NO están en estatus "Entregado"
  const rows = await db.execute(sql`
    SELECT
      so.id,
      so.folio,
      so.isWarranty,
      c.name AS clientName,
      c.phone AS clientPhone,
      so.createdAt,
      os.name AS statusName,
      COALESCE(SUM(oi.quantity * oi.unitPrice), 0) AS totalAmount,
      COALESCE(SUM(op.amount), 0) AS totalPaid
    FROM service_orders so
    JOIN clients c ON c.id = so.clientId
    LEFT JOIN order_statuses os ON os.id = so.statusId
    LEFT JOIN order_items oi ON oi.orderId = so.id
    LEFT JOIN order_payments op ON op.orderId = so.id
    WHERE so.noRepair = 0
      AND os.name NOT LIKE '%entregado%'
    GROUP BY so.id, so.folio, so.isWarranty, c.name, c.phone, so.createdAt, os.name
    HAVING totalAmount > totalPaid
    ORDER BY so.createdAt DESC
  `);

  const orders = (rows[0] as unknown as any[]) ?? [];
  const totalDebt = orders.reduce((sum: number, o: any) => sum + ((o.totalAmount || 0) - (o.totalPaid || 0)), 0);

  return { orders, totalDebt };
}

// ─── Reporte de Cotizaciones ─────────────────────────────────────────────────

export async function getQuotesReport(params: {
  startDate: Date;
  endDate: Date;
}) {
  const db = await getDb();
  if (!db) return {
    quotes: [],
    summary: { total: 0, authorizedCount: 0, unauthorizedCount: 0, authorizedAmount: 0, unauthorizedAmount: 0, authorizationRate: 0 },
  };

  const rows = await db.execute(sql`
    SELECT
      q.id,
      q.folio,
      q.status,
      COALESCE(item_totals.totalAmount, 0) AS totalAmount,
      q.createdAt,
      q.sourceOrderId,
      q.convertedOrderId,
      c.name AS clientName,
      c.phone AS clientPhone,
      so.folio AS sourceOrderFolio,
      converted.folio AS convertedOrderFolio
    FROM quotes q
    JOIN clients c ON c.id = q.clientId
    LEFT JOIN (
      SELECT quoteId, SUM(quantity * unitPrice) AS totalAmount
      FROM quote_items
      GROUP BY quoteId
    ) item_totals ON item_totals.quoteId = q.id
    LEFT JOIN service_orders so ON so.id = q.sourceOrderId
    LEFT JOIN service_orders converted ON converted.id = q.convertedOrderId
    WHERE q.createdAt >= ${params.startDate} AND q.createdAt <= ${params.endDate}
    ORDER BY q.createdAt DESC
  `);

  const quotes = ((rows[0] as unknown as any[]) ?? []).map((quote) => ({
    ...quote,
    totalAmount: Number(quote.totalAmount || 0),
  }));
  const authorized = quotes.filter((quote) => quote.status === "converted");
  const unauthorized = quotes.filter((quote) => quote.status !== "converted");
  const authorizedAmount = authorized.reduce((sum, quote) => sum + quote.totalAmount, 0);
  const unauthorizedAmount = unauthorized.reduce((sum, quote) => sum + quote.totalAmount, 0);

  return {
    quotes,
    summary: {
      total: quotes.length,
      authorizedCount: authorized.length,
      unauthorizedCount: unauthorized.length,
      authorizedAmount,
      unauthorizedAmount,
      authorizationRate: quotes.length > 0 ? Math.round((authorized.length / quotes.length) * 100) : 0,
    },
  };
}

// ─── Datos para Gráficas (tendencias diarias por mes) ────────────────────────

export async function getChartsDataByYear(params: { year: number }) {
  const db = await getDb();
  if (!db) return { months: [] };

  const { year } = params;
  const MONTH_NAMES = ["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];

  // Ventas totales por mes
  const orderTotalsRows = await db.execute(sql`
    SELECT
      MONTH(so.createdAt) AS month,
      COALESCE(SUM(oi.quantity * oi.unitPrice), 0) AS totalAmount
    FROM service_orders so
    LEFT JOIN order_items oi ON oi.orderId = so.id
    WHERE YEAR(so.createdAt) = ${year} AND so.isWarranty = 0
    GROUP BY MONTH(so.createdAt)
    ORDER BY month
  `);

  // Cobrado por mes (pagos de órdenes)
  const paidOrderRows = await db.execute(sql`
    SELECT MONTH(op.date) AS month, COALESCE(SUM(op.amount), 0) AS paidAmount
    FROM order_payments op
    WHERE YEAR(op.date) = ${year}
    GROUP BY MONTH(op.date)
    ORDER BY month
  `);

  // Cobrado por mes (ventas de mostrador)
  const paidSaleRows = await db.execute(sql`
    SELECT MONTH(sp.date) AS month, COALESCE(SUM(sp.amount), 0) AS paidAmount
    FROM counter_sale_payments sp
    WHERE YEAR(sp.date) = ${year}
    GROUP BY MONTH(sp.date)
    ORDER BY month
  `);

  // Equipos ingresados por mes
  const ordersCountRows = await db.execute(sql`
    SELECT MONTH(createdAt) AS month, COUNT(*) AS count
    FROM service_orders
    WHERE YEAR(createdAt) = ${year} AND isWarranty = 0
    GROUP BY MONTH(createdAt)
    ORDER BY month
  `);

  // Construir mapa de 12 meses
  const monthMap: Record<number, any> = {};
  for (let m = 1; m <= 12; m++) {
    monthMap[m] = { month: m, label: MONTH_NAMES[m - 1], totalAmount: 0, paidAmount: 0, ordersCount: 0 };
  }

  for (const row of (orderTotalsRows[0] as unknown as any[])) {
    const m = Number(row.month);
    if (monthMap[m]) monthMap[m].totalAmount = Number(row.totalAmount);
  }
  for (const row of (paidOrderRows[0] as unknown as any[])) {
    const m = Number(row.month);
    if (monthMap[m]) monthMap[m].paidAmount = (monthMap[m].paidAmount || 0) + Number(row.paidAmount);
  }
  for (const row of (paidSaleRows[0] as unknown as any[])) {
    const m = Number(row.month);
    if (monthMap[m]) monthMap[m].paidAmount = (monthMap[m].paidAmount || 0) + Number(row.paidAmount);
  }
  for (const row of (ordersCountRows[0] as unknown as any[])) {
    const m = Number(row.month);
    if (monthMap[m]) monthMap[m].ordersCount = Number(row.count);
  }

  const months = Object.values(monthMap).map((m: any) => ({
    ...m,
    avgTicket: m.ordersCount > 0 ? Math.round(m.totalAmount / m.ordersCount) : 0,
  }));

  return { months };
}

export async function getChartsData(params: { year: number; month: number }) {
  const db = await getDb();
  if (!db) return { days: [] };

  const { year, month } = params;
  // Usamos YEAR/MONTH directamente en SQL para evitar problemas de zona horaria
  // Ventas totales diarias (suma de partidas de órdenes de servicio creadas ese día)
  const orderTotalsRows = await db.execute(sql`
    SELECT
      DATE(so.createdAt) AS day,
      COALESCE(SUM(oi.quantity * oi.unitPrice), 0) AS totalAmount
    FROM service_orders so
    LEFT JOIN order_items oi ON oi.orderId = so.id
    WHERE YEAR(so.createdAt) = ${year} AND MONTH(so.createdAt) = ${month}
      AND so.isWarranty = 0
    GROUP BY DATE(so.createdAt)
    ORDER BY day
  `);

  // Ventas pagadas diarias (pagos recibidos ese día)
  const paidRows = await db.execute(sql`
    SELECT
      DATE(op.date) AS day,
      COALESCE(SUM(op.amount), 0) AS paidAmount
    FROM order_payments op
    WHERE YEAR(op.date) = ${year} AND MONTH(op.date) = ${month}
    GROUP BY DATE(op.date)
    ORDER BY day
  `);

  // Ventas de mostrador pagadas diarias
  const salesPaidRows = await db.execute(sql`
    SELECT
      DATE(sp.date) AS day,
      COALESCE(SUM(sp.amount), 0) AS paidAmount
    FROM counter_sale_payments sp
    WHERE YEAR(sp.date) = ${year} AND MONTH(sp.date) = ${month}
    GROUP BY DATE(sp.date)
    ORDER BY day
  `);

  // Equipos ingresados por día
  const ordersCountRows = await db.execute(sql`
    SELECT
      DATE(createdAt) AS day,
      COUNT(*) AS count
    FROM service_orders
    WHERE YEAR(createdAt) = ${year} AND MONTH(createdAt) = ${month}
      AND isWarranty = 0
    GROUP BY DATE(createdAt)
    ORDER BY day
  `);

  // Construir mapa de días del mes
  const daysInMonth = new Date(year, month, 0).getDate();
  const dayMap: Record<string, any> = {};
  for (let d = 1; d <= daysInMonth; d++) {
    const key = `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    dayMap[key] = { day: key, totalAmount: 0, paidAmount: 0, ordersCount: 0 };
  }

  for (const row of (orderTotalsRows[0] as unknown as any[])) {
    const key = String(row.day).split("T")[0];
    if (dayMap[key]) dayMap[key].totalAmount = Number(row.totalAmount);
  }
  for (const row of (paidRows[0] as unknown as any[])) {
    const key = String(row.day).split("T")[0];
    if (dayMap[key]) dayMap[key].paidAmount = (dayMap[key].paidAmount || 0) + Number(row.paidAmount);
  }
  for (const row of (salesPaidRows[0] as unknown as any[])) {
    const key = String(row.day).split("T")[0];
    if (dayMap[key]) dayMap[key].paidAmount = (dayMap[key].paidAmount || 0) + Number(row.paidAmount);
  }
  for (const row of (ordersCountRows[0] as unknown as any[])) {
    const key = String(row.day).split("T")[0];
    if (dayMap[key]) dayMap[key].ordersCount = Number(row.count);
  }

  const days = Object.values(dayMap).map((d: any) => ({
    ...d,
    // ticket promedio = totalAmount / ordersCount (en centavos, mostrar en pesos)
    avgTicket: d.ordersCount > 0 ? Math.round(d.totalAmount / d.ordersCount) : 0,
  }));

  return { days };
}

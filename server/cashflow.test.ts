import { describe, expect, it, vi } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// Mock the cashflow module
vi.mock("./cashflow", () => ({
  getBanks: vi.fn().mockResolvedValue([
    { id: 1, name: "Banco Principal", createdAt: new Date() },
    { id: 2, name: "Efectivo", createdAt: new Date() },
  ]),
  createBank: vi.fn().mockResolvedValue(3),
  deleteBank: vi.fn().mockResolvedValue(undefined),
  getIncomeCategories: vi.fn().mockResolvedValue([]),
  createIncomeCategory: vi.fn().mockResolvedValue(1),
  deleteIncomeCategory: vi.fn().mockResolvedValue(undefined),
  getExpenseCategories: vi.fn().mockResolvedValue([]),
  createExpenseCategory: vi.fn().mockResolvedValue(1),
  deleteExpenseCategory: vi.fn().mockResolvedValue(undefined),
  getPaymentTypes: vi.fn().mockResolvedValue([]),
  createPaymentType: vi.fn().mockResolvedValue(1),
  deletePaymentType: vi.fn().mockResolvedValue(undefined),
  getIncomes: vi.fn().mockResolvedValue([]),
  createIncome: vi.fn().mockResolvedValue(1),
  deleteIncome: vi.fn().mockResolvedValue(undefined),
  getExpenses: vi.fn().mockResolvedValue([]),
  createExpense: vi.fn().mockResolvedValue(1),
  deleteExpense: vi.fn().mockResolvedValue(undefined),
  getCashflowSummary: vi.fn().mockResolvedValue({
    totalIncome: 50000,
    totalExpense: 30000,
    netFlow: 20000,
    accumulatedBalance: 100000,
  }),
  getBankBalances: vi.fn().mockResolvedValue([
    { bankName: "Banco Principal", monthIncome: 30000, monthExpense: 20000, accumulatedBalance: 70000 },
    { bankName: "Efectivo", monthIncome: 20000, monthExpense: 10000, accumulatedBalance: 30000 },
  ]),
  getRecentMovements: vi.fn().mockResolvedValue([]),
  updateIncome: vi.fn().mockResolvedValue(undefined),
  updateExpense: vi.fn().mockResolvedValue(undefined),
  getFilteredReport: vi.fn().mockResolvedValue({ movements: [], totalAmount: 0 }),
  getQuotesReport: vi.fn().mockResolvedValue({
    quotes: [{ id: 1, folio: "CT-0001", status: "converted", totalAmount: 150000 }],
    summary: { total: 1, authorizedCount: 1, unauthorizedCount: 0, authorizedAmount: 150000, unauthorizedAmount: 0, authorizationRate: 100 },
  }),
}));

// Mock the db module
vi.mock("./db", () => ({
  getSystemRecords: vi.fn().mockResolvedValue({ records: [], total: 0 }),
  getSystemRecordById: vi.fn().mockResolvedValue(undefined),
  createSystemRecord: vi.fn().mockResolvedValue(1),
  updateSystemRecord: vi.fn().mockResolvedValue(undefined),
  deleteSystemRecord: vi.fn().mockResolvedValue(undefined),
  logActivity: vi.fn().mockResolvedValue(undefined),
  getActivityLog: vi.fn().mockResolvedValue({ entries: [], total: 0 }),
  getDashboardStats: vi.fn().mockResolvedValue({
    totalUsers: 1, totalRecords: 0, activeRecords: 0, recentActivity: 0,
  }),
  upsertUser: vi.fn(),
  getUserByOpenId: vi.fn(),
}));

function createAuthContext(): TrpcContext {
  return {
    user: {
      id: 1,
      openId: "test-user-123",
      email: "test@example.com",
      name: "Test User",
      loginMethod: "manus",
      role: "admin",
      status: "approved",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

function createUnauthContext(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: vi.fn() } as unknown as TrpcContext["res"],
  };
}

describe("catalogs.banks", () => {
  it("lists banks for authenticated user", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    const result = await caller.catalogs.banks.list();
    expect(result).toHaveLength(2);
    expect(result[0].name).toBe("Banco Principal");
  });

  it("creates a bank", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    const result = await caller.catalogs.banks.create({ name: "BBVA" });
    expect(result).toEqual({ id: 3 });
  });

  it("rejects unauthenticated access", async () => {
    const caller = appRouter.createCaller(createUnauthContext());
    await expect(caller.catalogs.banks.list()).rejects.toThrow();
  });
});

describe("incomes", () => {
  it("lists incomes", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    const result = await caller.incomes.list({});
    expect(result).toEqual([]);
  });

  it("creates an income", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    const result = await caller.incomes.create({
      date: "2026-08-01",
      bankId: 1,
      categoryId: 1,
      paymentTypeId: 1,
      amount: 5000,
      concept: "Venta de servicio",
    });
    expect(result).toEqual({ id: 1 });
  });

  it("rejects invalid amount", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    await expect(
      caller.incomes.create({
        date: "2026-08-01",
        bankId: 1,
        categoryId: 1,
        paymentTypeId: 1,
        amount: 0,
        concept: "Test",
      })
    ).rejects.toThrow();
  });
});

describe("expenses", () => {
  it("lists expenses", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    const result = await caller.expenses.list({});
    expect(result).toEqual([]);
  });

  it("creates an expense", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    const result = await caller.expenses.create({
      date: "2026-08-01",
      bankId: 1,
      categoryId: 1,
      amount: 3000,
      concept: "Pago de servicio",
    });
    expect(result).toEqual({ id: 1 });
  });
});

describe("cashflow", () => {
  it("returns summary for a month", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    const result = await caller.cashflow.summary({
      startDate: "2026-08-01T00:00:00.000Z",
      endDate: "2026-08-31T23:59:59.000Z",
    });
    expect(result.totalIncome).toBe(50000);
    expect(result.totalExpense).toBe(30000);
    expect(result.netFlow).toBe(20000);
    expect(result.accumulatedBalance).toBe(100000);
  });

  it("returns bank balances", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    const result = await caller.cashflow.bankBalances({
      startDate: "2026-08-01T00:00:00.000Z",
      endDate: "2026-08-31T23:59:59.000Z",
    });
    expect(result).toHaveLength(2);
  });

  it("returns recent movements", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    const result = await caller.cashflow.recentMovements({ limit: 5 });
    expect(result).toEqual([]);
  });

  it("returns filtered report for income", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    const result = await caller.cashflow.report({
      startDate: "2026-08-01T00:00:00.000Z",
      endDate: "2026-08-31T23:59:59.000Z",
      type: "income",
      categoryIds: [1],
      bankIds: [1, 2],
    });
    expect(result).toHaveProperty("movements");
    expect(result).toHaveProperty("totalAmount");
  });

  it("returns filtered report for expense", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    const result = await caller.cashflow.report({
      startDate: "2026-08-01T00:00:00.000Z",
      endDate: "2026-08-31T23:59:59.000Z",
      type: "expense",
    });
    expect(result).toHaveProperty("movements");
    expect(result).toHaveProperty("totalAmount");
  });

  it("returns quotes report for a date range", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    const result = await caller.cashflow.quotesReport({
      startDate: "2026-08-01T00:00:00.000Z",
      endDate: "2026-08-31T23:59:59.000Z",
    });
    expect(result.summary).toMatchObject({ total: 1, authorizedCount: 1, authorizationRate: 100 });
    expect(result.quotes[0]).toMatchObject({ folio: "CT-0001", status: "converted" });
  });
});

describe("incomes.update", () => {
  it("updates an income", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    const result = await caller.incomes.update({
      id: 1,
      amount: 7500,
      concept: "Updated concept",
    });
    expect(result).toEqual({ success: true });
  });

  it("rejects unauthenticated access", async () => {
    const caller = appRouter.createCaller(createUnauthContext());
    await expect(
      caller.incomes.update({ id: 1, concept: "test" })
    ).rejects.toThrow();
  });
});

describe("expenses.update", () => {
  it("updates an expense", async () => {
    const caller = appRouter.createCaller(createAuthContext());
    const result = await caller.expenses.update({
      id: 1,
      amount: 5000,
      concept: "Updated expense",
    });
    expect(result).toEqual({ success: true });
  });

  it("rejects unauthenticated access", async () => {
    const caller = appRouter.createCaller(createUnauthContext());
    await expect(
      caller.expenses.update({ id: 1, concept: "test" })
    ).rejects.toThrow();
  });
});

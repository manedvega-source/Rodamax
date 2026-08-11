import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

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
    totalUsers: 5,
    totalRecords: 10,
    activeRecords: 7,
    recentActivity: 25,
  }),
  upsertUser: vi.fn(),
  getUserByOpenId: vi.fn(),
}));

function createAuthenticatedContext(): TrpcContext {
  return {
    user: {
      id: 1,
      openId: "test-user-123",
      email: "test@example.com",
      name: "Test User",
      loginMethod: "manus",
      role: "user",
      status: "approved",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

function createUnauthenticatedContext(): TrpcContext {
  return {
    user: null,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

describe("dashboard.stats", () => {
  it("returns stats for authenticated user", async () => {
    const ctx = createAuthenticatedContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.dashboard.stats();

    expect(result).toEqual({
      totalUsers: 5,
      totalRecords: 10,
      activeRecords: 7,
      recentActivity: 25,
    });
  });

  it("rejects unauthenticated users", async () => {
    const ctx = createUnauthenticatedContext();
    const caller = appRouter.createCaller(ctx);

    await expect(caller.dashboard.stats()).rejects.toThrow();
  });
});

describe("records.list", () => {
  it("returns records for authenticated user", async () => {
    const ctx = createAuthenticatedContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.records.list({});

    expect(result).toEqual({ records: [], total: 0 });
  });

  it("rejects unauthenticated users", async () => {
    const ctx = createUnauthenticatedContext();
    const caller = appRouter.createCaller(ctx);

    await expect(caller.records.list({})).rejects.toThrow();
  });
});

describe("records.create", () => {
  it("creates a record for authenticated user", async () => {
    const ctx = createAuthenticatedContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.records.create({
      title: "Test Record",
      description: "A test record",
      category: "general",
      status: "active",
      priority: "medium",
    });

    expect(result).toEqual({ id: 1 });
  });

  it("rejects empty title", async () => {
    const ctx = createAuthenticatedContext();
    const caller = appRouter.createCaller(ctx);

    await expect(
      caller.records.create({
        title: "",
        description: "A test record",
      })
    ).rejects.toThrow();
  });
});

describe("records.delete", () => {
  it("deletes a record for authenticated user", async () => {
    const ctx = createAuthenticatedContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.records.delete({ id: 1 });

    expect(result).toEqual({ success: true });
  });
});

describe("activity.list", () => {
  it("returns activity log for authenticated user", async () => {
    const ctx = createAuthenticatedContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.activity.list({});

    expect(result).toEqual({ entries: [], total: 0 });
  });
});

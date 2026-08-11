import { eq, desc, sql, and, like, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, systemRecords, InsertSystemRecord, activityLog, InsertActivityLogEntry } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
      values.status = 'approved';
      updateSet.status = 'approved';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// TODO: add feature queries here as your schema grows.

// ─── System Records ─────────────────────────────────────────────────────────

export async function getSystemRecords(options?: {
  status?: string;
  category?: string;
  search?: string;
  limit?: number;
  offset?: number;
}) {
  const db = await getDb();
  if (!db) return { records: [], total: 0 };

  const conditions = [];
  if (options?.status) {
    conditions.push(eq(systemRecords.status, options.status as any));
  }
  if (options?.category) {
    conditions.push(eq(systemRecords.category, options.category));
  }
  if (options?.search) {
    conditions.push(like(systemRecords.title, `%${options.search}%`));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [records, countResult] = await Promise.all([
    db
      .select()
      .from(systemRecords)
      .where(whereClause)
      .orderBy(desc(systemRecords.createdAt))
      .limit(options?.limit ?? 20)
      .offset(options?.offset ?? 0),
    db
      .select({ count: sql<number>`count(*)` })
      .from(systemRecords)
      .where(whereClause),
  ]);

  return { records, total: countResult[0]?.count ?? 0 };
}

export async function getSystemRecordById(id: number) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(systemRecords).where(eq(systemRecords.id, id)).limit(1);
  return result[0];
}

export async function createSystemRecord(record: Omit<InsertSystemRecord, "id" | "createdAt" | "updatedAt">) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(systemRecords).values(record);
  return result[0].insertId;
}

export async function updateSystemRecord(id: number, data: Partial<InsertSystemRecord>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.update(systemRecords).set(data).where(eq(systemRecords.id, id));
}

export async function deleteSystemRecord(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.delete(systemRecords).where(eq(systemRecords.id, id));
}

// ─── Activity Log ────────────────────────────────────────────────────────────

export async function logActivity(entry: Omit<InsertActivityLogEntry, "id" | "createdAt">) {
  const db = await getDb();
  if (!db) return;

  await db.insert(activityLog).values(entry);
}

export async function getActivityLog(options?: {
  userId?: number;
  limit?: number;
  offset?: number;
}) {
  const db = await getDb();
  if (!db) return { entries: [], total: 0 };

  const whereClause = options?.userId ? eq(activityLog.userId, options.userId) : undefined;

  const [entries, countResult] = await Promise.all([
    db
      .select({
        id: activityLog.id,
        userId: activityLog.userId,
        action: activityLog.action,
        entityType: activityLog.entityType,
        entityId: activityLog.entityId,
        details: activityLog.details,
        ipAddress: activityLog.ipAddress,
        createdAt: activityLog.createdAt,
        userName: users.name,
      })
      .from(activityLog)
      .leftJoin(users, eq(activityLog.userId, users.id))
      .where(whereClause)
      .orderBy(desc(activityLog.createdAt))
      .limit(options?.limit ?? 50)
      .offset(options?.offset ?? 0),
    db
      .select({ count: sql<number>`count(*)` })
      .from(activityLog)
      .where(whereClause),
  ]);

  return { entries, total: countResult[0]?.count ?? 0 };
}

// ─── Dashboard Stats ─────────────────────────────────────────────────────────

export async function getDashboardStats() {
  const db = await getDb();
  if (!db) return { totalUsers: 0, totalRecords: 0, activeRecords: 0, recentActivity: 0 };

  const [usersCount, recordsCount, activeCount, activityCount] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(users),
    db.select({ count: sql<number>`count(*)` }).from(systemRecords),
    db.select({ count: sql<number>`count(*)` }).from(systemRecords).where(eq(systemRecords.status, "active")),
    db.select({ count: sql<number>`count(*)` }).from(activityLog),
  ]);

  return {
    totalUsers: usersCount[0]?.count ?? 0,
    totalRecords: recordsCount[0]?.count ?? 0,
    activeRecords: activeCount[0]?.count ?? 0,
    recentActivity: activityCount[0]?.count ?? 0,
  };
}

// ─── User Management (Admin) ────────────────────────────────────────────────

export async function getAllUsers() {
  const db = await getDb();
  if (!db) return [];

  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      status: users.status,
      lastSignedIn: users.lastSignedIn,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(desc(users.createdAt));
}

export async function updateUserStatus(id: number, status: "approved" | "pending" | "blocked") {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(users).set({ status }).where(eq(users.id, id));
}

export async function updateUserRole(id: number, role: "user" | "admin" | "mostrador" | "tecnico") {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(users).set({ role }).where(eq(users.id, id));
}

export async function deleteUser(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(users).where(eq(users.id, id));
}

import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, bigint, json } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin", "mostrador", "tecnico"]).default("user").notNull(),
  status: mysqlEnum("status", ["approved", "pending", "blocked"]).default("pending").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * System records - registros principales del sistema ibrist.
 * Pueden representar entidades, recursos o elementos gestionados.
 */
export const systemRecords = mysqlTable("system_records", {
  id: int("id").autoincrement().primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  category: varchar("category", { length: 100 }).notNull().default("general"),
  status: mysqlEnum("status", ["active", "inactive", "archived"]).default("active").notNull(),
  priority: mysqlEnum("priority", ["low", "medium", "high", "critical"]).default("medium").notNull(),
  metadata: json("metadata"),
  createdBy: int("createdBy").notNull(),
  updatedBy: int("updatedBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type SystemRecord = typeof systemRecords.$inferSelect;
export type InsertSystemRecord = typeof systemRecords.$inferInsert;

/**
 * Activity log - registro de actividad del sistema.
 * Rastrea acciones realizadas por los usuarios.
 */
export const activityLog = mysqlTable("activity_log", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  action: varchar("action", { length: 100 }).notNull(),
  entityType: varchar("entityType", { length: 50 }),
  entityId: int("entityId"),
  details: text("details"),
  ipAddress: varchar("ipAddress", { length: 45 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ActivityLogEntry = typeof activityLog.$inferSelect;
export type InsertActivityLogEntry = typeof activityLog.$inferInsert;

// ─── Flujo Financiero ────────────────────────────────────────────────────────

/**
 * Bancos / Cuentas - catálogo de cuentas bancarias o efectivo.
 */
export const banks = mysqlTable("banks", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Bank = typeof banks.$inferSelect;
export type InsertBank = typeof banks.$inferInsert;

/**
 * Categorías de Ingreso
 */
export const incomeCategories = mysqlTable("income_categories", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type IncomeCategory = typeof incomeCategories.$inferSelect;
export type InsertIncomeCategory = typeof incomeCategories.$inferInsert;

/**
 * Categorías de Egreso
 */
export const expenseCategories = mysqlTable("expense_categories", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ExpenseCategory = typeof expenseCategories.$inferSelect;
export type InsertExpenseCategory = typeof expenseCategories.$inferInsert;

/**
 * Tipos de Cobro (para ingresos)
 */
export const paymentTypes = mysqlTable("payment_types", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type PaymentType = typeof paymentTypes.$inferSelect;
export type InsertPaymentType = typeof paymentTypes.$inferInsert;

/**
 * Ingresos - registros de entradas de dinero.
 */
export const incomes = mysqlTable("incomes", {
  id: int("id").autoincrement().primaryKey(),
  date: timestamp("date").notNull(),
  bankId: int("bankId").notNull(),
  categoryId: int("categoryId").notNull(),
  paymentTypeId: int("paymentTypeId").notNull(),
  amount: int("amount").notNull(), // stored in cents
  concept: varchar("concept", { length: 255 }).notNull(),
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Income = typeof incomes.$inferSelect;
export type InsertIncome = typeof incomes.$inferInsert;

/**
 * Egresos - registros de salidas de dinero.
 */
export const expenses = mysqlTable("expenses", {
  id: int("id").autoincrement().primaryKey(),
  date: timestamp("date").notNull(),
  bankId: int("bankId").notNull(),
  categoryId: int("categoryId").notNull(),
  amount: int("amount").notNull(), // stored in cents
  concept: varchar("concept", { length: 255 }).notNull(),
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Expense = typeof expenses.$inferSelect;
export type InsertExpense = typeof expenses.$inferInsert;

// ─── Sistema de Órdenes de Servicio ─────────────────────────────────────────

/**
 * Clientes del taller
 */
export const clients = mysqlTable("clients", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 20 }).notNull(),
  phone2: varchar("phone2", { length: 20 }),
  contactMethod: varchar("contactMethod", { length: 50 }).notNull().default("Otro"),
  email: varchar("email", { length: 320 }),
  address: text("address"),
  notes: text("notes"),
  referralSource: varchar("referralSource", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Client = typeof clients.$inferSelect;
export type InsertClient = typeof clients.$inferInsert;

/**
 * Catálogo de tipos de equipo
 */
export const deviceTypes = mysqlTable("device_types", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type DeviceType = typeof deviceTypes.$inferSelect;

/**
 * Modelos de equipo vinculados a un tipo
 */
export const deviceModels = mysqlTable("device_models", {
  id: int("id").autoincrement().primaryKey(),
  deviceTypeId: int("deviceTypeId").notNull(),
  name: varchar("name", { length: 150 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type DeviceModel = typeof deviceModels.$inferSelect;

/**
 * Catálogo de fallas comunes
 */
export const faultTypes = mysqlTable("fault_types", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 150 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type FaultType = typeof faultTypes.$inferSelect;

/**
 * Catálogo de estados de orden (editable por admin)
 */
export const orderStatuses = mysqlTable("order_statuses", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  color: varchar("color", { length: 20 }).default("#6b7280"),
  sortOrder: int("sortOrder").default(0).notNull(),
  isDefault: int("isDefault").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type OrderStatus = typeof orderStatuses.$inferSelect;

/**
 * Catálogo de calidades (Original, Premium, etc.)
 */
export const serviceQualities = mysqlTable("service_qualities", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ServiceQuality = typeof serviceQualities.$inferSelect;

/**
 * Catálogo de nombres de servicio (Reemplazo de display, Reemplazo de batería, etc.)
 */
export const serviceNames = mysqlTable("service_names", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ServiceName = typeof serviceNames.$inferSelect;

/**
 * Catálogo de servicios del taller (vinculado a tipo, modelo, calidad y nombre de servicio)
 */
export const catalogServices = mysqlTable("catalog_services", {
  id: int("id").autoincrement().primaryKey(),
  serviceNameId: int("serviceNameId").notNull(), // FK a service_names
  deviceTypeId: int("deviceTypeId").notNull(), // FK a device_types
  deviceModelId: int("deviceModelId").notNull(), // FK a device_models
  qualityId: int("qualityId").notNull(), // FK a service_qualities
  description: text("description"), // campo libre
  price: int("price").notNull(), // stored in cents
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type CatalogService = typeof catalogServices.$inferSelect;

/**
 * Catálogo de productos del taller
 */
export const catalogProducts = mysqlTable("catalog_products", {
  id: int("id").autoincrement().primaryKey(),
  productNameId: int("productNameId").notNull(),
  description: text("description"),
  price: int("price").notNull(), // stored in cents
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type CatalogProduct = typeof catalogProducts.$inferSelect;

/**
 * Catálogo de nombres de producto (editable por admin)
 */
export const productNames = mysqlTable("product_names", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

/**
 * Catálogo de diagnósticos (ligado a tipo de equipo)
 */
export const catalogDiagnostics = mysqlTable("catalog_diagnostics", {
  id: int("id").autoincrement().primaryKey(),
  deviceTypeId: int("deviceTypeId").notNull(),
  price: int("price").notNull(), // stored in cents
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type CatalogDiagnostic = typeof catalogDiagnostics.$inferSelect;

/**
 * Catálogo de paquetes (para Macbook e iMac)
 */
export const catalogPackages = mysqlTable("catalog_packages", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  price: int("price").notNull().default(0), // stored in cents
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type CatalogPackage = typeof catalogPackages.$inferSelect;

/**
 * Equipos / Dispositivos del cliente
 */
export const devices = mysqlTable("devices", {
  id: int("id").autoincrement().primaryKey(),
  clientId: int("clientId").notNull(),
  deviceTypeId: int("deviceTypeId"),
  model: varchar("model", { length: 150 }),
  serial: varchar("serial", { length: 100 }),
  color: varchar("color", { length: 50 }),
  passcode: varchar("passcode", { length: 100 }),
  physicalCondition: text("physicalCondition"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Device = typeof devices.$inferSelect;
export type InsertDevice = typeof devices.$inferInsert;

/**
 * Órdenes de servicio
 */
export const serviceOrders = mysqlTable("service_orders", {
  id: int("id").autoincrement().primaryKey(),
  folio: varchar("folio", { length: 20 }).notNull().unique(),
  clientId: int("clientId").notNull(),
  deviceId: int("deviceId").notNull(),
  statusId: int("statusId").notNull(),
  faultDescription: text("faultDescription").notNull(),
  notes: text("notes"),
  isWarranty: int("isWarranty").default(0).notNull(),
  parentOrderId: int("parentOrderId"),
  noRepair: int("noRepair").default(0).notNull(),
  isAuthorized: int("isAuthorized").default(0).notNull(),
  authorizedAt: timestamp("authorizedAt"),
  /** Plazo total de la orden; no aplica mientras un diagnóstico esté pendiente. */
  businessDays: int("businessDays"),
  /** Fecha estimada calculada a partir del plazo global de la orden. */
  deliveryDate: timestamp("deliveryDate"),
  isQuoted: int("isQuoted").default(0).notNull(),
  quotedAt: timestamp("quotedAt"),
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ServiceOrder = typeof serviceOrders.$inferSelect;
export type InsertServiceOrder = typeof serviceOrders.$inferInsert;

/**
 * Partidas de una orden de servicio
 */
export const orderItems = mysqlTable("order_items", {
  id: int("id").autoincrement().primaryKey(),
  orderId: int("orderId").notNull(),
  itemType: varchar("itemType", { length: 20 }), // 'service' | 'product' | null (manual)
  catalogItemId: int("catalogItemId"), // FK to catalog_services or catalog_products depending on itemType
  concept: varchar("concept", { length: 255 }).notNull(),
  quantity: int("quantity").notNull().default(1),
  unitPrice: int("unitPrice").notNull(), // stored in cents
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type OrderItem = typeof orderItems.$inferSelect;
export type InsertOrderItem = typeof orderItems.$inferInsert;

/**
 * Cotizaciones. Conservan su folio CT- incluso después de convertirse en una
 * orden, por lo que la conversión queda trazable y no altera el documento base.
 */
export const quotes = mysqlTable("quotes", {
  id: int("id").autoincrement().primaryKey(),
  folio: varchar("folio", { length: 20 }).notNull().unique(),
  clientId: int("clientId").notNull(),
  deviceId: int("deviceId").notNull(),
  /** Orden de diagnóstico desde la que nació esta cotización, si aplica. */
  sourceOrderId: int("sourceOrderId"),
  faultDescription: text("faultDescription").notNull(),
  notes: text("notes"),
  status: varchar("status", { length: 20 }).notNull().default("pending"), // pending | converted | cancelled
  convertedOrderId: int("convertedOrderId"),
  convertedAt: timestamp("convertedAt"),
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Quote = typeof quotes.$inferSelect;
export type InsertQuote = typeof quotes.$inferInsert;

/** Partidas propuestas en una cotización; no generan inventario ni movimientos. */
export const quoteItems = mysqlTable("quote_items", {
  id: int("id").autoincrement().primaryKey(),
  quoteId: int("quoteId").notNull(),
  itemType: varchar("itemType", { length: 20 }),
  catalogItemId: int("catalogItemId"),
  concept: varchar("concept", { length: 255 }).notNull(),
  quantity: int("quantity").notNull().default(1),
  unitPrice: int("unitPrice").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type QuoteItem = typeof quoteItems.$inferSelect;
export type InsertQuoteItem = typeof quoteItems.$inferInsert;

/**
 * Pagos de una orden de servicio (ligados al flujo financiero)
 */
export const orderPayments = mysqlTable("order_payments", {
  id: int("id").autoincrement().primaryKey(),
  orderId: int("orderId").notNull(),
  amount: int("amount").notNull(), // stored in cents
  bankId: int("bankId").notNull(),
  date: timestamp("date").notNull(),
  incomeId: int("incomeId"), // referencia al ingreso auto-generado en flujo financiero
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type OrderPayment = typeof orderPayments.$inferSelect;
export type InsertOrderPayment = typeof orderPayments.$inferInsert;

// ===== STOCK & COUNTER SALES =====

export const stockCategories = mysqlTable("stock_categories", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const suppliers = mysqlTable("suppliers", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const stockProducts = mysqlTable("stock_products", {
  id: int("id").autoincrement().primaryKey(),
  description: varchar("description", { length: 500 }).notNull(),
  categoryId: int("categoryId"),
  supplierId: int("supplierId"),
  quantity: int("quantity").default(0).notNull(),
  cost: int("cost").default(0).notNull(),
  publicPrice: int("publicPrice").default(0).notNull(),
  partNumber: varchar("partNumber", { length: 100 }),
  model: varchar("model", { length: 200 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type StockProduct = typeof stockProducts.$inferSelect;

export const counterSales = mysqlTable("counter_sales", {
  id: int("id").autoincrement().primaryKey(),
  folio: varchar("folio", { length: 20 }).notNull(),
  clientId: int("clientId"),
  total: int("total").default(0).notNull(),
  createdBy: int("createdBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type CounterSale = typeof counterSales.$inferSelect;

export const counterSaleItems = mysqlTable("counter_sale_items", {
  id: int("id").autoincrement().primaryKey(),
  saleId: int("saleId").notNull(),
  stockProductId: int("stockProductId"),
  concept: varchar("concept", { length: 500 }).notNull(),
  quantity: int("quantity").default(1).notNull(),
  unitPrice: int("unitPrice").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const counterSalePayments = mysqlTable("counter_sale_payments", {
  id: int("id").autoincrement().primaryKey(),
  saleId: int("saleId").notNull(),
  amount: int("amount").notNull(),
  bankId: int("bankId").notNull(),
  date: timestamp("date").defaultNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

// ===== ORDER TICKETS (BITÁCORA) =====
export const orderTickets = mysqlTable("order_tickets", {
  id: int("id").autoincrement().primaryKey(),
  orderId: int("orderId").notNull(),
  message: text("message").notNull(),
  createdBy: int("createdBy").notNull(),
  createdByName: varchar("createdByName", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type OrderTicket = typeof orderTickets.$inferSelect;

export const orderPhotos = mysqlTable("order_photos", {
  id: int("id").autoincrement().primaryKey(),
  orderId: int("orderId").notNull(),
  url: text("url").notNull(),
  fileKey: varchar("fileKey", { length: 512 }).notNull(),
  caption: varchar("caption", { length: 255 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

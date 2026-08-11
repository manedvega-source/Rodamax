import { eq, like, desc, sql, and, gte, lte } from "drizzle-orm";
import { getDb } from "./db";
import { assertCanAddOrderItem, assertClientContact, assertDiagnosticAuthorizationItems, calculateEstimatedDeliveryDate, isPendingDiagnostic, type OrderItemType } from "./orderRules";
import {
  clients, InsertClient,
  devices, InsertDevice,
  deviceTypes, faultTypes, orderStatuses,
  serviceOrders, InsertServiceOrder,
  orderItems, InsertOrderItem,
  orderPayments, InsertOrderPayment,
  incomes,
  orderTickets,
  deviceModels,
  catalogServices,
  catalogProducts,
  serviceQualities,
  serviceNames,
  productNames,
  catalogDiagnostics,
  catalogPackages,
} from "../drizzle/schema";

// ─── Clients ────────────────────────────────────────────────────────────────

export async function getClients(search?: string) {
  const db = await getDb();
  if (!db) return [];

  const conditions = [];
  if (search) {
    conditions.push(
      sql`(${clients.name} LIKE ${`%${search}%`} OR ${clients.phone} LIKE ${`%${search}%`} OR ${clients.email} LIKE ${`%${search}%`})`
    );
  }

  return db
    .select()
    .from(clients)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(clients.createdAt));
}

export async function getClientById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(clients).where(eq(clients.id, id)).limit(1);
  return result[0];
}

export async function createClient(data: Omit<InsertClient, "id" | "createdAt" | "updatedAt">) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  assertClientContact(data.phone, data.contactMethod);
  const result = await db.insert(clients).values(data);
  return result[0].insertId;
}

export async function updateClient(id: number, data: Partial<InsertClient>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const current = await getClientById(id);
  if (!current) throw new Error("Cliente no encontrado");
  assertClientContact(data.phone ?? current.phone, data.contactMethod ?? current.contactMethod);
  await db.update(clients).set(data).where(eq(clients.id, id));
}

// ─── Devices ────────────────────────────────────────────────────────────────

export async function getDevicesByClient(clientId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(devices).where(eq(devices.clientId, clientId)).orderBy(desc(devices.createdAt));
}

export async function createDevice(data: Omit<InsertDevice, "id" | "createdAt">) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(devices).values(data);
  return result[0].insertId;
}

// ─── Catalogs (service orders) ──────────────────────────────────────────────

export async function getDeviceTypes() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(deviceTypes).orderBy(deviceTypes.name);
}

export async function createDeviceType(name: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(deviceTypes).values({ name });
  return result[0].insertId;
}

export async function deleteDeviceType(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(deviceTypes).where(eq(deviceTypes.id, id));
}

export async function getFaultTypes() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(faultTypes).orderBy(faultTypes.name);
}

export async function createFaultType(name: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(faultTypes).values({ name });
  return result[0].insertId;
}

export async function deleteFaultType(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(faultTypes).where(eq(faultTypes.id, id));
}

export async function getOrderStatuses() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(orderStatuses).orderBy(orderStatuses.sortOrder);
}

export async function createOrderStatus(name: string, color: string, sortOrder: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(orderStatuses).values({ name, color, sortOrder });
  return result[0].insertId;
}

export async function deleteOrderStatus(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  // Proteger estado default
  const status = await db.select().from(orderStatuses).where(eq(orderStatuses.id, id)).limit(1);
  if (status[0]?.isDefault) throw new Error("No se puede eliminar el estado por defecto");
  await db.delete(orderStatuses).where(eq(orderStatuses.id, id));
}

export async function updateOrderStatusOrder(items: { id: number; sortOrder: number }[]) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  for (const item of items) {
    await db.update(orderStatuses).set({ sortOrder: item.sortOrder }).where(eq(orderStatuses.id, item.id));
  }
  return { success: true };
}

// ─── Service Orders ─────────────────────────────────────────────────────────

export async function getNextFolio(): Promise<string> {
  const db = await getDb();
  if (!db) return "OS-0001";
  const result = await db
    .select({ maxNum: sql<number>`COALESCE(MAX(CAST(SUBSTRING(folio, 4) AS UNSIGNED)), 99)` })
    .from(serviceOrders);
  const next = Number(result[0]?.maxNum ?? 99) + 1;
  return `OS-${String(next).padStart(4, "0")}`;
}

export async function getServiceOrders(options?: {
  statusId?: number;
  search?: string;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  offset?: number;
  isWarranty?: boolean;
}) {
  const db = await getDb();
  if (!db) return { orders: [], total: 0 };

  const conditions = [];
  if (options?.statusId) {
    conditions.push(eq(serviceOrders.statusId, options.statusId));
  }
  if (options?.search) {
    conditions.push(
      sql`(${serviceOrders.folio} LIKE ${`%${options.search}%`} OR ${clients.name} LIKE ${`%${options.search}%`})`
    );
  }
  if (options?.isWarranty !== undefined) {
    conditions.push(eq(serviceOrders.isWarranty, options.isWarranty ? 1 : 0));
  }
  if (options?.startDate) conditions.push(gte(serviceOrders.createdAt, options.startDate));
  if (options?.endDate) conditions.push(lte(serviceOrders.createdAt, options.endDate));

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [orders, countResult] = await Promise.all([
    db
      .select({
        id: serviceOrders.id,
        folio: serviceOrders.folio,
        clientId: serviceOrders.clientId,
        clientName: clients.name,
        clientPhone: clients.phone,
        deviceId: serviceOrders.deviceId,
        deviceModel: devices.model,
        statusId: serviceOrders.statusId,
        statusName: orderStatuses.name,
        statusColor: orderStatuses.color,
        faultDescription: serviceOrders.faultDescription,
        notes: serviceOrders.notes,
        isWarranty: serviceOrders.isWarranty,
        noRepair: serviceOrders.noRepair,
        isAuthorized: serviceOrders.isAuthorized,
        businessDays: serviceOrders.businessDays,
        deliveryDate: serviceOrders.deliveryDate,
        isQuoted: serviceOrders.isQuoted,
        quotedAt: serviceOrders.quotedAt,
        createdAt: serviceOrders.createdAt,
        updatedAt: serviceOrders.updatedAt,
      })
      .from(serviceOrders)
      .leftJoin(clients, eq(serviceOrders.clientId, clients.id))
      .leftJoin(devices, eq(serviceOrders.deviceId, devices.id))
      .leftJoin(orderStatuses, eq(serviceOrders.statusId, orderStatuses.id))
      .where(whereClause)
      .orderBy(desc(serviceOrders.createdAt))
      .limit(options?.limit ?? 50)
      .offset(options?.offset ?? 0),
    db
      .select({ count: sql<number>`count(*)` })
      .from(serviceOrders)
      .leftJoin(clients, eq(serviceOrders.clientId, clients.id))
      .where(whereClause),
  ]);

  // Calculate totals for each order
  const orderIds = orders.map(o => o.id);
  let itemTotals: Record<number, number> = {};
  let paymentTotals: Record<number, number> = {};
  let itemsData: Array<{ orderId: number; itemType: string | null; quantity: number; unitPrice: number }> = [];

  if (orderIds.length > 0) {
    itemsData = await db.select({ orderId: orderItems.orderId, itemType: orderItems.itemType, quantity: orderItems.quantity, unitPrice: orderItems.unitPrice }).from(orderItems).where(sql`${orderItems.orderId} IN (${sql.raw(orderIds.join(","))})`);
    const paymentsData = await db.select({ orderId: orderPayments.orderId, amount: orderPayments.amount }).from(orderPayments).where(sql`${orderPayments.orderId} IN (${sql.raw(orderIds.join(","))})`);

    for (const item of itemsData) {
      itemTotals[item.orderId] = (itemTotals[item.orderId] || 0) + item.quantity * item.unitPrice;
    }
    for (const payment of paymentsData) {
      paymentTotals[payment.orderId] = (paymentTotals[payment.orderId] || 0) + payment.amount;
    }
  }

  const diagnosticOrderIds = new Set(itemsData.filter((item) => item.itemType === "diagnostic").map((item) => item.orderId));
  const ordersWithTotals = orders.map(o => ({
    ...o,
    totalAmount: itemTotals[o.id] || 0,
    totalPaid: paymentTotals[o.id] || 0,
    balance: (itemTotals[o.id] || 0) - (paymentTotals[o.id] || 0),
    hasPendingDiagnostic: isPendingDiagnostic(o.isAuthorized, diagnosticOrderIds.has(o.id)),
  }));

  return { orders: ordersWithTotals, total: countResult[0]?.count ?? 0 };
}

export async function getServiceOrderById(id: number) {
  const db = await getDb();
  if (!db) return null;

  const orderResult = await db
    .select({
      id: serviceOrders.id,
      folio: serviceOrders.folio,
      clientId: serviceOrders.clientId,
      clientName: clients.name,
      clientPhone: clients.phone,
      clientEmail: clients.email,
      deviceId: serviceOrders.deviceId,
      deviceModel: devices.model,
      deviceColor: devices.color,
      deviceSerial: devices.serial,
      devicePasscode: devices.passcode,
      devicePhysicalCondition: devices.physicalCondition,
      deviceTypeId: devices.deviceTypeId,
      statusId: serviceOrders.statusId,
      deviceTypeName: deviceTypes.name,
      statusName: orderStatuses.name,
      statusColor: orderStatuses.color,
      faultDescription: serviceOrders.faultDescription,
      notes: serviceOrders.notes,
      isWarranty: serviceOrders.isWarranty,
      parentOrderId: serviceOrders.parentOrderId,
      noRepair: serviceOrders.noRepair,
      isAuthorized: serviceOrders.isAuthorized,
      authorizedAt: serviceOrders.authorizedAt,
      businessDays: serviceOrders.businessDays,
      deliveryDate: serviceOrders.deliveryDate,
      isQuoted: serviceOrders.isQuoted,
      quotedAt: serviceOrders.quotedAt,
      createdBy: serviceOrders.createdBy,
      createdAt: serviceOrders.createdAt,
      updatedAt: serviceOrders.updatedAt,
    })
    .from(serviceOrders)
    .leftJoin(clients, eq(serviceOrders.clientId, clients.id))
    .leftJoin(devices, eq(serviceOrders.deviceId, devices.id))
    .leftJoin(deviceTypes, eq(devices.deviceTypeId, deviceTypes.id))
    .leftJoin(orderStatuses, eq(serviceOrders.statusId, orderStatuses.id))
    .where(eq(serviceOrders.id, id))
    .limit(1);

  if (!orderResult[0]) return null;

  const [items, payments] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, id)).orderBy(orderItems.createdAt),
    db.select().from(orderPayments).where(eq(orderPayments.orderId, id)).orderBy(desc(orderPayments.createdAt)),
  ]);

  const totalItems = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);

  return {
    ...orderResult[0],
    items,
    payments,
    totalAmount: totalItems,
    totalPaid,
    balance: totalItems - totalPaid,
  };
}

export async function createServiceOrder(data: {
  clientId: number;
  deviceId: number;
  faultDescription: string;
  notes?: string;
  createdBy: number;
  orderKind: "service" | "package" | "diagnostic";
  businessDays?: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const defaultStatus = await db.select({ id: orderStatuses.id })
    .from(orderStatuses)
    .where(eq(orderStatuses.isDefault, 1))
    .limit(1);
  if (!defaultStatus[0]) throw new Error("No se encontró el estatus inicial Equipo recibido");

  const isDiagnostic = data.orderKind === "diagnostic";
  if (!isDiagnostic && (!Number.isInteger(data.businessDays) || (data.businessDays ?? 0) <= 0)) {
    throw new Error("Los días hábiles son obligatorios para Servicio y Paquete");
  }

  const now = new Date();
  const folio = await getNextFolio();
  const result = await db.insert(serviceOrders).values({
    clientId: data.clientId,
    deviceId: data.deviceId,
    statusId: defaultStatus[0].id,
    faultDescription: data.faultDescription,
    notes: data.notes,
    createdBy: data.createdBy,
    folio,
    isAuthorized: isDiagnostic ? 0 : 1,
    authorizedAt: isDiagnostic ? null : now,
    businessDays: isDiagnostic ? null : data.businessDays,
    deliveryDate: isDiagnostic ? null : calculateEstimatedDeliveryDate(now, data.businessDays!),
  });
  return { id: result[0].insertId, folio };
}

export async function updateServiceOrderStatus(id: number, statusId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(serviceOrders).set({ statusId }).where(eq(serviceOrders.id, id));
}

export async function updateServiceOrderNotes(id: number, notes: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(serviceOrders).set({ notes }).where(eq(serviceOrders.id, id));
}

export async function updateServiceOrderFault(id: number, faultDescription: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(serviceOrders).set({ faultDescription }).where(eq(serviceOrders.id, id));
}

export async function updateOrderItem(id: number, data: { concept?: string; quantity?: number; unitPrice?: number }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(orderItems).set(data).where(eq(orderItems.id, id));
}

export async function updateCatalogServicePrice(serviceNameId: number, deviceTypeId: number, deviceModelId: number, qualityId: number, price: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(catalogServices).set({ price }).where(
    and(
      eq(catalogServices.serviceNameId, serviceNameId),
      eq(catalogServices.deviceTypeId, deviceTypeId),
      eq(catalogServices.deviceModelId, deviceModelId),
      eq(catalogServices.qualityId, qualityId),
    )
  );
}

// ─── Order Items ────────────────────────────────────────────────────────────

export async function addOrderItem(data: Omit<InsertOrderItem, "id" | "createdAt">) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const order = await db.select({ isAuthorized: serviceOrders.isAuthorized })
    .from(serviceOrders)
    .where(eq(serviceOrders.id, data.orderId))
    .limit(1);
  if (!order[0]) throw new Error("Orden no encontrada");

  const existingItems = await db.select({ itemType: orderItems.itemType })
    .from(orderItems)
    .where(eq(orderItems.orderId, data.orderId));
  assertCanAddOrderItem(Boolean(order[0].isAuthorized), existingItems.map((item) => item.itemType as OrderItemType), data.itemType as OrderItemType);

  const result = await db.insert(orderItems).values(data);
  return result[0].insertId;
}

export async function deleteOrderItem(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(orderItems).where(eq(orderItems.id, id));
}

// ─── Order Payments (linked to income flow) ─────────────────────────────────

export async function addOrderPayment(data: {
  orderId: number;
  amount: number;
  bankId: number;
  date: Date;
  createdBy: number;
  incomeCategoryId: number;
  paymentTypeId: number;
  folio: string;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // 1. Create income in financial flow
  const incomeResult = await db.insert(incomes).values({
    date: data.date,
    bankId: data.bankId,
    categoryId: data.incomeCategoryId,
    paymentTypeId: data.paymentTypeId,
    amount: data.amount,
    concept: `Pago orden ${data.folio}`,
    createdBy: data.createdBy,
  });

  const incomeId = incomeResult[0].insertId;

  // 2. Create payment record linked to the income
  const paymentResult = await db.insert(orderPayments).values({
    orderId: data.orderId,
    amount: data.amount,
    bankId: data.bankId,
    date: data.date,
    incomeId,
    createdBy: data.createdBy,
  });

  return { paymentId: paymentResult[0].insertId, incomeId };
}

export async function deleteOrderPayment(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // Get the payment to find linked income
  const payment = await db.select().from(orderPayments).where(eq(orderPayments.id, id)).limit(1);
  if (payment[0]?.incomeId) {
    await db.delete(incomes).where(eq(incomes.id, payment[0].incomeId));
  }
  await db.delete(orderPayments).where(eq(orderPayments.id, id));
}

// ─── Device Models ──────────────────────────────────────────────────────────

export async function getDeviceModelsByType(deviceTypeId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(deviceModels).where(eq(deviceModels.deviceTypeId, deviceTypeId)).orderBy(deviceModels.name);
}

export async function getAllDeviceModels() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(deviceModels).orderBy(deviceModels.deviceTypeId, deviceModels.name);
}

export async function createDeviceModel(deviceTypeId: number, name: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(deviceModels).values({ deviceTypeId, name });
  return result[0].insertId;
}

export async function deleteDeviceModel(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(deviceModels).where(eq(deviceModels.id, id));
}

// ─── Catalog Services ───────────────────────────────────────────────────────

export async function getServiceQualities() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(serviceQualities).orderBy(serviceQualities.name);
}

export async function createServiceQuality(name: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(serviceQualities).values({ name });
  return result[0].insertId;
}

export async function deleteServiceQuality(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(serviceQualities).where(eq(serviceQualities.id, id));
}

export async function getServiceNames() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(serviceNames).orderBy(serviceNames.name);
}

export async function createServiceName(name: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(serviceNames).values({ name });
  return result[0].insertId;
}

export async function deleteServiceName(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(serviceNames).where(eq(serviceNames.id, id));
}

export async function getCatalogServices(deviceTypeId?: number, deviceModelId?: number) {
  const db = await getDb();
  if (!db) return [];
  let query = db.select().from(catalogServices);
  const conditions = [];
  if (deviceTypeId) conditions.push(eq(catalogServices.deviceTypeId, deviceTypeId));
  if (deviceModelId) conditions.push(eq(catalogServices.deviceModelId, deviceModelId));
  if (conditions.length > 0) {
    query = query.where(and(...conditions)) as typeof query;
  }
  return query.orderBy(catalogServices.serviceNameId);
}

export async function createCatalogService(data: {
  serviceNameId: number;
  deviceTypeId: number;
  deviceModelId: number;
  qualityId: number;
  description?: string;
  price: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(catalogServices).values(data);
  return result[0].insertId;
}

export async function updateCatalogService(id: number, data: { description?: string; price?: number }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(catalogServices).set(data).where(eq(catalogServices.id, id));
}

export async function deleteCatalogService(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(catalogServices).where(eq(catalogServices.id, id));
}

export async function generateAllServiceCombinations() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const allNames = await db.select().from(serviceNames);
  const allQualities = await db.select().from(serviceQualities);
  const allModels = await db.select().from(deviceModels);

  // Get existing combinations to avoid duplicates
  const existing = await db.select().from(catalogServices);
  const existingKeys = new Set(
    existing.map(e => `${e.serviceNameId}-${e.deviceTypeId}-${e.deviceModelId}-${e.qualityId}`)
  );

  const newEntries: Array<{
    serviceNameId: number;
    deviceTypeId: number;
    deviceModelId: number;
    qualityId: number;
    price: number;
  }> = [];

  for (const name of allNames) {
    for (const quality of allQualities) {
      for (const model of allModels) {
        const key = `${name.id}-${model.deviceTypeId}-${model.id}-${quality.id}`;
        if (!existingKeys.has(key)) {
          newEntries.push({
            serviceNameId: name.id,
            deviceTypeId: model.deviceTypeId,
            deviceModelId: model.id,
            qualityId: quality.id,
            price: 0,
          });
        }
      }
    }
  }

  if (newEntries.length > 0) {
    // Insert in batches of 100
    for (let i = 0; i < newEntries.length; i += 100) {
      const batch = newEntries.slice(i, i + 100);
      await db.insert(catalogServices).values(batch);
    }
  }

  return { created: newEntries.length };
}

export async function getFullCatalogServicesForExport() {
  const db = await getDb();
  if (!db) return [];

  const [services, names, qualities, types, allModels] = await Promise.all([
    db.select().from(catalogServices),
    db.select().from(serviceNames),
    db.select().from(serviceQualities),
    db.select().from(deviceTypes),
    db.select().from(deviceModels),
  ]);

  return services.map(s => ({
    id: s.id,
    servicio: names.find(n => n.id === s.serviceNameId)?.name || "",
    tipo_equipo: types.find(t => t.id === s.deviceTypeId)?.name || "",
    modelo: allModels.find(m => m.id === s.deviceModelId)?.name || "",
    calidad: qualities.find(q => q.id === s.qualityId)?.name || "",
    descripcion: s.description || "",
    precio: (s.price / 100).toFixed(2),
  }));
}

export async function bulkUpdateCatalogServices(updates: Array<{ id: number; price: number; description?: string }>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  let updated = 0;
  for (const u of updates) {
    const setData: { price?: number; description?: string } = { price: u.price };
    if (u.description !== undefined) setData.description = u.description;
    await db.update(catalogServices).set(setData).where(eq(catalogServices.id, u.id));
    updated++;
  }
  return { updated };
}

export async function bulkImportCatalogServices(entries: Array<{
  serviceNameId: number;
  deviceTypeId: number;
  deviceModelId: number;
  qualityId: number;
  description?: string;
  price: number;
}>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  if (entries.length > 0) {
    for (let i = 0; i < entries.length; i += 100) {
      const batch = entries.slice(i, i + 100);
      await db.insert(catalogServices).values(batch);
    }
  }
  return { created: entries.length };
}

// ─── Catalog Products ───────────────────────────────────────────────────────

export async function getCatalogProducts() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(catalogProducts).orderBy(catalogProducts.productNameId);
}

export async function createCatalogProduct(productNameId: number, price: number, description?: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(catalogProducts).values({ productNameId, price, description: description || null });
  return result[0].insertId;
}

export async function updateCatalogProduct(id: number, data: { productNameId?: number; price?: number; description?: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(catalogProducts).set(data).where(eq(catalogProducts.id, id));
}

export async function deleteCatalogProduct(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(catalogProducts).where(eq(catalogProducts.id, id));
}

// ─── Product Names ──────────────────────────────────────────────────────────

export async function getProductNames() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(productNames).orderBy(productNames.name);
}

export async function createProductName(name: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(productNames).values({ name });
  return result[0].insertId;
}

export async function deleteProductName(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(productNames).where(eq(productNames.id, id));
}

// ─── Catalog Diagnostics ────────────────────────────────────────────────────

export async function getCatalogDiagnostics() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(catalogDiagnostics).orderBy(catalogDiagnostics.deviceTypeId);
}

export async function createCatalogDiagnostic(deviceTypeId: number, price: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(catalogDiagnostics).values({ deviceTypeId, price });
  return result[0].insertId;
}

export async function updateCatalogDiagnostic(id: number, price: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(catalogDiagnostics).set({ price }).where(eq(catalogDiagnostics.id, id));
}

export async function deleteCatalogDiagnostic(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(catalogDiagnostics).where(eq(catalogDiagnostics.id, id));
}

export async function generateDiagnosticCombinations() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const allTypes = await db.select().from(deviceTypes);
  const existing = await db.select().from(catalogDiagnostics);
  const existingTypeIds = new Set(existing.map(e => e.deviceTypeId));

  const newEntries = allTypes
    .filter(t => !existingTypeIds.has(t.id))
    .map(t => ({ deviceTypeId: t.id, price: 0 }));

  if (newEntries.length > 0) {
    await db.insert(catalogDiagnostics).values(newEntries);
  }

  return { created: newEntries.length };
}


// ===== CATALOG PACKAGES =====
export async function getCatalogPackages() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(catalogPackages).orderBy(catalogPackages.name);
}

export async function createCatalogPackage(data: { name: string; description?: string; price: number }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(catalogPackages).values({
    name: data.name,
    description: data.description || null,
    price: data.price,
  });
  return result[0].insertId;
}

export async function updateCatalogPackage(id: number, data: { name?: string; description?: string; price?: number }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(catalogPackages).set(data).where(eq(catalogPackages.id, id));
}

export async function deleteCatalogPackage(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(catalogPackages).where(eq(catalogPackages.id, id));
}

// ===== ORDER TICKETS (BITÁCORA) =====
export async function getOrderTickets(orderId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(orderTickets).where(eq(orderTickets.orderId, orderId)).orderBy(desc(orderTickets.createdAt));
}

export async function addOrderTicket(data: { orderId: number; message: string; createdBy: number; createdByName?: string }) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  const result = await db.insert(orderTickets).values(data);
  return { id: result[0].insertId };
}

// ===== WARRANTY (GARANTÍA) =====
export async function createWarrantyOrder(parentOrderId: number, userId: number) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");

  // Get parent order
  const parent = await db.select().from(serviceOrders).where(eq(serviceOrders.id, parentOrderId)).limit(1);
  if (parent.length === 0) throw new Error("Orden original no encontrada");
  const p = parent[0];

  // Generate folio
  const warrantyMaxResult = await db.select({ maxNum: sql<number>`COALESCE(MAX(CAST(SUBSTRING(folio, 4) AS UNSIGNED)), 9)` }).from(serviceOrders).where(eq(serviceOrders.isWarranty, 1));
  const folio = `GA-${String((warrantyMaxResult[0]?.maxNum ?? 9) + 1).padStart(4, "0")}`;

  // Get default status
  const defaultStatus = await db.select().from(orderStatuses).where(eq(orderStatuses.isDefault, 1)).limit(1);
  const statusId = defaultStatus[0]?.id || 1;

  const result = await db.insert(serviceOrders).values({
    folio,
    clientId: p.clientId,
    deviceId: p.deviceId,
    statusId,
    faultDescription: `Garantía de orden ${p.folio}`,
    notes: null,
    isWarranty: 1,
    parentOrderId,
    noRepair: 0,
    createdBy: userId,
  });

  return { id: result[0].insertId, folio };
}

// ===== NO REPAIR =====
export async function toggleNoRepair(orderId: number, value: boolean) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db.update(serviceOrders).set({ noRepair: value ? 1 : 0 }).where(eq(serviceOrders.id, orderId));
  return { success: true };
}

export async function authorizeOrder(orderId: number, deliveryDate: Date) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  const now = new Date();
  await db.update(serviceOrders).set({ isAuthorized: 1, authorizedAt: now, deliveryDate }).where(eq(serviceOrders.id, orderId));
  return { success: true };
}

type AuthorizationItem = {
  itemType: "service" | "product" | "package";
  catalogItemId?: number;
  concept: string;
  quantity: number;
  unitPrice: number;
};

/**
 * Convierte una orden de diagnóstico pendiente en una orden autorizada. El
 * plazo pertenece a la orden completa y debe existir al menos un trabajo
 * principal (Servicio o Paquete) antes de terminar el flujo.
 */
export async function authorizeDiagnosticOrder(orderId: number, businessDays: number, items: AuthorizationItem[]) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  if (!Number.isInteger(businessDays) || businessDays <= 0) {
    throw new Error("Los días hábiles deben ser un entero positivo");
  }

  const order = await db.select({
    isAuthorized: serviceOrders.isAuthorized,
  }).from(serviceOrders).where(eq(serviceOrders.id, orderId)).limit(1);
  if (!order[0]) throw new Error("Orden no encontrada");
  if (order[0].isAuthorized) throw new Error("La orden ya está autorizada");

  const existingItems = await db.select({ itemType: orderItems.itemType })
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId));
  const hasOnlyDiagnostic = existingItems.length === 1 && existingItems[0]?.itemType === "diagnostic";
  if (!hasOnlyDiagnostic) throw new Error("Solo se pueden autorizar órdenes creadas como diagnóstico");

  assertDiagnosticAuthorizationItems(items);
  if (items.some((item) => !item.concept.trim() || !Number.isInteger(item.quantity) || item.quantity <= 0 || !Number.isInteger(item.unitPrice) || item.unitPrice < 0)) {
    throw new Error("Revisa los datos de las partidas antes de autorizar");
  }

  const now = new Date();
  await db.transaction(async (tx) => {
    // El diagnóstico se bonifica al aprobar el presupuesto: no forma parte del total final.
    await tx.delete(orderItems).where(and(eq(orderItems.orderId, orderId), eq(orderItems.itemType, "diagnostic")));
    await tx.insert(orderItems).values(items.map((item) => ({
      orderId,
      itemType: item.itemType,
      catalogItemId: item.catalogItemId,
      concept: item.concept,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    })));
    await tx.update(serviceOrders).set({
      isAuthorized: 1,
      authorizedAt: now,
      businessDays,
      deliveryDate: calculateEstimatedDeliveryDate(now, businessDays),
    }).where(eq(serviceOrders.id, orderId));
  });

  return { success: true };
}

/** Recalcula la fecha estimada cuando se modifica el plazo global de la orden. */
export async function updateOrderBusinessDays(orderId: number, businessDays: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  if (!Number.isInteger(businessDays) || businessDays <= 0) {
    throw new Error("Los días hábiles deben ser un entero positivo");
  }
  const order = await db.select({
    createdAt: serviceOrders.createdAt,
    authorizedAt: serviceOrders.authorizedAt,
    isAuthorized: serviceOrders.isAuthorized,
  }).from(serviceOrders).where(eq(serviceOrders.id, orderId)).limit(1);
  if (!order[0]) throw new Error("Orden no encontrada");
  if (!order[0].isAuthorized) throw new Error("Autoriza el diagnóstico antes de establecer el plazo");

  const startDate = order[0].authorizedAt ?? order[0].createdAt;
  await db.update(serviceOrders).set({
    businessDays,
    deliveryDate: calculateEstimatedDeliveryDate(startDate, businessDays),
  }).where(eq(serviceOrders.id, orderId));
  return { success: true };
}

export async function unauthorizeOrder(orderId: number) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db.update(serviceOrders).set({ isAuthorized: 0, authorizedAt: null, businessDays: null, deliveryDate: null, isQuoted: 0, quotedAt: null }).where(eq(serviceOrders.id, orderId));
  return { success: true };
}

export async function quoteOrder(orderId: number) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  const now = new Date();
  await db.update(serviceOrders).set({ isQuoted: 1, quotedAt: now }).where(eq(serviceOrders.id, orderId));
  return { success: true };
}

export async function unquoteOrder(orderId: number) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db.update(serviceOrders).set({ isQuoted: 0, quotedAt: null }).where(eq(serviceOrders.id, orderId));
  return { success: true };
}

// ===== DELETE ORDER (admin only) =====
export async function deleteServiceOrder(id: number) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  // Delete related records first
  await db.delete(orderItems).where(eq(orderItems.orderId, id));
  await db.delete(orderPayments).where(eq(orderPayments.orderId, id));
  await db.delete(orderTickets).where(eq(orderTickets.orderId, id));
  await db.delete(serviceOrders).where(eq(serviceOrders.id, id));
  return { success: true };
}

// ===== CLEAR CATALOG SERVICES =====
export async function clearCatalogServices() {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  await db.delete(catalogServices);
  return { success: true };
}

// ===== ORDER PHOTOS =====
export async function getOrderPhotos(orderId: number) {
  const db = await getDb();
  if (!db) return [];
  const { orderPhotos } = await import("../drizzle/schema");
  return db.select().from(orderPhotos).where(eq(orderPhotos.orderId, orderId));
}

export async function addOrderPhoto(data: { orderId: number; url: string; fileKey: string; caption?: string }) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  const { orderPhotos } = await import("../drizzle/schema");
  await db.insert(orderPhotos).values(data);
  return { success: true };
}

export async function deleteOrderPhoto(id: number) {
  const db = await getDb();
  if (!db) throw new Error("DB not available");
  const { orderPhotos } = await import("../drizzle/schema");
  await db.delete(orderPhotos).where(eq(orderPhotos.id, id));
  return { success: true };
}

// ─── Historial de órdenes por cliente ────────────────────────────────────────
export async function getOrdersByClient(clientId: number) {
  const db = await getDb();
  if (!db) return [];

  const rows = await db.execute(sql`
    SELECT
      so.id,
      so.folio,
      so.isWarranty,
      so.isAuthorized,
      so.noRepair,
      so.createdAt,
      os.name AS statusName,
      os.color AS statusColor,
      dt.name AS deviceTypeName,
      d.model AS deviceModel,
      COALESCE(SUM(oi.quantity * oi.unitPrice), 0) AS totalAmount,
      COALESCE(SUM(op.amount), 0) AS totalPaid
    FROM service_orders so
    LEFT JOIN order_statuses os ON os.id = so.statusId
    LEFT JOIN devices d ON d.id = so.deviceId
    LEFT JOIN device_types dt ON dt.id = d.deviceTypeId
    LEFT JOIN order_items oi ON oi.orderId = so.id
    LEFT JOIN order_payments op ON op.orderId = so.id
    WHERE so.clientId = ${clientId}
    GROUP BY so.id, so.folio, so.isWarranty, so.isAuthorized, so.noRepair, so.createdAt, os.name, os.color, dt.name, d.model
    ORDER BY so.createdAt DESC
  `);

  return (rows[0] as unknown as any[]) ?? [];
}

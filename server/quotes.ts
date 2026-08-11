import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { clients, devices, deviceTypes, orderItems, orderStatuses, quoteItems, quotes, serviceOrders } from "../drizzle/schema";
import { getDb } from "./db";
import { calculateEstimatedDeliveryDate, type OrderItemType } from "./orderRules";

export type ProposedItem = {
  itemType: OrderItemType;
  catalogItemId?: number;
  concept: string;
  quantity: number;
  unitPrice: number;
};

export function assertProposedItems(items: ProposedItem[]) {
  if (items.length === 0) throw new Error("Agrega al menos una partida a la cotización");
  if (items.some((item) => !item.concept.trim() || !Number.isInteger(item.quantity) || item.quantity <= 0 || !Number.isInteger(item.unitPrice) || item.unitPrice < 0)) {
    throw new Error("Revisa los datos de las partidas de la cotización");
  }
  const hasDiagnostic = items.some((item) => item.itemType === "diagnostic");
  const hasWorkItem = items.some((item) => item.itemType === "service" || item.itemType === "package");
  if (hasDiagnostic && items.length > 1) throw new Error("El diagnóstico debe ser la única partida de una cotización");
  if (!hasDiagnostic && !hasWorkItem) throw new Error("Agrega al menos un Servicio o Paquete; los productos son complementos");
}

export function getQuoteConversionKind(items: ProposedItem[], businessDays?: number) {
  assertProposedItems(items);
  const isDiagnostic = items[0]?.itemType === "diagnostic";
  if (!isDiagnostic && (!Number.isInteger(businessDays) || (businessDays ?? 0) <= 0)) {
    throw new Error("Indica los días hábiles de entrega para convertir la cotización");
  }
  return isDiagnostic ? "diagnostic" : items.every((item) => item.itemType === "package" || item.itemType === "product") ? "package" : "service";
}

export function formatNextQuoteFolio(maxNumber: number | string | null | undefined) {
  return `CT-${String(Number(maxNumber ?? 0) + 1).padStart(4, "0")}`;
}

export function buildConvertedQuotePayload(input: {
  quote: { clientId: number; deviceId: number; faultDescription: string; notes: string | null };
  items: ProposedItem[];
  statusId: number;
  folio: string;
  businessDays?: number;
  userId: number;
  now: Date;
}) {
  const orderKind = getQuoteConversionKind(input.items, input.businessDays);
  const isDiagnostic = orderKind === "diagnostic";
  return {
    isDiagnostic,
    serviceOrder: {
      folio: input.folio,
      clientId: input.quote.clientId,
      deviceId: input.quote.deviceId,
      statusId: input.statusId,
      faultDescription: input.quote.faultDescription,
      notes: input.quote.notes,
      createdBy: input.userId,
      isAuthorized: isDiagnostic ? 0 : 1,
      authorizedAt: isDiagnostic ? null : input.now,
      businessDays: isDiagnostic ? null : input.businessDays,
      deliveryDate: isDiagnostic ? null : calculateEstimatedDeliveryDate(input.now, input.businessDays!),
    },
    quoteUpdate: { status: "converted" as const, convertedAt: input.now },
    items: input.items,
  };
}

async function getNextQuoteFolio() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.select({ maxNum: sql<number>`COALESCE(MAX(CAST(SUBSTRING(${quotes.folio}, 4) AS UNSIGNED)), 0)` }).from(quotes);
  return formatNextQuoteFolio(result[0]?.maxNum);
}

export async function getQuotes(options?: {
  search?: string;
  status?: "pending" | "converted" | "cancelled";
  startDate?: Date;
  endDate?: Date;
}) {
  const db = await getDb();
  if (!db) return [];
  const conditions = [];
  if (options?.status) conditions.push(eq(quotes.status, options.status));
  if (options?.search) conditions.push(sql`(${quotes.folio} LIKE ${`%${options.search}%`} OR ${clients.name} LIKE ${`%${options.search}%`})`);
  if (options?.startDate) conditions.push(gte(quotes.createdAt, options.startDate));
  if (options?.endDate) conditions.push(lte(quotes.createdAt, options.endDate));

  const rows = await db.select({
    id: quotes.id,
    folio: quotes.folio,
    status: quotes.status,
    clientId: quotes.clientId,
    clientName: clients.name,
    deviceModel: devices.model,
    sourceOrderId: quotes.sourceOrderId,
    convertedOrderId: quotes.convertedOrderId,
    createdAt: quotes.createdAt,
  }).from(quotes)
    .leftJoin(clients, eq(quotes.clientId, clients.id))
    .leftJoin(devices, eq(quotes.deviceId, devices.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(quotes.createdAt));

  const itemRows = await db.select({ quoteId: quoteItems.quoteId, quantity: quoteItems.quantity, unitPrice: quoteItems.unitPrice }).from(quoteItems);
  return rows.map((quote) => ({
    ...quote,
    totalAmount: itemRows.filter((item) => item.quoteId === quote.id).reduce((sum, item) => sum + item.quantity * item.unitPrice, 0),
  }));
}

export async function getQuoteById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select({
    id: quotes.id,
    folio: quotes.folio,
    clientId: quotes.clientId,
    clientName: clients.name,
    clientPhone: clients.phone,
    deviceId: quotes.deviceId,
    sourceOrderId: quotes.sourceOrderId,
    deviceModel: devices.model,
    deviceTypeName: deviceTypes.name,
    faultDescription: quotes.faultDescription,
    notes: quotes.notes,
    status: quotes.status,
    convertedOrderId: quotes.convertedOrderId,
    convertedAt: quotes.convertedAt,
    createdAt: quotes.createdAt,
  }).from(quotes)
    .leftJoin(clients, eq(quotes.clientId, clients.id))
    .leftJoin(devices, eq(quotes.deviceId, devices.id))
    .leftJoin(deviceTypes, eq(devices.deviceTypeId, deviceTypes.id))
    .where(eq(quotes.id, id))
    .limit(1);
  if (!rows[0]) return undefined;
  const items = await db.select().from(quoteItems).where(eq(quoteItems.quoteId, id)).orderBy(quoteItems.createdAt);
  const totalAmount = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  return { ...rows[0], items, totalAmount };
}

export async function createQuote(data: {
  clientId: number;
  deviceId: number;
  sourceOrderId?: number;
  faultDescription: string;
  notes?: string;
  createdBy: number;
  items: ProposedItem[];
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  assertProposedItems(data.items);
  const folio = await getNextQuoteFolio();
  const result = await db.transaction(async (tx) => {
    const quoteResult = await tx.insert(quotes).values({
      folio,
      clientId: data.clientId,
      deviceId: data.deviceId,
      sourceOrderId: data.sourceOrderId,
      faultDescription: data.faultDescription,
      notes: data.notes,
      createdBy: data.createdBy,
    });
    const quoteId = Number(quoteResult[0].insertId);
    await tx.insert(quoteItems).values(data.items.map((item) => ({
      quoteId,
      itemType: item.itemType,
      catalogItemId: item.catalogItemId,
      concept: item.concept,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    })));
    return quoteId;
  });
  return { id: result, folio };
}

export async function getQuoteBySourceOrderId(sourceOrderId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select({ id: quotes.id, folio: quotes.folio, status: quotes.status, convertedOrderId: quotes.convertedOrderId })
    .from(quotes)
    .where(eq(quotes.sourceOrderId, sourceOrderId))
    .orderBy(desc(quotes.createdAt))
    .limit(1);
  return rows[0];
}

export async function createQuoteFromDiagnosticOrder(data: { orderId: number; createdBy: number; items: ProposedItem[] }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  assertProposedItems(data.items);
  if (data.items.some((item) => item.itemType === "diagnostic")) {
    throw new Error("La cotización de un diagnóstico debe incluir Servicios, Paquetes o Productos resultantes");
  }
  const folio = await getNextQuoteFolio();
  const quoteId = await db.transaction(async (tx) => {
    const orderRows = await tx.select().from(serviceOrders).where(eq(serviceOrders.id, data.orderId)).limit(1);
    const order = orderRows[0];
    if (!order) throw new Error("Orden no encontrada");
    if (order.isAuthorized) throw new Error("La orden ya está autorizada");
    const orderDiagnostic = await tx.select({ itemType: orderItems.itemType }).from(orderItems).where(eq(orderItems.orderId, data.orderId));
    if (!orderDiagnostic.some((item) => item.itemType === "diagnostic")) throw new Error("Esta orden no tiene un diagnóstico pendiente");
    const existing = await tx.select({ id: quotes.id }).from(quotes).where(and(eq(quotes.sourceOrderId, data.orderId), eq(quotes.status, "pending"))).limit(1);
    if (existing[0]) throw new Error("Esta orden ya tiene una cotización pendiente");
    const quoteResult = await tx.insert(quotes).values({
      folio,
      clientId: order.clientId,
      deviceId: order.deviceId,
      sourceOrderId: data.orderId,
      faultDescription: order.faultDescription,
      notes: order.notes,
      createdBy: data.createdBy,
    });
    const id = Number(quoteResult[0].insertId);
    await tx.insert(quoteItems).values(data.items.map((item) => ({
      quoteId: id,
      itemType: item.itemType,
      catalogItemId: item.catalogItemId,
      concept: item.concept,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    })));
    return id;
  });
  return { id: quoteId, folio };
}

export async function convertQuoteToOrder(quoteId: number, businessDays: number | undefined, userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.transaction(async (tx) => {
    const quoteRows = await tx.select().from(quotes).where(eq(quotes.id, quoteId)).limit(1);
    const quote = quoteRows[0];
    if (!quote) throw new Error("Cotización no encontrada");
    if (quote.status !== "pending") throw new Error("Esta cotización ya fue convertida o cancelada");
    const items = await tx.select().from(quoteItems).where(eq(quoteItems.quoteId, quoteId)).orderBy(quoteItems.createdAt);
    const proposedItems = items.map((item) => ({
      itemType: item.itemType as OrderItemType,
      catalogItemId: item.catalogItemId ?? undefined,
      concept: item.concept,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    }));
    assertProposedItems(proposedItems);

    if (quote.sourceOrderId) {
      getQuoteConversionKind(proposedItems, businessDays);
      const sourceRows = await tx.select().from(serviceOrders).where(eq(serviceOrders.id, quote.sourceOrderId)).limit(1);
      const sourceOrder = sourceRows[0];
      if (!sourceOrder) throw new Error("La orden de diagnóstico vinculada no existe");
      if (sourceOrder.isAuthorized) throw new Error("La orden vinculada ya está autorizada");
      const sourceItems = await tx.select({ itemType: orderItems.itemType }).from(orderItems).where(eq(orderItems.orderId, sourceOrder.id));
      if (!sourceItems.some((item) => item.itemType === "diagnostic")) throw new Error("La orden vinculada no tiene un diagnóstico pendiente");
      const now = new Date();
      await tx.delete(orderItems).where(and(eq(orderItems.orderId, sourceOrder.id), eq(orderItems.itemType, "diagnostic")));
      await tx.insert(orderItems).values(proposedItems.map((item) => ({ ...item, orderId: sourceOrder.id })));
      await tx.update(serviceOrders).set({
        isAuthorized: 1,
        authorizedAt: now,
        businessDays,
        deliveryDate: calculateEstimatedDeliveryDate(now, businessDays!),
      }).where(eq(serviceOrders.id, sourceOrder.id));
      await tx.update(quotes).set({ status: "converted", convertedOrderId: sourceOrder.id, convertedAt: now }).where(eq(quotes.id, quoteId));
      return { id: sourceOrder.id, folio: sourceOrder.folio, isDiagnostic: false, reusedOrder: true };
    }

    const defaultStatus = await tx.select({ id: orderStatuses.id }).from(orderStatuses).where(eq(orderStatuses.isDefault, 1)).limit(1);
    if (!defaultStatus[0]) throw new Error("No se encontró el estatus inicial Equipo recibido");
    const maxResult = await tx.select({ maxNum: sql<number>`COALESCE(MAX(CAST(SUBSTRING(${serviceOrders.folio}, 4) AS UNSIGNED)), 99)` }).from(serviceOrders).where(eq(serviceOrders.isWarranty, 0));
    const folio = `OS-${String(Number(maxResult[0]?.maxNum ?? 99) + 1).padStart(4, "0")}`;
    const now = new Date();
    const payload = buildConvertedQuotePayload({ quote, items: proposedItems, statusId: defaultStatus[0].id, folio, businessDays, userId, now });
    const orderResult = await tx.insert(serviceOrders).values(payload.serviceOrder);
    const orderId = Number(orderResult[0].insertId);
    await tx.insert(orderItems).values(payload.items.map((item) => ({ ...item, orderId })));
    await tx.update(quotes).set({ ...payload.quoteUpdate, convertedOrderId: orderId }).where(eq(quotes.id, quoteId));
    return { id: orderId, folio, isDiagnostic: payload.isDiagnostic };
  });
  return result;
}

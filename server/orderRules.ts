/**
 * Obtiene una fecha calendario en formato local de México, sin depender de la
 * zona horaria UTC del servidor. Se usa para los plazos de negocio de Brist.
 */
function mexicoDateParts(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}

/**
 * Calcula la fecha de entrega contando desde el día calendario siguiente y
 * excluyendo únicamente sábado y domingo. La hora se fija a mediodía de México
 * para conservar el mismo día al mostrarse en el cliente.
 */
export function calculateEstimatedDeliveryDate(startDate: Date, businessDays: number): Date {
  if (!Number.isInteger(businessDays) || businessDays <= 0) {
    throw new Error("Los días hábiles deben ser un entero positivo");
  }

  const { year, month, day } = mexicoDateParts(startDate);
  const cursor = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  let countedDays = 0;

  while (countedDays < businessDays) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const weekday = cursor.getUTCDay();
    if (weekday !== 0 && weekday !== 6) countedDays += 1;
  }

  // Mediodía en México (UTC-6) evita desplazamientos visuales al convertir la fecha.
  return new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), cursor.getUTCDate(), 18, 0, 0));
}

export const contactMethods = ["WhatsApp", "Llamada", "Correo electrónico", "SMS", "Otro"] as const;
export type ContactMethod = (typeof contactMethods)[number];

export function assertClientContact(phone: string | null | undefined, contactMethod: string | null | undefined) {
  const digits = phone?.replace(/[^\d]/g, "") ?? "";
  if (digits.length < 7) {
    throw new Error("El teléfono debe contener al menos 7 dígitos");
  }
  if (!contactMethods.includes(contactMethod as ContactMethod)) {
    throw new Error("Selecciona un medio de contacto válido");
  }
}

export type OrderItemType = "service" | "product" | "diagnostic" | "package";

export function assertCanAddOrderItem(isAuthorized: boolean, existingTypes: OrderItemType[], itemType: OrderItemType) {
  const hasWorkItem = existingTypes.some((type) => type === "service" || type === "package");
  const hasDiagnostic = existingTypes.includes("diagnostic");

  if (itemType === "diagnostic" && (isAuthorized || existingTypes.length > 0 || hasDiagnostic)) {
    throw new Error("El diagnóstico solo puede ser la única partida inicial de una orden pendiente");
  }
  if (itemType === "product" && (!isAuthorized || !hasWorkItem)) {
    throw new Error("Agrega primero un Servicio o Paquete antes de incluir productos");
  }
  if ((itemType === "service" || itemType === "package") && !isAuthorized) {
    throw new Error("Autoriza el diagnóstico antes de agregar Servicio o Paquete");
  }
}

export function assertDiagnosticAuthorizationItems(items: { itemType: Exclude<OrderItemType, "diagnostic"> }[]) {
  if (!items.some((item) => item.itemType === "service" || item.itemType === "package")) {
    throw new Error("Agrega al menos un Servicio o Paquete para autorizar el diagnóstico");
  }
}

export function isPendingDiagnostic(isAuthorized: number | boolean, hasDiagnosticItem: boolean) {
  return !isAuthorized && hasDiagnosticItem;
}

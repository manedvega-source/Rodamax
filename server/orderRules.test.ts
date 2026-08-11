import { describe, expect, it } from "vitest";
import {
  assertCanAddOrderItem,
  assertClientContact,
  assertDiagnosticAuthorizationItems,
  calculateEstimatedDeliveryDate,
  isPendingDiagnostic,
} from "./orderRules";

function mexicoDay(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

describe("calculateEstimatedDeliveryDate", () => {
  it("cuenta desde el día siguiente y omite sábado y domingo", () => {
    const friday = new Date("2026-08-07T18:00:00.000Z");
    expect(mexicoDay(calculateEstimatedDeliveryDate(friday, 1))).toBe("2026-08-10");
    expect(mexicoDay(calculateEstimatedDeliveryDate(friday, 2))).toBe("2026-08-11");
  });

  it("rechaza plazos que no sean enteros positivos", () => {
    expect(() => calculateEstimatedDeliveryDate(new Date(), 0)).toThrow("entero positivo");
    expect(() => calculateEstimatedDeliveryDate(new Date(), 1.5)).toThrow("entero positivo");
  });
});

describe("reglas de partidas", () => {
  it("no permite producto sin un servicio o paquete previo", () => {
    expect(() => assertCanAddOrderItem(true, [], "product")).toThrow("Servicio o Paquete");
  });

  it("permite producto cuando ya existe un servicio", () => {
    expect(() => assertCanAddOrderItem(true, ["service"], "product")).not.toThrow();
  });

  it("mantiene el diagnóstico como partida única antes de autorización", () => {
    expect(() => assertCanAddOrderItem(false, ["diagnostic"], "service")).toThrow("Autoriza el diagnóstico");
    expect(() => assertCanAddOrderItem(false, ["service"], "diagnostic")).toThrow("única partida inicial");
  });

  it("permite agregar trabajo adicional después de autorizar un diagnóstico", () => {
    expect(() => assertCanAddOrderItem(true, ["diagnostic", "service"], "service")).not.toThrow();
  });

  it("exige servicio o paquete al autorizar un diagnóstico", () => {
    expect(() => assertDiagnosticAuthorizationItems([{ itemType: "product" }])).toThrow("Servicio o Paquete");
    expect(() => assertDiagnosticAuthorizationItems([{ itemType: "package" }, { itemType: "product" }])).not.toThrow();
  });

  it("identifica únicamente diagnósticos que todavía están pendientes", () => {
    expect(isPendingDiagnostic(0, true)).toBe(true);
    expect(isPendingDiagnostic(1, true)).toBe(false);
    expect(isPendingDiagnostic(0, false)).toBe(false);
  });
});

describe("validación de clientes", () => {
  it("requiere teléfono con al menos siete dígitos", () => {
    expect(() => assertClientContact("55-123", "WhatsApp")).toThrow("teléfono");
    expect(() => assertClientContact(undefined, "WhatsApp")).toThrow("teléfono");
  });

  it("requiere un medio de contacto reconocido", () => {
    expect(() => assertClientContact("442 123 4567", undefined)).toThrow("medio de contacto");
    expect(() => assertClientContact("442 123 4567", "Red social")).toThrow("medio de contacto");
    expect(() => assertClientContact("442 123 4567", "WhatsApp")).not.toThrow();
  });
});

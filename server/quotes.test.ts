import { describe, expect, it } from "vitest";
import { assertProposedItems, buildConvertedQuotePayload, formatNextQuoteFolio, getQuoteConversionKind, type ProposedItem } from "./quotes";

const service: ProposedItem = { itemType: "service", concept: "Reemplazo de display", quantity: 1, unitPrice: 150000 };
const product: ProposedItem = { itemType: "product", concept: "Display OLED", quantity: 1, unitPrice: 90000 };
const pkg: ProposedItem = { itemType: "package", concept: "Paquete Mac", quantity: 1, unitPrice: 300000 };
const diagnostic: ProposedItem = { itemType: "diagnostic", concept: "Diagnóstico", quantity: 1, unitPrice: 50000 };

describe("reglas de Cotizaciones", () => {
  it("genera consecutivos CT- con relleno y convierte correctamente valores SQL", () => {
    expect(formatNextQuoteFolio(undefined)).toBe("CT-0001");
    expect(formatNextQuoteFolio("9")).toBe("CT-0010");
    expect(formatNextQuoteFolio(104)).toBe("CT-0105");
  });

  it("requiere un servicio o paquete cuando no se cotiza diagnóstico", () => {
    expect(() => assertProposedItems([product])).toThrow("Servicio o Paquete");
    expect(() => assertProposedItems([service, product])).not.toThrow();
  });

  it("mantiene un diagnóstico como partida exclusiva", () => {
    expect(() => assertProposedItems([diagnostic, service])).toThrow("única partida");
    expect(() => assertProposedItems([diagnostic])).not.toThrow();
  });

  it("exige plazo al convertir trabajo cotizado y no al diagnóstico", () => {
    expect(() => getQuoteConversionKind([service], undefined)).toThrow("días hábiles");
    expect(getQuoteConversionKind([service, product], 3)).toBe("service");
    expect(getQuoteConversionKind([pkg, product], 2)).toBe("package");
    expect(getQuoteConversionKind([diagnostic])).toBe("diagnostic");
  });

  it("prepara la conversión y marca la cotización como convertida", () => {
    const now = new Date("2026-08-11T18:00:00.000Z");
    const payload = buildConvertedQuotePayload({
      quote: { clientId: 7, deviceId: 11, faultDescription: "No enciende", notes: "Revisar batería" },
      items: [service, product],
      statusId: 1,
      folio: "OS-0105",
      businessDays: 3,
      userId: 2,
      now,
    });
    expect(payload.isDiagnostic).toBe(false);
    expect(payload.serviceOrder).toMatchObject({ folio: "OS-0105", clientId: 7, deviceId: 11, isAuthorized: 1, businessDays: 3 });
    expect(payload.quoteUpdate).toEqual({ status: "converted", convertedAt: now });
    expect(payload.items).toHaveLength(2);
  });
});

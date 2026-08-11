import { describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";

const quoteMocks = vi.hoisted(() => ({
  getQuotes: vi.fn(),
  getQuoteById: vi.fn(),
  createQuote: vi.fn(),
  convertQuoteToOrder: vi.fn(),
}));
const orderMocks = vi.hoisted(() => ({
  getServiceOrders: vi.fn(),
}));
vi.mock("./quotes", () => quoteMocks);
vi.mock("./orders", () => orderMocks);

import { appRouter } from "./routers";

function caller() {
  const ctx: TrpcContext = {
    user: { id: 3, openId: "quote-test", email: "test@example.com", name: "Quote Test", loginMethod: "manus", role: "user", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
  return appRouter.createCaller(ctx);
}

describe("quotes.convert", () => {
  it("envía la conversión exitosa con el plazo solicitado", async () => {
    quoteMocks.convertQuoteToOrder.mockResolvedValue({ id: 105, folio: "OS-0105", isDiagnostic: false });
    await expect(caller().quotes.convert({ quoteId: 8, businessDays: 3 })).resolves.toMatchObject({ folio: "OS-0105" });
    expect(quoteMocks.convertQuoteToOrder).toHaveBeenCalledWith(8, 3, 3);
  });

  it("propaga el error cuando una cotización de trabajo no tiene plazo", async () => {
    quoteMocks.convertQuoteToOrder.mockRejectedValue(new Error("Indica los días hábiles de entrega para convertir la cotización"));
    await expect(caller().quotes.convert({ quoteId: 8 })).rejects.toThrow("días hábiles");
  });
});

describe("listados con fecha", () => {
  it("envía el intervalo seleccionado al listado de Cotizaciones", async () => {
    quoteMocks.getQuotes.mockResolvedValue([]);
    await caller().quotes.list({ startDate: "2026-08-01T06:00:00.000Z", endDate: "2026-09-01T05:59:59.999Z" });
    expect(quoteMocks.getQuotes).toHaveBeenCalledWith(expect.objectContaining({
      startDate: new Date("2026-08-01T06:00:00.000Z"),
      endDate: new Date("2026-09-01T05:59:59.999Z"),
    }));
  });

  it("envía el intervalo seleccionado al listado compartido de Órdenes y Garantías", async () => {
    orderMocks.getServiceOrders.mockResolvedValue({ orders: [], total: 0 });
    await caller().orders.list({ isWarranty: true, startDate: "2026-08-01T06:00:00.000Z", endDate: "2026-09-01T05:59:59.999Z" });
    expect(orderMocks.getServiceOrders).toHaveBeenCalledWith(expect.objectContaining({
      isWarranty: true,
      startDate: new Date("2026-08-01T06:00:00.000Z"),
      endDate: new Date("2026-09-01T05:59:59.999Z"),
    }));
  });
});

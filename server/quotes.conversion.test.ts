import { beforeEach, describe, expect, it, vi } from "vitest";

const dbMocks = vi.hoisted(() => ({ getDb: vi.fn() }));
vi.mock("./db", () => ({ getDb: dbMocks.getDb }));

import { convertQuoteToOrder, createQuoteFromDiagnosticOrder } from "./quotes";

describe("convertQuoteToOrder", () => {
  beforeEach(() => {
    dbMocks.getDb.mockReset();
  });

  it("crea una cotización enlazada desde una orden de diagnóstico pendiente", async () => {
    const inserted: unknown[] = [];
    const folioDb: any = { select: () => ({ from: async () => [{ maxNum: "8" }] }) };
    const tx: any = {
      select: vi.fn()
        .mockReturnValueOnce({ from: () => ({ where: () => ({ limit: async () => [{ id: 27, clientId: 4, deviceId: 9, faultDescription: "No carga", notes: null, isAuthorized: 0 }] }) }) })
        .mockReturnValueOnce({ from: () => ({ where: async () => [{ itemType: "diagnostic" }] }) })
        .mockReturnValueOnce({ from: () => ({ where: () => ({ limit: async () => [] }) }) }),
      insert: vi.fn(() => ({ values: async (values: unknown) => { inserted.push(values); return [{ insertId: inserted.length === 1 ? 9 : 1 }]; } })),
    };
    dbMocks.getDb.mockResolvedValueOnce({ transaction: async (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx) }).mockResolvedValueOnce(folioDb);

    const result = await createQuoteFromDiagnosticOrder({
      orderId: 27,
      createdBy: 7,
      items: [{ itemType: "service", catalogItemId: 20, concept: "Centro de carga", quantity: 1, unitPrice: 130000 }],
    });

    expect(result).toEqual({ id: 9, folio: "CT-0009" });
    expect(inserted[0]).toMatchObject({ folio: "CT-0009", sourceOrderId: 27, clientId: 4, deviceId: 9 });
    expect(inserted[1]).toEqual(expect.arrayContaining([expect.objectContaining({ quoteId: 9, itemType: "service" })]));
  });

  it("crea una orden, copia partidas y marca la cotización como convertida", async () => {
    const inserted: unknown[] = [];
    const updates: unknown[] = [];
    const quote = { id: 8, folio: "CT-0008", clientId: 4, deviceId: 9, faultDescription: "No carga", notes: "Cliente espera respuesta", status: "pending" };
    const items = [
      { id: 1, quoteId: 8, itemType: "service", catalogItemId: 20, concept: "Reemplazo de centro de carga", quantity: 1, unitPrice: 130000 },
      { id: 2, quoteId: 8, itemType: "product", catalogItemId: 21, concept: "Flex de carga", quantity: 1, unitPrice: 40000 },
    ];
    const tx: any = {
      select: vi.fn()
        .mockReturnValueOnce({ from: () => ({ where: () => ({ limit: async () => [quote] }) }) })
        .mockReturnValueOnce({ from: () => ({ where: () => ({ orderBy: async () => items }) }) })
        .mockReturnValueOnce({ from: () => ({ where: () => ({ limit: async () => [{ id: 1 }] }) }) })
        .mockReturnValueOnce({ from: () => ({ where: async () => [{ maxNum: "104" }] }) }),
      insert: vi.fn(() => ({ values: async (values: unknown) => {
        inserted.push(values);
        return [{ insertId: inserted.length === 1 ? 105 : 1 }];
      } })),
      update: vi.fn(() => ({ set: (values: unknown) => ({ where: async () => { updates.push(values); } }) })),
    };
    dbMocks.getDb.mockResolvedValue({ transaction: async (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx) });

    const result = await convertQuoteToOrder(8, 3, 7);

    expect(result).toMatchObject({ id: 105, folio: "OS-0105", isDiagnostic: false });
    expect(inserted[0]).toMatchObject({ folio: "OS-0105", clientId: 4, deviceId: 9, isAuthorized: 1, businessDays: 3 });
    expect(inserted[1]).toEqual(expect.arrayContaining([
      expect.objectContaining({ orderId: 105, itemType: "service", concept: "Reemplazo de centro de carga" }),
      expect.objectContaining({ orderId: 105, itemType: "product", concept: "Flex de carga" }),
    ]));
    expect(updates).toEqual([expect.objectContaining({ status: "converted", convertedOrderId: 105 })]);
  });

  it("autoriza la orden de diagnóstico vinculada sin crear una segunda orden", async () => {
    const inserted: unknown[] = [];
    const updates: unknown[] = [];
    const deleted: unknown[] = [];
    const quote = { id: 9, folio: "CT-0009", clientId: 4, deviceId: 9, faultDescription: "No carga", notes: null, status: "pending", sourceOrderId: 27 };
    const quoteItems = [{ id: 1, quoteId: 9, itemType: "service", catalogItemId: 20, concept: "Centro de carga", quantity: 1, unitPrice: 130000 }];
    const sourceOrder = { id: 27, folio: "OS-0127", clientId: 4, deviceId: 9, isAuthorized: 0 };
    const tx: any = {
      select: vi.fn()
        .mockReturnValueOnce({ from: () => ({ where: () => ({ limit: async () => [quote] }) }) })
        .mockReturnValueOnce({ from: () => ({ where: () => ({ orderBy: async () => quoteItems }) }) })
        .mockReturnValueOnce({ from: () => ({ where: () => ({ limit: async () => [sourceOrder] }) }) })
        .mockReturnValueOnce({ from: () => ({ where: async () => [{ itemType: "diagnostic" }] }) }),
      delete: vi.fn(() => ({ where: async (condition: unknown) => { deleted.push(condition); } })),
      insert: vi.fn(() => ({ values: async (values: unknown) => { inserted.push(values); return [{ insertId: 1 }]; } })),
      update: vi.fn(() => ({ set: (values: unknown) => ({ where: async () => { updates.push(values); } }) })),
    };
    dbMocks.getDb.mockResolvedValue({ transaction: async (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx) });

    const result = await convertQuoteToOrder(9, 2, 7);

    expect(result).toMatchObject({ id: 27, folio: "OS-0127", reusedOrder: true });
    expect(deleted).toHaveLength(1);
    expect(inserted).toEqual([expect.arrayContaining([expect.objectContaining({ orderId: 27, itemType: "service" })])]);
    expect(updates).toEqual(expect.arrayContaining([
      expect.objectContaining({ isAuthorized: 1, businessDays: 2 }),
      expect.objectContaining({ status: "converted", convertedOrderId: 27 }),
    ]));
  });
});

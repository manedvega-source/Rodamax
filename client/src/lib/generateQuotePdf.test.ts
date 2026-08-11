import { beforeEach, describe, expect, it, vi } from "vitest";

const pdfMock = vi.hoisted(() => {
  const doc = {
    internal: { pageSize: { getWidth: () => 215.9, getHeight: () => 279.4 } },
    addImage: vi.fn(),
    setFont: vi.fn(),
    setFontSize: vi.fn(),
    text: vi.fn(),
    setDrawColor: vi.fn(),
    setLineWidth: vi.fn(),
    line: vi.fn(),
    setFillColor: vi.fn(),
    rect: vi.fn(),
    splitTextToSize: vi.fn((value: string) => [value]),
    setTextColor: vi.fn(),
    save: vi.fn(),
  };
  return { doc, jsPDF: vi.fn(() => doc) };
});

vi.mock("jspdf", () => ({ jsPDF: pdfMock.jsPDF }));

import { generateQuotePdf, quotePdfFilename } from "./generateQuotePdf";

describe("generateQuotePdf", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Sin logo")));
  });

  it("genera un nombre de archivo a partir del folio", () => {
    expect(quotePdfFilename("CT-0027")).toBe("CT-0027.pdf");
  });

  it("crea y guarda un PDF con el total y la referencia de orden vinculada", async () => {
    await generateQuotePdf({
      folio: "CT-0027",
      createdAt: new Date("2026-08-11T12:00:00Z"),
      status: "pending",
      sourceOrderId: 114,
      clientName: "Cliente de prueba",
      clientPhone: "4420000000",
      deviceTypeName: "iPhone",
      deviceModel: "iPhone 14",
      faultDescription: "No enciende",
      notes: "Validar batería",
      items: [{ itemType: "service", concept: "Reemplazo de batería", quantity: 1, unitPrice: 150000 }],
      totalAmount: 150000,
    });

    expect(pdfMock.jsPDF).toHaveBeenCalledTimes(1);
    expect(pdfMock.doc.save).toHaveBeenCalledWith("CT-0027.pdf");
    expect(pdfMock.doc.text).toHaveBeenCalledWith(expect.stringContaining("OS #114"), expect.any(Number), expect.any(Number));
    expect(pdfMock.doc.text).toHaveBeenCalledWith(expect.stringContaining("TOTAL COTIZADO: $1500.00"), expect.any(Number), expect.any(Number), { align: "right" });
  });
});

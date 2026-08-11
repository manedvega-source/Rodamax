import { jsPDF } from "jspdf";

export interface QuotePdfData {
  folio: string;
  createdAt: string | Date;
  status: string;
  sourceOrderId?: number | null;
  convertedOrderId?: number | null;
  clientName: string | null;
  clientPhone: string | null;
  deviceTypeName?: string | null;
  deviceModel: string | null;
  faultDescription: string | null;
  notes: string | null;
  items: { itemType: string | null; concept: string; quantity: number; unitPrice: number }[];
  totalAmount: number;
}

async function loadLogoAsBase64(): Promise<string | null> {
  try {
    const response = await fetch("/manus-storage/logo-brist_9088d3f0.png");
    const blob = await response.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

const itemTypeLabel: Record<string, string> = {
  service: "Servicio",
  product: "Producto",
  package: "Paquete",
  diagnostic: "Diagnóstico",
};

export function quotePdfFilename(folio: string) {
  return `${folio}.pdf`;
}

export async function generateQuotePdf(quote: QuotePdfData) {
  const doc = new jsPDF({ unit: "mm", format: "letter" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  let y = 15;

  const logoData = await loadLogoAsBase64();
  if (logoData) doc.addImage(logoData, "PNG", margin, y, 35, 10.5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("Brist - Soporte Técnico Especializado Apple Querétaro", margin + 38, y + 4);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text("Av. 5 de febrero #9200 local E12, Col. Industrial Benito Juárez, Querétaro", margin + 38, y + 8.5);
  doc.text("Tel: 4429192004", margin + 38, y + 12.5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("COTIZACIÓN", pageWidth - margin, y + 4, { align: "right" });
  doc.setFontSize(11);
  doc.text(quote.folio, pageWidth - margin, y + 9.5, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Fecha: ${new Date(quote.createdAt).toLocaleDateString("es-MX", { day: "2-digit", month: "2-digit", year: "numeric" })}`, pageWidth - margin, y + 14, { align: "right" });
  y += 22;

  doc.setDrawColor(0, 150, 150);
  doc.setLineWidth(0.4);
  doc.line(margin, y, pageWidth - margin, y);
  y += 7;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("DATOS DEL CLIENTE", margin, y);
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.text(`Nombre: ${quote.clientName || "—"}`, margin, y);
  doc.text(`Teléfono: ${quote.clientPhone || "—"}`, margin + contentWidth * 0.58, y);
  y += 8;

  doc.setFont("helvetica", "bold");
  doc.text("EQUIPO Y FALLA REPORTADA", margin, y);
  y += 5;
  doc.setFont("helvetica", "normal");
  const equipment = [quote.deviceTypeName, quote.deviceModel].filter(Boolean).join(" • ") || "—";
  doc.text(`Equipo: ${equipment}`, margin, y);
  y += 5;
  const faultLines = doc.splitTextToSize(`Falla: ${quote.faultDescription || "—"}`, contentWidth) as string[];
  doc.text(faultLines, margin, y);
  y += faultLines.length * 4.5 + 4;

  if (quote.sourceOrderId) {
    doc.setFillColor(238, 248, 248);
    doc.rect(margin, y - 3.5, contentWidth, 7, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(0, 115, 115);
    doc.text(`COTIZACIÓN VINCULADA AL DIAGNÓSTICO DE LA ORDEN OS #${quote.sourceOrderId}`, margin + 3, y + 1);
    doc.setTextColor(0, 0, 0);
    doc.setFont("helvetica", "normal");
    y += 11;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("PARTIDAS COTIZADAS", margin, y);
  y += 6;
  const colType = margin + 2;
  const colConcept = margin + 27;
  const colUnit = pageWidth - margin - 54;
  const colTotal = pageWidth - margin - 4;
  doc.setFillColor(245, 245, 245);
  doc.rect(margin, y - 3.5, contentWidth, 5.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("Tipo", colType, y);
  doc.text("Concepto", colConcept, y);
  doc.text("P. Unit.", colUnit, y);
  doc.text("Subtotal", colTotal, y, { align: "right" });
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  for (const item of quote.items) {
    const subtotal = item.quantity * item.unitPrice / 100;
    const conceptLines = doc.splitTextToSize(`${item.quantity} × ${item.concept || "—"}`, colUnit - colConcept - 5) as string[];
    doc.text(itemTypeLabel[item.itemType || ""] || item.itemType || "Partida", colType, y);
    doc.text(conceptLines, colConcept, y);
    doc.text(`$${(item.unitPrice / 100).toFixed(2)}`, colUnit, y);
    doc.text(`$${subtotal.toFixed(2)}`, colTotal, y, { align: "right" });
    y += Math.max(1, conceptLines.length) * 4.5 + 1;
  }

  y += 2;
  doc.setDrawColor(0, 150, 150);
  doc.line(colUnit - 5, y, colTotal, y);
  y += 5;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(`TOTAL COTIZADO: $${(quote.totalAmount / 100).toFixed(2)}`, colTotal, y, { align: "right" });
  y += 12;

  if (quote.notes) {
    doc.setFontSize(9);
    doc.text("OBSERVACIONES", margin, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    const noteLines = doc.splitTextToSize(quote.notes, contentWidth) as string[];
    doc.text(noteLines, margin, y);
  }

  doc.setDrawColor(210, 210, 210);
  doc.line(margin, pageHeight - 28, pageWidth - margin, pageHeight - 28);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  const statusText = quote.status === "converted" ? "Cotización autorizada" : "Cotización pendiente de autorización";
  doc.text(`${statusText}. La autorización convierte esta cotización en una Orden de Servicio.`, margin, pageHeight - 22);
  doc.text("Brist · Soporte Técnico Especializado Apple", margin, pageHeight - 16);

  doc.save(quotePdfFilename(quote.folio));
}

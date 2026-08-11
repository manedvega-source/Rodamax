import { jsPDF } from "jspdf";

interface SaleData {
  folio: string;
  createdAt: string | Date;
  clientName: string | null;
  clientPhone: string | null;
  total: number;
  items: { concept: string; quantity: number; unitPrice: number }[];
  payments: { amount: number; bankName: string | null; date: string | Date }[];
}

async function loadLogoAsBase64(): Promise<string | null> {
  try {
    const response = await fetch("/manus-storage/logo-brist_9088d3f0.png");
    const blob = await response.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function generateSalePdf(sale: SaleData) {
  const doc = new jsPDF({ unit: "mm", format: "letter" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;
  let y = 15;

  // Logo
  const logoData = await loadLogoAsBase64();
  if (logoData) {
    doc.addImage(logoData, "PNG", margin, y, 35, 10.5);
  }

  // Header info
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text("Brist - Soporte Técnico Especializado Apple Querétaro", margin + 38, y + 4);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text("Av 5 de febrero #9200 local E12, Col. Industrial Benito Juárez, Querétaro", margin + 38, y + 8.5);
  doc.text("Tel: 4429192004", margin + 38, y + 12.5);

  // Folio y fecha
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text(`Recibo: ${sale.folio}`, pageWidth - margin, y + 4, { align: "right" });
  doc.setFontSize(8.5);
  doc.setFont("helvetica", "normal");
  const fecha = new Date(sale.createdAt).toLocaleDateString("es-MX", { day: "2-digit", month: "2-digit", year: "numeric" });
  doc.text(`Fecha: ${fecha}`, pageWidth - margin, y + 9, { align: "right" });

  y += 20;
  doc.setDrawColor(0, 150, 150);
  doc.setLineWidth(0.4);
  doc.line(margin, y, pageWidth - margin, y);
  y += 7;

  // Datos del cliente
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.text("CLIENTE", margin, y);
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Nombre: ${sale.clientName || "Público en general"}`, margin, y);
  doc.text(`Teléfono: ${sale.clientPhone || "—"}`, margin + contentWidth * 0.55, y);
  y += 8;

  // Partidas
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("PRODUCTOS", margin, y);
  y += 6;

  const colCant = margin + 2;
  const colConcepto = margin + 18;
  const colPUnit = pageWidth - margin - 55;
  const colSubtotal = pageWidth - margin - 5;

  // Header tabla
  doc.setFillColor(245, 245, 245);
  doc.rect(margin, y - 3.5, contentWidth, 5.5, "F");
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.text("Cant.", colCant, y);
  doc.text("Producto", colConcepto, y);
  doc.text("P. Unitario", colPUnit, y);
  doc.text("Subtotal", colSubtotal, y, { align: "right" });
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  let total = 0;
  for (const item of sale.items) {
    const subtotal = item.quantity * item.unitPrice / 100;
    total += subtotal;
    doc.text(String(item.quantity), colCant, y);
    const conceptText = doc.splitTextToSize(item.concept || "—", colPUnit - colConcepto - 5);
    doc.text(conceptText, colConcepto, y);
    doc.text(`$${(item.unitPrice / 100).toFixed(2)}`, colPUnit, y);
    doc.text(`$${subtotal.toFixed(2)}`, colSubtotal, y, { align: "right" });
    y += (conceptText as string[]).length * 4 + 1;
  }
  y += 2;
  doc.setDrawColor(200, 200, 200);
  doc.line(colPUnit - 5, y - 1, colSubtotal, y - 1);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(`TOTAL: $${total.toFixed(2)}`, colSubtotal, y + 3, { align: "right" });
  y += 12;

  // Pagos
  if (sale.payments && sale.payments.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text("PAGOS REGISTRADOS", margin, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    for (const p of sale.payments) {
      const pDate = new Date(p.date).toLocaleDateString("es-MX");
      doc.text(`$${(p.amount / 100).toFixed(2)} — ${p.bankName || "Efectivo"} — ${pDate}`, margin + 5, y);
      y += 4.5;
    }
  }

  // Firma
  y += 15;
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.3);
  doc.line(margin + 10, y, margin + 75, y);
  y += 4;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text("Firma del cliente", margin + 30, y);

  // Guardar
  doc.save(`${sale.folio}.pdf`);
}

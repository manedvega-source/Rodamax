import { jsPDF } from "jspdf";

interface OrderData {
  folio: string;
  createdAt: string | Date;
  clientName: string | null;
  clientPhone: string | null;
  clientEmail: string | null;
  deviceModel: string | null;
  deviceColor: string | null;
  deviceSerial: string | null;
  devicePasscode: string | null;
  devicePhysicalCondition: string | null;
  faultDescription: string | null;
  notes: string | null;
  statusName: string | null;
  isWarranty: number | null;
  isAuthorized?: number | boolean | null;
  businessDays?: number | null;
  deliveryDate?: string | Date | null;
  items: { concept: string; quantity: number; unitPrice: number }[];
  payments?: { amount: number; date?: string | Date }[];
  totalAmount?: number;
  totalPaid?: number;
  balance?: number;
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

export async function generateOrderPdf(order: OrderData) {
  const doc = new jsPDF({ unit: "mm", format: "letter" });
  const pageWidth = doc.internal.pageSize.getWidth(); // 215.9
  const pageHeight = doc.internal.pageSize.getHeight(); // 279.4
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
  doc.text(order.folio, pageWidth - margin, y + 4, { align: "right" });
  doc.setFontSize(8.5);
  doc.setFont("helvetica", "normal");
  const fecha = new Date(order.createdAt).toLocaleDateString("es-MX", { day: "2-digit", month: "2-digit", year: "numeric" });
  doc.text(`Fecha: ${fecha}`, pageWidth - margin, y + 9, { align: "right" });
  if (order.isWarranty) {
    doc.setTextColor(128, 0, 128);
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.text("GARANTÍA", pageWidth - margin, y + 14, { align: "right" });
    doc.setTextColor(0, 0, 0);
  }

  y += 20;
  doc.setFontSize(8.5);
  doc.setFont("helvetica", "bold");
  doc.text("ENTREGA ESTIMADA", margin, y);
  doc.setFont("helvetica", "normal");
  const deliveryText = order.isAuthorized && order.deliveryDate
    ? `${new Date(order.deliveryDate).toLocaleDateString("es-MX", { day: "2-digit", month: "long", year: "numeric", timeZone: "America/Mexico_City" })}${order.businessDays ? ` · ${order.businessDays} día${order.businessDays === 1 ? " hábil" : "s hábiles"}` : ""}`
    : "Pendiente de autorización — fecha por definir";
  doc.text(deliveryText, margin + 35, y);
  y += 6;
  doc.setDrawColor(0, 150, 150);
  doc.setLineWidth(0.4);
  doc.line(margin, y, pageWidth - margin, y);
  y += 7;

  // Datos del cliente
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.text("DATOS DEL CLIENTE", margin, y);
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Nombre: ${order.clientName || "—"}`, margin, y);
  doc.text(`Teléfono: ${order.clientPhone || "—"}`, margin + contentWidth * 0.55, y);
  y += 5;
  doc.text(`Email: ${order.clientEmail || "—"}`, margin, y);
  y += 8;

  // Datos del equipo
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("DATOS DEL EQUIPO", margin, y);
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Modelo: ${order.deviceModel || "—"}`, margin, y);
  doc.text(`Color: ${order.deviceColor || "—"}`, margin + contentWidth * 0.55, y);
  y += 5;
  doc.text(`No. Serie: ${order.deviceSerial || "—"}`, margin, y);
  y += 5;
  doc.text(`Estado físico: ${order.devicePhysicalCondition || "—"}`, margin, y);
  y += 8;

  // Falla reportada
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("FALLA REPORTADA", margin, y);
  y += 5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const faultLines = doc.splitTextToSize(order.faultDescription || "—", contentWidth);
  doc.text(faultLines, margin, y);
  y += faultLines.length * 4.5 + 5;

  // Partidas del servicio
  if (order.items && order.items.length > 0) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text("PARTIDAS DEL SERVICIO", margin, y);
    y += 6;

    // Columnas: Cant(15) | Concepto(flexible) | P.Unit(30) | Subtotal(30)
    const colCant = margin + 2;
    const colConcepto = margin + 18;
    const colPUnit = pageWidth - margin - 55;
    const colSubtotal = pageWidth - margin - 5;

    // Header
    doc.setFillColor(245, 245, 245);
    doc.rect(margin, y - 3.5, contentWidth, 5.5, "F");
    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    doc.text("Cant.", colCant, y);
    doc.text("Concepto", colConcepto, y);
    doc.text("P. Unitario", colPUnit, y);
    doc.text("Subtotal", colSubtotal, y, { align: "right" });
    y += 5;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    let total = 0;
    for (const item of order.items) {
      const subtotal = item.quantity * item.unitPrice / 100;
      total += subtotal;
      doc.text(String(item.quantity), colCant, y);
      const conceptText = doc.splitTextToSize(item.concept || "—", colPUnit - colConcepto - 5);
      doc.text(conceptText, colConcepto, y);
      doc.text(`$${(item.unitPrice / 100).toFixed(2)}`, colPUnit, y);
      doc.text(`$${subtotal.toFixed(2)}`, colSubtotal, y, { align: "right" });
      y += conceptText.length * 4 + 1;
    }
    y += 2;
    doc.setDrawColor(200, 200, 200);
    doc.line(colPUnit - 5, y - 1, colSubtotal, y - 1);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text(`TOTAL: $${total.toFixed(2)}`, colSubtotal, y + 2, { align: "right" });
    y += 10;

    // Pagos / Anticipos y Saldo
    const totalPaid = order.totalPaid ?? 0;
    const balance = order.balance ?? (order.totalAmount ? order.totalAmount - totalPaid : 0);

    if (order.payments && order.payments.length > 0) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.text("PAGOS / ANTICIPOS", margin, y);
      y += 6;

      doc.setFillColor(245, 245, 245);
      doc.rect(margin, y - 3.5, contentWidth, 5.5, "F");
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.text("Fecha", margin + 2, y);
      doc.text("Monto", pageWidth - margin - 5, y, { align: "right" });
      y += 5;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      for (const pago of order.payments) {
        const fechaPago = pago.date ? new Date(pago.date).toLocaleDateString("es-MX", { day: "2-digit", month: "2-digit", year: "numeric" }) : "—";
        doc.text(fechaPago, margin + 2, y);
        doc.text(`$${(pago.amount / 100).toFixed(2)}`, pageWidth - margin - 5, y, { align: "right" });
        y += 5;
      }
      y += 2;
    }

    // Resumen financiero
    doc.setDrawColor(0, 150, 150);
    doc.setLineWidth(0.3);
    doc.line(pageWidth - margin - 80, y, pageWidth - margin, y);
    y += 4;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.text("Total del servicio:", pageWidth - margin - 78, y);
    doc.text(`$${(total).toFixed(2)}`, pageWidth - margin - 5, y, { align: "right" });
    y += 5;
    doc.text("Total pagado:", pageWidth - margin - 78, y);
    doc.setTextColor(0, 150, 0);
    doc.text(`$${(totalPaid / 100).toFixed(2)}`, pageWidth - margin - 5, y, { align: "right" });
    doc.setTextColor(0, 0, 0);
    y += 5;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    const balanceVal = balance / 100;
    if (balanceVal > 0) {
      doc.text("Saldo pendiente:", pageWidth - margin - 78, y);
      doc.setTextColor(200, 0, 0);
      doc.text(`$${balanceVal.toFixed(2)}`, pageWidth - margin - 5, y, { align: "right" });
      doc.setTextColor(0, 0, 0);
    } else {
      doc.text("Estado:", pageWidth - margin - 78, y);
      doc.setTextColor(0, 150, 0);
      doc.text("PAGADO", pageWidth - margin - 5, y, { align: "right" });
      doc.setTextColor(0, 0, 0);
    }
    y += 10;
  }

  // Observaciones
  if (order.notes) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text("OBSERVACIONES", margin, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    const notesLines = doc.splitTextToSize(order.notes, contentWidth);
    doc.text(notesLines, margin, y);
    y += notesLines.length * 4 + 6;
  }

  // Firma
  y += 12;
  if (y > 190) y = 190; // asegurar que las firmas no se vayan muy abajo
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.3);
  doc.line(margin + 10, y, margin + 75, y);
  doc.line(pageWidth - margin - 75, y, pageWidth - margin - 10, y);
  y += 4;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text("Firma del cliente", margin + 30, y);
  doc.text("Firma representante Brist", pageWidth - margin - 65, y);

  // Términos y condiciones - posicionados en la parte inferior
  const termsStartY = 220;
  doc.setDrawColor(200, 200, 200);
  doc.line(margin, termsStartY - 3, pageWidth - margin, termsStartY - 3);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("Términos y condiciones", margin, termsStartY);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);

  const terms = `Todos nuestros servicios son especializados y profesionales y están condicionados al estado físico de todo equipo que ingresa a nuestro laboratorio, por lo que es importante que el usuario nos brinde toda información sobre antecedentes del uso y operatividad del dispositivo para así prevenir anomalías a corto plazo que pueda presentar el equipo en nuestro resguardo. Reconozco que si el equipo entregado no enciende al momento de realizar el proceso de validación y diagnóstico inicial, que si ha tenido contacto con líquidos, ha sido manipulado por terceros o no estoy informando acerca de algún daño que será visible en la validación y diagnóstico, exonero de toda responsabilidad a Brist y a su personal, por fallas adicionales que se presenten durante el proceso de diagnostico, validación o reparación y que no hayan sido notificadas en el proceso de entrega de este al Centro de Servicio. Reconozco que es mi responsabilidad tener un respaldo de la información contenida en el equipo que entrego para servicio técnico y exonero a Brist y a su personal de toda responsabilidad derivada de la pérdida total o parcial, destrucción o uso no autorizado de la información del dispositivo. Política de almacenamiento y disposición de equipos: Una vez notificado que tu dispositivo está listo tienes 7 días hábiles a partir de la fecha de notificación para recoger tu equipo. En su caso si después de 7 días de notificación sobre el estado de reparación o diagnóstico, no se ha recogido el equipo descrito o no se ha autorizado el servicio, Brist cobrará valor diario de $100 mxn por concepto de almacenamiento. Si después de 30 días, no se ha recogido dicho equipo, deslindo a Brist de la responsabilidad del resguardo de mi equipo. En caso de que el presupuesto no sea aceptado, pagaré exclusivamente el costo por la revisión y diagnóstico y el prestador del servicio se obliga a devolver el aparato en las condiciones en las que le fue entregado, exceptuando las consecuencias inevitables del diagnóstico.`;

  const termsLines = doc.splitTextToSize(terms, contentWidth) as string[];
  doc.text(termsLines, margin, termsStartY + 4, { align: "justify", maxWidth: contentWidth });

  // Última línea en negrita, un renglón abajo
  const termsEndY = termsStartY + 4 + termsLines.length * 3.2 + 3;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.text("IMPORTANTE: Las cláusulas del contrato de adhesión se describen en el anverso. Léalas cuidadosamente.", margin, termsEndY);

  // Guardar
  doc.save(`${order.folio}.pdf`);
}

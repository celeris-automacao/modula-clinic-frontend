import { jsPDF } from "jspdf";

interface SummaryPdfOptions {
  patientName: string;
  summaryText: string;
  generatedAt: Date;
  startDate?: string;
  endDate?: string;
}

export function exportSummaryPdf({
  patientName,
  summaryText,
  generatedAt,
  startDate,
  endDate,
}: SummaryPdfOptions): void {
  const doc = new jsPDF({ unit: "mm", format: "a4" });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginLeft = 20;
  const marginRight = 20;
  const marginTop = 20;
  const marginBottom = 20;
  const contentWidth = pageWidth - marginLeft - marginRight;

  let y = marginTop;

  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(30, 30, 30);
  doc.text("Resumo com IA", marginLeft, y);
  y += 10;

  doc.setDrawColor(200, 200, 200);
  doc.setLineWidth(0.3);
  doc.line(marginLeft, y, pageWidth - marginRight, y);
  y += 8;

  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(60, 60, 60);
  doc.text("Paciente:", marginLeft, y);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(20, 20, 20);
  doc.text(patientName, marginLeft + 22, y);
  y += 7;

  const periodLabel =
    startDate || endDate
      ? `${startDate ?? "início"} → ${endDate ?? "hoje"}`
      : "Histórico completo";

  doc.setFont("helvetica", "normal");
  doc.setTextColor(60, 60, 60);
  doc.text("Período:", marginLeft, y);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(20, 20, 20);
  doc.text(periodLabel, marginLeft + 22, y);
  y += 7;

  const dateStr = generatedAt.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  doc.setFont("helvetica", "normal");
  doc.setTextColor(60, 60, 60);
  doc.text("Gerado em:", marginLeft, y);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(20, 20, 20);
  doc.text(dateStr, marginLeft + 22, y);
  y += 10;

  doc.setDrawColor(200, 200, 200);
  doc.line(marginLeft, y, pageWidth - marginRight, y);
  y += 8;

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(30, 30, 30);

  const lines = doc.splitTextToSize(summaryText, contentWidth);
  const lineHeight = 5.5;

  for (const line of lines) {
    if (y + lineHeight > pageHeight - marginBottom) {
      doc.addPage();
      y = marginTop;
    }
    doc.text(line, marginLeft, y);
    y += lineHeight;
  }

  const nameSlug = patientName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "");

  const datePart = generatedAt.toISOString().slice(0, 7);
  const filename = `resumo-${nameSlug}-${datePart}.pdf`;

  doc.save(filename);
}

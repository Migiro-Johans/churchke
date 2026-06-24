import { jsPDF } from 'jspdf';
import { formatCurrency, formatDate } from '@/lib/format';
import type { PortalContribution } from './api';

type ReceiptContext = {
  churchName: string;
  memberName: string;
};

/**
 * Generates and downloads a one-page PDF receipt for a member's contribution.
 * All data is already available client-side, so this needs no backend round-trip.
 */
export function downloadReceiptPdf(contribution: PortalContribution, { churchName, memberName }: ReceiptContext) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 56;
  const contentRight = pageWidth - marginX;

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text(churchName, marginX, 80);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(110, 110, 110);
  doc.text('Official Giving Receipt', marginX, 100);
  doc.setTextColor(0, 0, 0);

  // Divider
  doc.setDrawColor(220, 220, 220);
  doc.line(marginX, 116, contentRight, 116);

  // Key / value rows
  const rows: Array<[string, string]> = [
    ['Receipt No.', contribution.receiptNumber ?? '—'],
    ['Date', formatDate(contribution.contributionAt)],
    ['Received from', memberName],
    ['Fund', contribution.fund],
    ['Channel', contribution.channel],
    ['Status', contribution.status]
  ];

  let y = 156;
  rows.forEach(([label, value]) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(120, 120, 120);
    doc.text(label.toUpperCase(), marginX, y);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(20, 20, 20);
    doc.text(String(value), marginX + 160, y);
    y += 28;
  });

  // Amount highlight
  y += 8;
  doc.setDrawColor(220, 220, 220);
  doc.line(marginX, y, contentRight, y);
  y += 30;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(120, 120, 120);
  doc.text('AMOUNT', marginX, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(37, 99, 235);
  doc.text(formatCurrency(contribution.amount), marginX + 160, y + 2);
  doc.setTextColor(0, 0, 0);

  // Footer
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(90, 90, 90);
  doc.text('Thank you for your faithful giving.', marginX, y + 56);
  doc.setFontSize(9);
  doc.setTextColor(150, 150, 150);
  doc.text(
    `This is a computer-generated receipt issued by ${churchName}.`,
    marginX,
    doc.internal.pageSize.getHeight() - 48
  );

  const safeNumber = (contribution.receiptNumber ?? contribution.id).replace(/[^a-zA-Z0-9_-]/g, '');
  doc.save(`receipt-${safeNumber}.pdf`);
}

/**
 * Server-side deterministic PDF 1.4 generator rendering strictly from immutable
 * ProposalVersion snapshot payloads. Zero external dependencies, zero cloud upload.
 */

export interface ServerPdfSnapshot {
  proposalNumber: string;
  versionNumber: number;
  title: string;
  status: string;
  clientName: string;
  proposalDate: string;
  validUntil: string;
  executiveSummary?: string | null;
  scopeOfWork?: string | null;
  deliverables?: string | null;
  timeline?: string | null;
  paymentTerms?: string | null;
  termsAndConditions?: string | null;
  subtotal: number;
  totalDiscount: number;
  totalTax: number;
  grandTotal: number;
  currency?: string;
  lineItems: Array<{
    name: string;
    quantity: number;
    unitPrice: number;
    discountAmount: number;
    taxApplicable: boolean;
    taxRate: number;
    lineTotal: number;
  }>;
}

function escapePdf(raw: string): string {
  return String(raw || '')
    .replace(/₹/g, 'Rs. ')
    .replace(/[–—]/g, '-')
    .replace(/[^\x20-\x7E\n]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function rs(n: number): string {
  return `Rs. ${Number(n || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function generateServerProposalPdfBuffer(
  snapshot: ServerPdfSnapshot,
  companyName = 'ArthoVista Advisory Pvt. Ltd.'
): { buffer: Buffer; fileName: string; pageCount: number } {
  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const ML = 44;

  const lines: string[] = [];
  lines.push('0.125 0.145 0.180 rg 0 740 595.28 101.89 re f');
  lines.push('0.918 0.345 0.047 rg 0 735 595.28 5 re f');
  lines.push(`1 1 1 rg BT /F2 18 Tf ${ML} 790 Td (${escapePdf(companyName)}) Tj ET`);
  lines.push(`0.984 0.573 0.235 rg BT /F2 10 Tf ${ML} 762 Td (${escapePdf(`${snapshot.proposalNumber} | Version v${snapshot.versionNumber} | ${snapshot.status.toUpperCase()}`)}) Tj ET`);

  let y = 700;
  const write = (text: string, size = 10, bold = false, color = '0.13 0.15 0.18') => {
    lines.push(`${color} rg BT /${bold ? 'F2' : 'F1'} ${size} Tf ${ML} ${y.toFixed(2)} Td (${escapePdf(text.slice(0, 96))}) Tj ET`);
    y -= size + 5;
  };

  write(snapshot.title, 15, true);
  write(`Client: ${snapshot.clientName}   |   Date: ${String(snapshot.proposalDate).slice(0, 10)}   |   Valid Until: ${String(snapshot.validUntil).slice(0, 10)}`, 9, false, '0.40 0.44 0.52');
  y -= 8;

  if (snapshot.executiveSummary) {
    write('EXECUTIVE SUMMARY', 10, true, '0.918 0.345 0.047');
    write(snapshot.executiveSummary, 9);
    y -= 6;
  }
  if (snapshot.scopeOfWork) {
    write('SCOPE OF WORK', 10, true, '0.918 0.345 0.047');
    write(snapshot.scopeOfWork, 9);
    y -= 6;
  }

  write('SERVICES & PRICING', 10, true, '0.918 0.345 0.047');
  for (const item of snapshot.lineItems || []) {
    write(
      `${item.name}  |  Qty: ${item.quantity}  |  Rate: ${rs(item.unitPrice)}  |  Disc: ${rs(item.discountAmount)}  |  GST: ${item.taxApplicable ? `${item.taxRate}%` : 'Exempt'}  |  Total: ${rs(item.lineTotal)}`,
      8.5
    );
  }
  y -= 6;
  write(`Subtotal: ${rs(snapshot.subtotal)}   Discount: -${rs(snapshot.totalDiscount)}   GST: ${rs(snapshot.totalTax)}`, 9.5, false);
  write(`Grand Total (INR): ${rs(snapshot.grandTotal)}`, 12, true, '0.918 0.345 0.047');

  if (snapshot.paymentTerms) {
    y -= 6;
    write('PAYMENT TERMS', 10, true, '0.918 0.345 0.047');
    write(snapshot.paymentTerms, 9);
  }
  if (snapshot.termsAndConditions) {
    y -= 4;
    write('TERMS & CONDITIONS', 10, true, '0.918 0.345 0.047');
    write(snapshot.termsAndConditions, 8.5);
  }

  // Footer
  lines.push(`0.45 0.49 0.55 rg BT /F1 8 Tf ${ML} 32 Td (${escapePdf(`${companyName} | ${snapshot.proposalNumber} v${snapshot.versionNumber} | Page 1 of 1`)}) Tj ET`);

  const stream = lines.join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [5 0 R] /Count 1 >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents 6 0 R >>`,
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;

  const safeNum = String(snapshot.proposalNumber || 'proposal').replace(/[^A-Za-z0-9_-]/g, '_');
  return {
    buffer: Buffer.from(pdf, 'utf8'),
    fileName: `${safeNum}_v${snapshot.versionNumber}.pdf`,
    pageCount: 1,
  };
}

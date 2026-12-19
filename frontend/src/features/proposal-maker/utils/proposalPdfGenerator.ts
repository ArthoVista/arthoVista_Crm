import type { DemoProposalSnapshot } from '../demo/proposalDemoStore';

/**
 * Zero-dependency, deterministic corporate PDF generator (valid PDF 1.4 binary).
 * Always renders strictly from an immutable proposal version snapshot so
 * previously sent proposal PDFs never drift when drafts are edited.
 */

const PAGE_W = 595.28; // A4 width in pt
const PAGE_H = 841.89; // A4 height in pt
const MARGIN_L = 44;
const MARGIN_R = 44;
const CONTENT_W = PAGE_W - MARGIN_L - MARGIN_R;

function escapePdfText(raw: string): string {
  // Map non-WinAnsi glyphs cleanly for built-in Helvetica fonts
  const normalized = String(raw || '')
    .replace(/₹/g, 'Rs. ')
    .replace(/[–—]/g, '-')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/•/g, '-')
    .replace(/[^\x20-\x7E\n]/g, ' ');
  return normalized
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function formatRs(value: number): string {
  const num = Number(value || 0);
  return `Rs. ${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function wrapText(text: string, maxChars: number): string[] {
  const lines: string[] = [];
  for (const para of String(text || '').split('\n')) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (candidate.length > maxChars && current) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

class PdfPageCanvas {
  public commands: string[] = [];

  rect(x: number, y: number, w: number, h: number, rgbFill: string, rgbStroke?: string) {
    this.commands.push(`${rgbFill} rg`);
    if (rgbStroke) {
      this.commands.push(`${rgbStroke} RG 0.6 w`);
      this.commands.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re B`);
    } else {
      this.commands.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
    }
  }

  line(x1: number, y1: number, x2: number, y2: number, rgbStroke = '0.90 0.90 0.89', width = 0.7) {
    this.commands.push(`${rgbStroke} RG ${width} w`);
    this.commands.push(`${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
  }

  text(
    str: string,
    x: number,
    y: number,
    size = 9.5,
    font: 'F1' | 'F2' = 'F1',
    rgb = '0.13 0.15 0.18'
  ) {
    this.commands.push(`${rgb} rg BT /${font} ${size} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td (${escapePdfText(str)}) Tj ET`);
  }

  textRight(
    str: string,
    rightX: number,
    y: number,
    size = 9.5,
    font: 'F1' | 'F2' = 'F1',
    rgb = '0.13 0.15 0.18'
  ) {
    // Approximate width for Helvetica glyphs (~0.51 * size per char)
    const approxW = str.replace(/₹/g, 'Rs. ').length * size * 0.49;
    this.text(str, Math.max(MARGIN_L, rightX - approxW), y, size, font, rgb);
  }
}

export interface GenerateProposalPdfOptions {
  companyName?: string;
  companyEmail?: string;
  companyPhone?: string;
  companyAddress?: string;
  companyGstin?: string;
  isDemoMode?: boolean;
}

export function generateProposalPdfBytes(
  snapshot: DemoProposalSnapshot,
  opts: GenerateProposalPdfOptions = {}
): { bytes: Uint8Array; pageCount: number; fileName: string } {
  const companyName = opts.companyName || 'ArthoVista Advisory Pvt. Ltd.';
  const companyEmail = opts.companyEmail || 'proposals@arthovista.com';
  const companyPhone = opts.companyPhone || '+91 98100 00000';
  const companyAddress = opts.companyAddress || 'Sector 62, Noida, Uttar Pradesh 201309';
  const companyGstin = opts.companyGstin || '09AAACA0000A1Z5';

  const pages: PdfPageCanvas[] = [];

  // -------------------------------------------------------------
  // PAGE 1: Premium Cover Page
  // -------------------------------------------------------------
  const cover = new PdfPageCanvas();
  // Dark graphite upper brand hero band
  cover.rect(0, PAGE_H - 340, PAGE_W, 340, '0.125 0.145 0.180');
  // Signature ArthoVista orange accent bar
  cover.rect(0, PAGE_H - 346, PAGE_W, 6, '0.918 0.345 0.047');
  // Subtle geometric accent block
  cover.rect(PAGE_W - 140, PAGE_H - 120, 140, 120, '0.918 0.345 0.047');
  cover.text('ARTHOVISTA', PAGE_W - 118, PAGE_H - 64, 11, 'F2', '1 1 1');
  cover.text('ADVISORY', PAGE_W - 118, PAGE_H - 80, 9, 'F1', '1 0.90 0.85');

  // Brand name & label
  cover.text('COMMERCIAL PROPOSAL', MARGIN_L, PAGE_H - 88, 10, 'F2', '0.984 0.573 0.235');
  cover.text(companyName.toUpperCase(), MARGIN_L, PAGE_H - 108, 11, 'F1', '0.82 0.85 0.89');

  // Proposal Title (wrapped cleanly)
  const titleLines = wrapText(snapshot.title, 34);
  let ty = PAGE_H - 175;
  for (const tl of titleLines.slice(0, 4)) {
    cover.text(tl, MARGIN_L, ty, 22, 'F2', '1 1 1');
    ty -= 28;
  }

  cover.text(
    `Ref: ${snapshot.proposalNumber}   |   Version v${snapshot.versionNumber}   |   Status: ${snapshot.status.toUpperCase()}`,
    MARGIN_L,
    PAGE_H - 310,
    9.5,
    'F2',
    '0.984 0.573 0.235'
  );

  // Client & Summary Card
  cover.rect(MARGIN_L, 285, CONTENT_W, 175, '0.973 0.973 0.969', '0.898 0.898 0.890');
  cover.rect(MARGIN_L, 456, CONTENT_W, 4, '0.918 0.345 0.047');

  cover.text('PREPARED FOR', MARGIN_L + 22, 428, 8.5, 'F2', '0.40 0.44 0.52');
  cover.text(snapshot.clientName, MARGIN_L + 22, 405, 16, 'F2', '0.13 0.15 0.18');
  cover.text(`Attn: ${snapshot.contactPerson}`, MARGIN_L + 22, 386, 9.5, 'F1', '0.35 0.39 0.46');
  cover.text(snapshot.clientAddress || '-', MARGIN_L + 22, 369, 9, 'F1', '0.40 0.44 0.52');
  cover.text(`${snapshot.clientEmail}  |  ${snapshot.clientPhone}`, MARGIN_L + 22, 352, 8.5, 'F1', '0.40 0.44 0.52');

  cover.line(MARGIN_L + 22, 336, MARGIN_L + CONTENT_W - 22, 336);

  cover.text('PREPARED BY', MARGIN_L + 22, 316, 8, 'F2', '0.40 0.44 0.52');
  cover.text(snapshot.preparedBy, MARGIN_L + 22, 300, 10, 'F2', '0.13 0.15 0.18');

  cover.text('PROPOSAL DATE', MARGIN_L + 200, 316, 8, 'F2', '0.40 0.44 0.52');
  cover.text(String(snapshot.proposalDate).slice(0, 10), MARGIN_L + 200, 300, 10, 'F2', '0.13 0.15 0.18');

  cover.text('VALID UNTIL', MARGIN_L + 315, 316, 8, 'F2', '0.40 0.44 0.52');
  cover.text(String(snapshot.validUntil).slice(0, 10), MARGIN_L + 315, 300, 10, 'F2', '0.13 0.15 0.18');

  cover.text('TOTAL INVESTMENT', MARGIN_L + 415, 316, 8, 'F2', '0.918 0.345 0.047');
  cover.text(formatRs(snapshot.grandTotal), MARGIN_L + 415, 300, 10.5, 'F2', '0.918 0.345 0.047');

  // Cover bottom strip
  if (opts.isDemoMode) {
    cover.rect(MARGIN_L, 140, CONTENT_W, 30, '1.00 0.96 0.92', '0.98 0.76 0.55');
    cover.text(
      'DEMO MODE SNAPSHOT - Simulated proposal data for preview purposes only. Not a live legal contract.',
      MARGIN_L + 16,
      152,
      8.2,
      'F2',
      '0.76 0.25 0.05'
    );
  }

  cover.line(MARGIN_L, 74, MARGIN_L + CONTENT_W, 74, '0.918 0.345 0.047', 1.2);
  cover.text(`${companyName}  |  GSTIN: ${companyGstin}`, MARGIN_L, 58, 8, 'F2', '0.35 0.39 0.46');
  cover.text(`${companyEmail}  |  ${companyPhone}  |  ${companyAddress}`, MARGIN_L, 45, 7.5, 'F1', '0.45 0.49 0.55');
  pages.push(cover);

  // -------------------------------------------------------------
  // CONTENT PAGES (Auto page breaks + Header/Footer)
  // -------------------------------------------------------------
  let page = new PdfPageCanvas();
  let y = PAGE_H - 76;

  const drawContentChrome = (p: PdfPageCanvas) => {
    p.rect(0, PAGE_H - 42, PAGE_W, 42, '0.973 0.973 0.969');
    p.rect(0, PAGE_H - 44, PAGE_W, 2, '0.918 0.345 0.047');
    p.text(companyName, MARGIN_L, PAGE_H - 26, 9, 'F2', '0.13 0.15 0.18');
    p.textRight(
      `${snapshot.proposalNumber} (v${snapshot.versionNumber})  |  ${snapshot.clientName}`,
      MARGIN_L + CONTENT_W,
      PAGE_H - 26,
      8,
      'F1',
      '0.40 0.44 0.52'
    );
  };

  drawContentChrome(page);
  pages.push(page);

  const ensureSpace = (needed: number) => {
    if (y - needed < 66) {
      page = new PdfPageCanvas();
      drawContentChrome(page);
      pages.push(page);
      y = PAGE_H - 76;
    }
  };

  const renderSection = (num: string, heading: string, body: string) => {
    const lines = wrapText(body || '-', 92);
    ensureSpace(34 + Math.min(lines.length, 4) * 13);
    page.rect(MARGIN_L, y - 3, 4, 14, '0.918 0.345 0.047');
    page.text(`${num}. ${heading.toUpperCase()}`, MARGIN_L + 10, y, 10, 'F2', '0.13 0.15 0.18');
    y -= 18;
    for (const ln of lines) {
      if (!ln) {
        y -= 6;
        continue;
      }
      ensureSpace(14);
      page.text(ln, MARGIN_L + 10, y, 9, 'F1', '0.28 0.32 0.38');
      y -= 13;
    }
    y -= 10;
  };

  renderSection('01', 'Executive Summary', snapshot.executiveSummary);
  renderSection('02', 'Understanding of Client Requirements', snapshot.clientRequirements);
  renderSection('03', 'Proposed Solution', snapshot.proposedSolution || 'Structured advisory engagement tailored to client compliance, financing, and growth objectives.');
  renderSection('04', 'Scope of Work', snapshot.scopeOfWork);
  renderSection('05', 'Deliverables', snapshot.deliverables);
  renderSection('06', 'Project Timeline', snapshot.timeline);

  // Section 07: Services & Pricing Table
  ensureSpace(90);
  page.rect(MARGIN_L, y - 3, 4, 14, '0.918 0.345 0.047');
  page.text('07. SERVICES & PRICING', MARGIN_L + 10, y, 10, 'F2', '0.13 0.15 0.18');
  y -= 20;

  // Table header
  page.rect(MARGIN_L, y - 6, CONTENT_W, 22, '0.125 0.145 0.180');
  page.text('Service & Description', MARGIN_L + 8, y + 2, 8.2, 'F2', '1 1 1');
  page.text('Qty', MARGIN_L + 248, y + 2, 8.2, 'F2', '1 1 1');
  page.text('Unit Price', MARGIN_L + 286, y + 2, 8.2, 'F2', '1 1 1');
  page.text('Disc.', MARGIN_L + 362, y + 2, 8.2, 'F2', '1 1 1');
  page.text('GST', MARGIN_L + 408, y + 2, 8.2, 'F2', '1 1 1');
  page.textRight('Line Total', MARGIN_L + CONTENT_W - 8, y + 2, 8.2, 'F2', '1 1 1');
  y -= 24;

  snapshot.lineItems.forEach((item, idx) => {
    const descLines = wrapText(item.description || item.category, 46).slice(0, 2);
    const rowH = Math.max(28, 18 + descLines.length * 10);
    ensureSpace(rowH + 6);
    const bg = idx % 2 === 0 ? '1 1 1' : '0.978 0.978 0.974';
    page.rect(MARGIN_L, y - rowH + 14, CONTENT_W, rowH, bg, '0.90 0.90 0.89');
    page.text(item.name.slice(0, 44), MARGIN_L + 8, y + 2, 8.3, 'F2', '0.13 0.15 0.18');
    let dy = y - 8;
    for (const dl of descLines) {
      page.text(dl, MARGIN_L + 8, dy, 7.2, 'F1', '0.45 0.49 0.55');
      dy -= 9;
    }
    page.text(String(item.quantity), MARGIN_L + 250, y + 2, 8.2, 'F1');
    page.text(formatRs(item.unitPrice), MARGIN_L + 286, y + 2, 8.0, 'F1');
    page.text(
      item.discountAmount > 0 ? formatRs(item.discountAmount) : '-',
      MARGIN_L + 356,
      y + 2,
      7.8,
      'F1'
    );
    page.text(
      item.taxApplicable ? `${item.taxRate}%` : 'Exempt',
      MARGIN_L + 408,
      y + 2,
      7.8,
      'F1'
    );
    page.textRight(formatRs(item.lineTotal), MARGIN_L + CONTENT_W - 8, y + 2, 8.2, 'F2');
    y -= rowH;
  });

  y -= 14;

  // Section 08: GST Breakdown & Summary Box
  ensureSpace(115);
  page.rect(MARGIN_L, y - 3, 4, 14, '0.918 0.345 0.047');
  page.text('08. GST BREAKDOWN & INVESTMENT SUMMARY', MARGIN_L + 10, y, 10, 'F2', '0.13 0.15 0.18');
  y -= 18;

  const boxW = 250;
  const boxX = MARGIN_L + CONTENT_W - boxW;
  const boxH = 104;
  page.rect(boxX, y - boxH + 14, boxW, boxH, '0.973 0.973 0.969', '0.898 0.898 0.890');
  const rows: Array<[string, string, boolean?]> = [
    ['Gross Subtotal', formatRs(snapshot.subtotal)],
    ['Total Discount', `- ${formatRs(snapshot.totalDiscount)}`],
    ['Taxable Value', formatRs(snapshot.taxableAmount)],
    ['Total GST (CGST + SGST / IGST)', formatRs(snapshot.totalTax)],
    ['Grand Total (INR)', formatRs(snapshot.grandTotal), true],
  ];
  let sy = y - 4;
  for (const [label, val, highlight] of rows) {
    if (highlight) {
      page.line(boxX + 10, sy + 10, boxX + boxW - 10, sy + 10, '0.918 0.345 0.047', 1);
      page.text(label, boxX + 12, sy - 4, 9.2, 'F2', '0.918 0.345 0.047');
      page.textRight(val, boxX + boxW - 12, sy - 4, 9.5, 'F2', '0.918 0.345 0.047');
    } else {
      page.text(label, boxX + 12, sy, 8.2, 'F1', '0.35 0.39 0.46');
      page.textRight(val, boxX + boxW - 12, sy, 8.2, 'F2', '0.13 0.15 0.18');
    }
    sy -= 18;
  }

  // Note next to summary
  page.text('Tax Note:', MARGIN_L + 10, y - 4, 8.5, 'F2', '0.13 0.15 0.18');
  page.text('All line items are priced exclusive of GST.', MARGIN_L + 10, y - 18, 8, 'F1', '0.40 0.44 0.52');
  page.text(`Currency: ${snapshot.currency}  |  GSTIN: ${companyGstin}`, MARGIN_L + 10, y - 31, 8, 'F1', '0.40 0.44 0.52');
  page.text(`Snapshot Version: v${snapshot.versionNumber}`, MARGIN_L + 10, y - 44, 8, 'F1', '0.40 0.44 0.52');
  y -= boxH + 8;

  renderSection('09', 'Payment Terms', snapshot.paymentTerms);
  renderSection('10', 'Terms & Conditions', snapshot.termsAndConditions);

  // Section 11: Authorized Signatory
  ensureSpace(105);
  page.rect(MARGIN_L, y - 3, 4, 14, '0.918 0.345 0.047');
  page.text('11. AUTHORIZED SIGNATORY', MARGIN_L + 10, y, 10, 'F2', '0.13 0.15 0.18');
  y -= 24;

  const sigW = (CONTENT_W - 24) / 2;
  page.rect(MARGIN_L, y - 62, sigW, 68, '0.985 0.985 0.983', '0.898 0.898 0.890');
  page.text(`FOR ${companyName.toUpperCase().slice(0, 32)}`, MARGIN_L + 12, y - 8, 7.8, 'F2', '0.40 0.44 0.52');
  page.line(MARGIN_L + 12, y - 38, MARGIN_L + sigW - 12, y - 38);
  page.text(snapshot.preparedBy, MARGIN_L + 12, y - 50, 8.5, 'F2', '0.13 0.15 0.18');
  page.text(snapshot.preparedByEmail, MARGIN_L + 12, y - 60, 7.2, 'F1', '0.45 0.49 0.55');

  const sig2X = MARGIN_L + sigW + 24;
  page.rect(sig2X, y - 62, sigW, 68, '0.985 0.985 0.983', '0.898 0.898 0.890');
  page.text(`ACCEPTED BY ${snapshot.clientName.toUpperCase().slice(0, 26)}`, sig2X + 12, y - 8, 7.8, 'F2', '0.40 0.44 0.52');
  page.line(sig2X + 12, y - 38, sig2X + sigW - 12, y - 38);
  page.text(snapshot.contactPerson || 'Authorized Signatory', sig2X + 12, y - 50, 8.5, 'F2', '0.13 0.15 0.18');
  page.text('Name, Designation & Date', sig2X + 12, y - 60, 7.2, 'F1', '0.45 0.49 0.55');

  // Add page numbers & footer to content pages (skip cover page numbering clutter)
  const totalPages = pages.length;
  for (let i = 1; i < totalPages; i++) {
    const p = pages[i];
    p.line(MARGIN_L, 42, MARGIN_L + CONTENT_W, 42, '0.88 0.88 0.87', 0.6);
    p.text(
      `${companyName}  |  ${snapshot.proposalNumber} (v${snapshot.versionNumber})${opts.isDemoMode ? '  |  DEMO SNAPSHOT' : ''}`,
      MARGIN_L,
      28,
      7.4,
      'F1',
      '0.45 0.49 0.55'
    );
    p.textRight(`Page ${i + 1} of ${totalPages}`, MARGIN_L + CONTENT_W, 28, 7.6, 'F2', '0.35 0.39 0.46');
  }

  // -------------------------------------------------------------
  // Assemble valid PDF 1.4 object stream
  // -------------------------------------------------------------
  const objects: string[] = [];
  const addObj = (body: string) => {
    objects.push(body);
    return objects.length; // 1-based object ID
  };

  const catalogId = addObj(''); // placeholder 1
  const pagesId = addObj(''); // placeholder 2
  const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

  const pageIds: number[] = [];
  for (const p of pages) {
    const streamData = p.commands.join('\n');
    const contentId = addObj(`<< /Length ${streamData.length} >>\nstream\n${streamData}\nendstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_W.toFixed(2)} ${PAGE_H.toFixed(2)}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  const encoder = new TextEncoder();
  const safeNum = snapshot.proposalNumber.replace(/[^A-Za-z0-9_-]/g, '_');
  return {
    bytes: encoder.encode(pdf),
    pageCount: totalPages,
    fileName: `${safeNum}_v${snapshot.versionNumber}.pdf`,
  };
}

export function downloadProposalPdf(
  snapshot: DemoProposalSnapshot,
  opts: GenerateProposalPdfOptions = {}
): { fileName: string; pageCount: number } {
  const result = generateProposalPdfBytes(snapshot, opts);
  const copy = new Uint8Array(result.bytes.length);
  copy.set(result.bytes);
  const blob = new Blob([copy], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = result.fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { fileName: result.fileName, pageCount: result.pageCount };
}

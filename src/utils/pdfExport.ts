import { jsPDF } from 'jspdf';
import type { ClinicSettings, MemoRecord, PaperSize } from '../types/memo';
import { calculateMemoTotals, formatDisplayDate, formatNumber, formatSlashDate } from './memoMath';

async function loadImageAsDataUrl(src: string): Promise<{ dataUrl: string; width: number; height: number } | null> {
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Image load failed'));
      img.src = src;
    });
    const fullW = img.naturalWidth || 173;
    const fullH = img.naturalHeight || 60;
    const cropW = Math.round(fullW * 0.67);
    const canvas = document.createElement('canvas');
    canvas.width = cropW;
    canvas.height = fullH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, cropW, fullH, 0, 0, cropW, fullH);
    return {
      dataUrl: canvas.toDataURL('image/png'),
      width: canvas.width,
      height: canvas.height,
    };
  } catch {
    return null;
  }
}

export async function exportMemoToPdf(
  memo: MemoRecord,
  settings: ClinicSettings,
  paperSize: PaperSize = memo.paperSize
): Promise<void> {
  const isA5 = paperSize === 'A5';
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: isA5 ? 'a5' : 'a4',
  });

  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = isA5 ? 9 : 13;
  const contentW = pageW - margin * 2;
  const totals = calculateMemoTotals(memo);

  // Top Modern Accent Strip
  doc.setFillColor(220, 38, 38);
  doc.rect(0, 0, pageW * 0.25, 2.2, 'F');
  doc.setFillColor(2, 132, 199);
  doc.rect(pageW * 0.25, 0, pageW * 0.25, 2.2, 'F');
  doc.setFillColor(15, 23, 42);
  doc.rect(pageW * 0.5, 0, pageW * 0.5, 2.2, 'F');

  let y = margin + 1;

  // Header Left: PONGU Logo + Clinic Subtitle/Address
  const logo = await loadImageAsDataUrl('/assets/aistudio/logo20_62919771.png');
  if (logo) {
    const logoH = isA5 ? 9.5 : 12;
    const logoW = logoH * (logo.width / logo.height);
    doc.addImage(logo.dataUrl, 'PNG', margin, y, logoW, logoH);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isA5 ? 16 : 20);
    doc.setTextColor(220, 38, 38);
    doc.text(settings.clinicName, margin, y + 7);
  }

  const hasCustomClinic =
    Boolean(settings.clinicName) && settings.clinicName.trim().toUpperCase() !== 'PONGU';
  let leftTextY = y + (isA5 ? 12.2 : 15);
  if (hasCustomClinic) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isA5 ? 7.4 : 8.8);
    doc.setTextColor(15, 23, 42);
    doc.text(settings.clinicName, margin, leftTextY);
    leftTextY += isA5 ? 3.2 : 3.8;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(isA5 ? 6.8 : 8.2);
  doc.setTextColor(51, 65, 85);
  doc.text(settings.subtitle, margin, leftTextY);
  doc.setTextColor(100, 116, 139);
  doc.text(`${settings.address} · ${settings.phone}`, margin, leftTextY + (isA5 ? 3.3 : 3.8));

  // Header Right: Experience + Title + Metadata Line
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(isA5 ? 7.8 : 9);
  doc.setTextColor(146, 64, 14);
  doc.text(settings.experienceLabel, pageW - margin, y + 3.5, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(isA5 ? 11 : 14);
  doc.setTextColor(15, 23, 42);
  const memoTitle =
    totals.returnedTotal > 0 ? 'Billing & Return Memo' : 'Patient Cash Memo';
  doc.text(memoTitle, pageW - margin, y + (isA5 ? 9 : 11), { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(isA5 ? 7 : 8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `${memo.memoNo || '-'}  ·  ${formatDisplayDate(memo.date) || '-'}  ·  ${paperSize}  ·  ${totals.status}`,
    pageW - margin,
    y + (isA5 ? 13.5 : 16),
    { align: 'right' }
  );

  y += isA5 ? 18 : 22;

  // Header hairline
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.line(margin, y, pageW - margin, y);
  y += 3.5;

  // Modern Rounded Patient Summary Panel
  const hasNote = memo.notes.trim() !== '';
  const panelH = hasNote ? (isA5 ? 27 : 33) : (isA5 ? 21 : 25.5);
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentW, panelH, 1.8, 1.8, 'FD');

  const padX = 3;
  const col1X = margin + padX;
  const col2X = margin + contentW * 0.52;
  const col3X = pageW - margin - padX;

  // Row 1 labels
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(isA5 ? 6 : 7);
  doc.setTextColor(100, 116, 139);
  doc.text('PATIENT NAME', col1X, y + 3.8);
  doc.text('AGE & SEX', col2X, y + 3.8);
  doc.text('MOBILE', col3X, y + 3.8, { align: 'right' });

  // Row 1 values
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(isA5 ? 8.2 : 10);
  doc.setTextColor(15, 23, 42);
  doc.text((memo.patientName || '-').toUpperCase(), col1X, y + (isA5 ? 7.6 : 8.5));

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(isA5 ? 7.5 : 9);
  const ageSex = [memo.age ? `${memo.age} ${memo.ageUnit}` : '-', memo.sex || ''].filter(Boolean).join(' · ');
  doc.text(ageSex, col2X, y + (isA5 ? 7.6 : 8.5));
  doc.text(memo.mobile || '-', col3X, y + (isA5 ? 7.6 : 8.5), { align: 'right' });

  // Divider inside panel
  const midY = y + (isA5 ? 10 : 11.5);
  doc.setDrawColor(226, 232, 240);
  doc.line(col1X, midY, col3X, midY);

  // Row 2 labels & values
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(isA5 ? 6 : 7);
  doc.setTextColor(100, 116, 139);
  doc.text('ADDRESS', col1X, midY + 3.5);
  doc.text('REQUESTED BY (DOCTOR)', margin + contentW * 0.42, midY + 3.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(isA5 ? 7.2 : 8.6);
  doc.setTextColor(30, 41, 59);
  const addrClipped = doc.splitTextToSize(memo.address || '-', contentW * 0.36)[0] || '-';
  doc.text(addrClipped, col1X, midY + (isA5 ? 7.2 : 8.2));

  doc.setFont('helvetica', 'bold');
  const docClipped = doc.splitTextToSize(memo.requestedBy || '-', contentW * 0.54)[0] || '-';
  doc.text(docClipped, margin + contentW * 0.42, midY + (isA5 ? 7.2 : 8.2));

  if (hasNote) {
    const noteY = midY + (isA5 ? 9.5 : 11.2);
    doc.setDrawColor(186, 230, 253);
    doc.line(col1X, noteY, col3X, noteY);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isA5 ? 6.4 : 7.5);
    doc.setTextColor(7, 89, 133);
    doc.text('NOTE / WARD:', col1X, noteY + 4);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    const noteClipped = doc.splitTextToSize(memo.notes.trim(), contentW - 28)[0] || '';
    doc.text(noteClipped, col1X + (isA5 ? 20 : 25), noteY + 4);
  }

  y += panelH + 4;

  // Modern Borderless-Sides Services Table
  const slW = isA5 ? 9 : 11;
  const qtyW = isA5 ? 12 : 16;
  const rateW = isA5 ? 18 : 24;
  const amtW = isA5 ? 24 : 32;
  const descW = contentW - slW - qtyW - rateW - amtW;

  const hdrH = isA5 ? 5.8 : 7;
  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentW, hdrH, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, pageW - margin, y);
  doc.line(margin, y + hdrH, pageW - margin, y + hdrH);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(isA5 ? 6.5 : 7.5);
  doc.setTextColor(71, 85, 105);
  const hdrTextY = y + hdrH / 2 + 1;
  doc.text('SL', margin + slW / 2, hdrTextY, { align: 'center' });
  doc.text('SERVICE / TEST DESCRIPTION', margin + slW + 1.5, hdrTextY);
  doc.text('QTY', margin + slW + descW + qtyW / 2, hdrTextY, { align: 'center' });
  doc.text('RATE', margin + slW + descW + qtyW + rateW - 1.5, hdrTextY, { align: 'right' });
  doc.text('AMOUNT (TK)', pageW - margin - 1.5, hdrTextY, { align: 'right' });
  y += hdrH;

  if (memo.items.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(isA5 ? 7.5 : 8.5);
    doc.setTextColor(148, 163, 184);
    doc.text('No services or diagnostic tests added.', pageW / 2, y + 6, { align: 'center' });
    y += 10;
  } else {
    for (let i = 0; i < memo.items.length; i++) {
      const item = memo.items[i];
      const activeQty = Math.max(0, item.quantity - item.returnedQty);
      const lineTotal = activeQty * item.unitPrice;
      const rowHeight = isA5 ? 8.2 : 9.5;
      const subMeta = [
        item.servId > 0 ? `#${item.servId}` : 'Custom Charge',
        item.room ? `Room ${item.room}` : '',
        item.category && item.category !== 'CUSTOM' ? item.category : '',
      ]
        .filter(Boolean)
        .join(' · ');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(isA5 ? 7 : 8.2);
      doc.setTextColor(148, 163, 184);
      doc.text(String(i + 1).padStart(2, '0'), margin + slW / 2, y + 3.8, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isA5 ? 7.6 : 9);
      doc.setTextColor(15, 23, 42);
      const itemName =
        item.returnedQty > 0 ? `${item.serviceName} (Ret: ${item.returnedQty})` : item.serviceName;
      doc.text(doc.splitTextToSize(itemName, descW - 3)[0] || '', margin + slW + 1.5, y + 3.8);

      if (subMeta) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(isA5 ? 6.1 : 7.2);
        doc.setTextColor(100, 116, 139);
        doc.text(subMeta, margin + slW + 1.5, y + (isA5 ? 6.8 : 7.8));
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(isA5 ? 7.4 : 8.8);
      doc.setTextColor(30, 41, 59);
      const qtyStr = item.returnedQty > 0 ? `${activeQty}/${item.quantity}` : String(item.quantity);
      doc.text(qtyStr, margin + slW + descW + qtyW / 2, y + 3.8, { align: 'center' });

      doc.setTextColor(100, 116, 139);
      doc.text(formatNumber(item.unitPrice), margin + slW + descW + qtyW + rateW - 1.5, y + 3.8, {
        align: 'right',
      });

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(formatNumber(lineTotal), pageW - margin - 1.5, y + 3.8, { align: 'right' });

      y += rowHeight;
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y, pageW - margin, y);
    }
  }

  y += 4;
  const blockStartY = y;

  // Left Column: Return Audit or Receipt Note + Signatures
  const leftW = contentW * 0.41;
  if (memo.returns.length > 0) {
    const retH = Math.min(28, 8 + memo.returns.length * 6);
    doc.setFillColor(255, 241, 242);
    doc.setDrawColor(254, 205, 211);
    doc.roundedRect(margin, blockStartY, leftW, retH, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isA5 ? 6.6 : 7.8);
    doc.setTextColor(159, 18, 57);
    doc.text('RETURN & REFUND AUDIT', margin + 2.5, blockStartY + 4);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(isA5 ? 6.1 : 7.2);
    let ry = blockStartY + 7.5;
    for (const ret of memo.returns.slice(0, 3)) {
      const txt = `${formatDisplayDate(ret.date)} · -${formatNumber(ret.totalReturned)} Tk (${ret.reason})`;
      doc.text(doc.splitTextToSize(txt, leftW - 5)[0] || '', margin + 2.5, ry);
      ry += 4;
    }
  } else {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, blockStartY, leftW, isA5 ? 16 : 19.5, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isA5 ? 6.8 : 7.8);
    doc.setTextColor(30, 41, 59);
    doc.text('Receipt Notes', margin + 2.5, blockStartY + 4.2);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(isA5 ? 6.2 : 7.3);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Total Services: ${memo.items.length}${memo.advanceDate ? ` · Adv Date: ${formatSlashDate(memo.advanceDate)}` : ''}`,
      margin + 2.5,
      blockStartY + 8.4
    );
    doc.text('Retain this memo for report collection.', margin + 2.5, blockStartY + 12.2);
  }

  // Right Column: Modern Color-Coded Sequential Breakdown
  const sumW = contentW * 0.54;
  const sumX = pageW - margin - sumW;
  const sumRowH = isA5 ? 5.6 : 6.6;

  const drawTotalRow = (
    label: string,
    val: string,
    fill: [number, number, number],
    textColor: [number, number, number],
    bold = true
  ) => {
    doc.setFillColor(...fill);
    doc.setDrawColor(226, 232, 240);
    doc.rect(sumX, y, sumW, sumRowH, 'FD');
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(isA5 ? 7.2 : 8.6);
    doc.setTextColor(...textColor);
    const ty = y + sumRowH / 2 + 1.1;
    doc.text(label, sumX + 2.5, ty);
    doc.text(val, sumX + sumW - 2.5, ty, { align: 'right' });
    y += sumRowH;
  };

  drawTotalRow('Grand Total', `${formatNumber(totals.grossTotal)} Tk`, [255, 251, 235], [120, 53, 15]);

  if (totals.returnedTotal > 0) {
    drawTotalRow('Returned', `-${formatNumber(totals.returnedTotal)} Tk`, [255, 241, 242], [190, 18, 60]);
    drawTotalRow('Net Total', `${formatNumber(totals.netTotal)} Tk`, [241, 245, 249], [15, 23, 42]);
  }

  const advLabel = memo.advanceDate ? `Advance (${formatSlashDate(memo.advanceDate)})` : 'Advance';
  drawTotalRow(advLabel, `${formatNumber(memo.advance)} Tk`, [254, 242, 242], [185, 28, 28]);
  drawTotalRow('Discount', `${formatNumber(memo.discount)} Tk`, [254, 252, 232], [120, 53, 15]);
  drawTotalRow('Payable Amount', `${formatNumber(totals.payableAmount)} Tk`, [240, 249, 255], [12, 74, 110]);
  drawTotalRow('Paid', `${formatNumber(memo.paid)} Tk`, [236, 253, 245], [6, 78, 59]);
  drawTotalRow(
    'CURRENT DUE',
    `${formatNumber(totals.dueAmount)} Tk`,
    totals.dueAmount > 0 ? [254, 226, 226] : [209, 250, 229],
    totals.dueAmount > 0 ? [185, 28, 28] : [6, 95, 70]
  );

  if (totals.refundDue > 0) {
    drawTotalRow('Refund Due', `${formatNumber(totals.refundDue)} Tk`, [255, 228, 230], [159, 18, 57]);
  }

  // Signatures under Left Box
  const sigY = Math.max(y - 1, blockStartY + 24);
  doc.setDrawColor(203, 213, 225);
  const halfSig = (leftW - 4) / 2;
  doc.line(margin, sigY, margin + halfSig, sigY);
  doc.line(margin + halfSig + 4, sigY, margin + leftW, sigY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(isA5 ? 6.2 : 7.2);
  doc.setTextColor(100, 116, 139);
  doc.text('Receiver Signature', margin + halfSig / 2, sigY + 3.2, { align: 'center' });
  doc.text('Authorized Sign', margin + halfSig + 4 + halfSig / 2, sigY + 3.2, { align: 'center' });

  // Quiet Footer
  const footerY = Math.max(sigY + 9, pageH - margin - 2);
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, footerY - 3.5, pageW - margin, footerY - 3.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(isA5 ? 6.6 : 7.6);
  doc.setTextColor(100, 116, 139);
  doc.text(`Printed By: ${memo.printedBy || settings.defaultOperator}`, margin, footerY);
  doc.text(`${settings.clinicName} · ${settings.experienceLabel}`, pageW - margin, footerY, {
    align: 'right',
  });

  const safeName = (memo.patientName || 'Patient').replace(/[^a-zA-Z0-9_-]+/g, '_');
  doc.save(`${memo.memoNo}_${safeName}_${paperSize}.pdf`);
}

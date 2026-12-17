import { jsPDF } from 'jspdf';
import type {
  ClinicSettings,
  DischargeCertificateRecord,
  PharmacySaleRecord,
  PrescriptionRecord,
  VaultState,
} from '../types/memo';
import {
  buildDepartmentReportData,
  calculatePharmacySaleTotals,
  DEPARTMENT_META,
  type DepartmentReportFilter,
} from './hospitalLogic';
import { formatDisplayDate, formatNumber } from './memoMath';

async function loadPonguLogoDataUrl(): Promise<{ dataUrl: string; width: number; height: number } | null> {
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Logo load failed'));
      img.src = '/assets/aistudio/logo20_62919771.png';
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

async function drawA4Header(
  doc: jsPDF,
  settings: ClinicSettings,
  title: string,
  docRef: string,
  dateStr: string
): Promise<number> {
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 13;

  doc.setFillColor(220, 38, 38);
  doc.rect(0, 0, pageW * 0.25, 2.2, 'F');
  doc.setFillColor(2, 132, 199);
  doc.rect(pageW * 0.25, 0, pageW * 0.25, 2.2, 'F');
  doc.setFillColor(15, 23, 42);
  doc.rect(pageW * 0.5, 0, pageW * 0.5, 2.2, 'F');

  let y = 14;
  const logo = await loadPonguLogoDataUrl();
  if (logo) {
    const logoH = 11;
    const logoW = logoH * (logo.width / logo.height);
    doc.addImage(logo.dataUrl, 'PNG', margin, y - 3, logoW, logoH);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.setTextColor(220, 38, 38);
    doc.text(settings.clinicName, margin, y + 4);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(220, 38, 38);
  doc.text(settings.experienceLabel.toUpperCase(), pageW - margin, y, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(title, pageW - margin, y + 5.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`${docRef}  |  Date: ${formatDisplayDate(dateStr)}`, pageW - margin, y + 10, { align: 'right' });

  doc.setFontSize(8);
  doc.text(settings.subtitle || 'Diagnostic & Hospital Desk', margin, y + 10.5);
  doc.text([settings.address, settings.phone].filter(Boolean).join(' · '), margin, y + 14.5);

  y += 18;
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, pageW - margin, y);
  return y + 5;
}

export async function exportPrescriptionPdf(
  rx: PrescriptionRecord,
  settings: ClinicSettings
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 13;
  const contentW = pageW - margin * 2;

  let y = await drawA4Header(doc, settings, 'OUT-DOOR PRESCRIPTION (Rx)', rx.rxNo, rx.date);

  // Patient + Doctor Box
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y, contentW, 24, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Patient: ${rx.patientName || '—'} (${rx.patientId})`, margin + 3, y + 6);
  doc.text(`Dr: ${rx.doctorName}`, pageW - margin - 3, y + 6, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Age/Sex: ${rx.patientAge ? `${rx.patientAge} ${rx.patientAgeUnit}` : '—'}${rx.patientSex ? ` · ${rx.patientSex}` : ''}   |   Mobile: ${rx.patientMobile || '—'}`,
    margin + 3,
    y + 12
  );
  doc.text(rx.doctorQualification || '', pageW - margin - 3, y + 12, { align: 'right' });
  doc.text(`Vitals: ${rx.vitals || '—'}`, margin + 3, y + 18.5);
  y += 30;

  if (rx.complaints || rx.diagnosis) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(`Chief Complaints: `, margin, y);
    doc.setFont('helvetica', 'normal');
    doc.text(rx.complaints || '—', margin + 32, y, { maxWidth: contentW - 32 });
    y += 7;
    doc.setFont('helvetica', 'bold');
    doc.text(`Diagnosis: `, margin, y);
    doc.setFont('helvetica', 'normal');
    doc.text(rx.diagnosis || '—', margin + 20, y, { maxWidth: contentW - 20 });
    y += 9;
  }

  // Rx Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(2, 132, 199);
  doc.text('Rx — Prescribed Medicines', margin, y);
  y += 5;

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentW, 7, 'F');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text('SL', margin + 2, y + 4.8);
  doc.text('Medicine & Strength', margin + 12, y + 4.8);
  doc.text('Dosage', margin + 100, y + 4.8);
  doc.text('Duration', margin + 128, y + 4.8);
  doc.text('Instruction', margin + 155, y + 4.8);
  y += 8.5;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  rx.medicines.forEach((m, idx) => {
    doc.text(String(idx + 1), margin + 2, y);
    doc.setFont('helvetica', 'bold');
    doc.text(`${m.medicineName} ${m.strength}`.trim(), margin + 12, y);
    doc.setFont('helvetica', 'normal');
    doc.text(m.dosage || '—', margin + 100, y);
    doc.text(m.duration || '—', margin + 128, y);
    doc.text(m.instruction || '—', margin + 155, y);
    y += 6.5;
  });

  if (rx.advisedTests.length > 0) {
    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Advised Diagnostic Tests / Investigations:', margin, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(rx.advisedTests.join(', '), margin, y, { maxWidth: contentW });
    y += 10;
  }

  if (rx.advice || rx.followUpDate) {
    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(`Advice: ${rx.advice || 'Follow instructions carefully'}`, margin, y, { maxWidth: contentW });
    y += 6;
    if (rx.followUpDate) {
      doc.text(`Next Follow-Up: ${formatDisplayDate(rx.followUpDate)}`, margin, y);
    }
  }

  doc.setDrawColor(203, 213, 225);
  doc.line(margin, pageH - 18, pageW - margin, pageH - 18);
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Prepared By: ${rx.createdBy}  |  Patient ID: ${rx.patientId}`, margin, pageH - 12);
  doc.text('Consultant Signature', pageW - margin, pageH - 12, { align: 'right' });

  doc.save(`${rx.rxNo}_${rx.patientId}.pdf`);
}

export async function exportPharmacySalePdf(
  sale: PharmacySaleRecord,
  settings: ClinicSettings
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 13;
  const contentW = pageW - margin * 2;
  const totals = calculatePharmacySaleTotals(sale);

  let y = await drawA4Header(doc, settings, 'HOSPITAL PHARMACY MEMO', sale.invoiceNo, sale.date);

  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y, contentW, 18, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(`Patient: ${sale.patientName || 'Walk-in'} (${sale.patientId || 'Walk-in'})`, margin + 3, y + 6);
  doc.text(`Prescribed By: ${sale.doctorName || '—'}`, pageW - margin - 3, y + 6, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Mobile: ${sale.patientMobile || '—'}`, margin + 3, y + 12.5);
  y += 24;

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentW, 7, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('SL', margin + 2, y + 4.8);
  doc.text('Medicine', margin + 12, y + 4.8);
  doc.text('Form', margin + 100, y + 4.8);
  doc.text('Qty', margin + 130, y + 4.8, { align: 'right' });
  doc.text('Rate', margin + 155, y + 4.8, { align: 'right' });
  doc.text('Amount (Tk)', pageW - margin - 2, y + 4.8, { align: 'right' });
  y += 9;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(15, 23, 42);
  sale.items.forEach((line, idx) => {
    const activeQty = Math.max(0, line.quantity - line.returnedQty);
    doc.text(String(idx + 1), margin + 2, y);
    doc.text(line.medicineName, margin + 12, y);
    doc.text(line.form, margin + 100, y);
    doc.text(String(activeQty), margin + 130, y, { align: 'right' });
    doc.text(`${formatNumber(line.unitPrice)}`, margin + 155, y, { align: 'right' });
    doc.text(`${formatNumber(activeQty * line.unitPrice)}`, pageW - margin - 2, y, { align: 'right' });
    y += 6.5;
  });

  y += 6;
  const xLabel = pageW - margin - 52;
  const xVal = pageW - margin - 2;
  doc.setFontSize(9);
  doc.text('Net Medicine Total:', xLabel, y);
  doc.text(`${formatNumber(totals.net)} Tk`, xVal, y, { align: 'right' });
  y += 5.5;
  doc.text('Discount:', xLabel, y);
  doc.text(`${formatNumber(totals.discount)} Tk`, xVal, y, { align: 'right' });
  y += 5.5;
  doc.setFont('helvetica', 'bold');
  doc.text('Payable:', xLabel, y);
  doc.text(`${formatNumber(totals.payable)} Tk`, xVal, y, { align: 'right' });
  y += 5.5;
  doc.text('Paid:', xLabel, y);
  doc.text(`${formatNumber(totals.paid)} Tk`, xVal, y, { align: 'right' });
  y += 5.5;
  doc.text('Due:', xLabel, y);
  doc.text(`${formatNumber(totals.due)} Tk`, xVal, y, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Printed By: ${sale.printedBy}`, margin, pageH - 12);
  doc.save(`${sale.invoiceNo}_${sale.patientId || 'pharmacy'}.pdf`);
}

export async function exportDischargeCertificatePdf(
  cert: DischargeCertificateRecord,
  settings: ClinicSettings
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 13;
  const contentW = pageW - margin * 2;

  let y = await drawA4Header(doc, settings, 'HOSPITAL DISCHARGE CERTIFICATE', cert.certificateNo, cert.date);

  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y, contentW, 28, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Patient Name: ${cert.patientName}`, margin + 3, y + 6.5);
  doc.text(`Patient ID: ${cert.patientId}`, pageW - margin - 3, y + 6.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Age/Sex: ${cert.patientAge ? `${cert.patientAge} ${cert.patientAgeUnit}` : '—'} · ${cert.patientSex || '—'}   |   Mobile: ${cert.patientMobile || '—'}`,
    margin + 3,
    y + 12.5
  );
  doc.text(`Ward / Cabin: ${cert.wardOrCabin || '—'}`, pageW - margin - 3, y + 12.5, { align: 'right' });
  doc.text(
    `Admitted: ${formatDisplayDate(cert.admissionDate)}   |   Discharged: ${formatDisplayDate(cert.dischargeDate)}`,
    margin + 3,
    y + 18.5
  );
  doc.text(`Consultant: ${cert.doctorName}`, pageW - margin - 3, y + 18.5, { align: 'right' });
  doc.text(`Condition at Discharge: ${cert.conditionAtDischarge}`, margin + 3, y + 24.5);
  y += 35;

  const sections: Array<[string, string]> = [
    ['Final Diagnosis', cert.finalDiagnosis],
    ['Clinical Summary & Investigations', cert.clinicalSummary],
    ['Treatment / Operation Performed', cert.treatmentGiven],
    ['Medications on Discharge', cert.dischargeMedicines],
    ['Follow-Up & Instructions', cert.followUpAdvice],
  ];

  for (const [heading, body] of sections) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(2, 132, 199);
    doc.text(heading, margin, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(15, 23, 42);
    const lines = doc.splitTextToSize(body || '—', contentW) as string[];
    doc.text(lines, margin, y);
    y += Math.max(8, lines.length * 4.5 + 4);
  }

  doc.setDrawColor(203, 213, 225);
  doc.line(margin, pageH - 20, pageW - margin, pageH - 20);
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Issued By: ${cert.issuedBy}`, margin, pageH - 13);
  doc.text(`Authorized Medical Officer / ${cert.doctorName}`, pageW - margin, pageH - 13, { align: 'right' });

  doc.save(`${cert.certificateNo}_${cert.patientId}.pdf`);
}

export async function exportDepartmentReportA4Pdf(
  vault: VaultState,
  filter: DepartmentReportFilter
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 13;
  const contentW = pageW - margin * 2;
  const data = buildDepartmentReportData(vault, filter);
  const sectionTitles: Record<DepartmentReportFilter['section'], string> = {
    reception: 'OUT-DOOR RECEPTION & APPOINTMENTS REPORT (A4)',
    doctors: 'DOCTOR-WISE & PRESCRIPTION REPORT (A4)',
    diagnostic: 'DIAGNOSTIC MEMO SECTION REPORT (A4)',
    hospital: 'HOSPITAL MEMO SECTION REPORT (A4)',
    pharmacy: 'HOSPITAL PHARMACY SALE REPORT (A4)',
    discharge: 'DISCHARGE CERTIFICATE REGISTER (A4)',
  };

  let y = await drawA4Header(
    doc,
    vault.settings,
    sectionTitles[filter.section],
    `RPT-${filter.section.toUpperCase()}`,
    new Date().toISOString().slice(0, 10)
  );

  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  const docFilterLabel =
    filter.doctorId === 'ALL'
      ? 'All Doctors'
      : (vault.doctors ?? []).find((d) => d.id === filter.doctorId)?.name ?? 'Selected Doctor';
  doc.text(
    `Date Range: ${filter.fromDate || 'Beginning'} to ${filter.toDate || 'Today'}   |   Doctor Filter: ${docFilterLabel}`,
    margin,
    y
  );
  y += 7;

  const drawRow = (cols: string[], widths: number[], bold = false) => {
    if (y > pageH - 22) {
      doc.addPage();
      y = 16;
    }
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    let x = margin + 2;
    cols.forEach((col, i) => {
      doc.text(String(col).slice(0, 42), x, y);
      x += widths[i];
    });
    y += 5.5;
  };

  if (filter.section === 'reception') {
    drawRow(['Serial', 'Patient ID', 'Patient Name', 'Doctor', 'Fee (Tk)', 'Status'], [16, 28, 42, 46, 22, 26], true);
    data.appointments.forEach((a) =>
      drawRow(
        [`#${a.serialNo}`, a.patientId, a.patientName, a.doctorName, String(a.visitFee), a.status],
        [16, 28, 42, 46, 22, 26]
      )
    );
    y += 4;
    drawRow(
      [
        `Total Visits: ${data.receptionTotals.total}`,
        `Confirmed: ${data.receptionTotals.confirmed}`,
        `Pending: ${data.receptionTotals.pending}`,
        `Collected: ${formatNumber(data.receptionTotals.feeCollected)} Tk`,
        '',
        '',
      ],
      [34, 34, 34, 48, 10, 10],
      true
    );
  } else if (filter.section === 'doctors') {
    drawRow(['Rx No', 'Date', 'Patient ID', 'Patient Name', 'Doctor', 'Diagnosis'], [28, 22, 28, 36, 42, 28], true);
    data.prescriptions.forEach((p) =>
      drawRow([p.rxNo, p.date, p.patientId, p.patientName, p.doctorName, p.diagnosis || '—'], [28, 22, 28, 36, 42, 28])
    );
  } else if (filter.section === 'diagnostic' || filter.section === 'hospital') {
    const list = filter.section === 'diagnostic' ? data.diagnosticMemos : data.hospitalMemos;
    const summary = filter.section === 'diagnostic' ? data.diagnosticTotals : data.hospitalTotals;
    drawRow(['Memo No', 'Date', 'Patient ID', 'Patient', 'Doctor', 'Net / Paid / Due'], [28, 22, 28, 34, 36, 36], true);
    list.forEach((m) => {
      const amt = m.items.reduce((s, l) => s + Math.max(0, l.quantity - l.returnedQty) * l.unitPrice, 0);
      drawRow(
        [m.memoNo, m.date, m.patientId || 'Walk-in', m.patientName, m.requestedBy || '—', `${formatNumber(amt)} Tk`],
        [28, 22, 28, 34, 36, 36]
      );
    });
    y += 4;
    drawRow(
      [
        `Memos: ${summary.count}`,
        `Net: ${formatNumber(summary.net)} Tk`,
        `Collected: ${formatNumber(summary.paid)} Tk`,
        `Due: ${formatNumber(summary.due)} Tk`,
        `Ret: ${formatNumber(summary.returned)} Tk`,
        '',
      ],
      [28, 38, 42, 36, 34, 4],
      true
    );
  } else if (filter.section === 'pharmacy') {
    drawRow(['Invoice', 'Date', 'Patient ID', 'Patient', 'Payable', 'Paid / Due'], [28, 22, 28, 44, 28, 34], true);
    data.pharmacySales.forEach((s) => {
      const t = calculatePharmacySaleTotals(s);
      drawRow(
        [s.invoiceNo, s.date, s.patientId || 'Walk-in', s.patientName || 'Walk-in', `${formatNumber(t.payable)} Tk`, `${formatNumber(t.paid)} / ${formatNumber(t.due)}`],
        [28, 22, 28, 44, 28, 34]
      );
    });
    y += 4;
    drawRow(
      [
        `Sales: ${data.pharmacyTotals.count}`,
        `Net: ${formatNumber(data.pharmacyTotals.net)} Tk`,
        `Paid: ${formatNumber(data.pharmacyTotals.paid)} Tk`,
        `Due: ${formatNumber(data.pharmacyTotals.due)} Tk`,
        '',
        '',
      ],
      [30, 42, 42, 42, 10, 10],
      true
    );
  } else if (filter.section === 'discharge') {
    drawRow(['Cert No', 'Patient ID', 'Patient Name', 'Doctor', 'Admit -> Disch', 'Condition'], [28, 28, 38, 38, 32, 20], true);
    data.discharges.forEach((d) =>
      drawRow(
        [d.certificateNo, d.patientId, d.patientName, d.doctorName, `${d.admissionDate} / ${d.dischargeDate}`, d.conditionAtDischarge],
        [28, 28, 38, 38, 32, 20]
      )
    );
  }

  doc.setDrawColor(203, 213, 225);
  doc.line(margin, pageH - 16, pageW - margin, pageH - 16);
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated by ${DEPARTMENT_META.reports.label} · ${vault.settings.clinicName}`, margin, pageH - 10);

  doc.save(`PONGU_${filter.section}_report_A4.pdf`);
}

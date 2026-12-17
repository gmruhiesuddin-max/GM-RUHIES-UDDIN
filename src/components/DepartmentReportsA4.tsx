import React, { useMemo, useState } from 'react';
import { FileDown, FileSpreadsheet, Printer } from 'lucide-react';
import type { VaultState } from '../types/memo';
import {
  buildDepartmentReportData,
  calculatePharmacySaleTotals,
  type DepartmentReportFilter,
  type ReportSectionKey,
} from '../utils/hospitalLogic';
import { exportDepartmentReportA4Pdf } from '../utils/hospitalPdf';
import { calculateMemoTotals, formatDisplayDate, formatNumber } from '../utils/memoMath';
import { PonguLogo } from './PonguLogo';

interface DepartmentReportsA4Props {
  vault: VaultState;
  activeOperatorName: string;
  onPrintA4Report: (filter: DepartmentReportFilter) => void;
}

const SECTION_TABS: Array<{ id: ReportSectionKey; label: string; title: string }> = [
  { id: 'reception', label: 'Out-Door Reception', title: 'Out-Door Reception & Visit Report' },
  { id: 'doctors', label: 'Doctors & Rx', title: 'Doctor-Wise & Prescription Report' },
  { id: 'diagnostic', label: 'Diagnostic Memo', title: 'Diagnostic Memo Section Report' },
  { id: 'hospital', label: 'Hospital Memo', title: 'Hospital Memo Section Report' },
  { id: 'pharmacy', label: 'Hospital Pharmacy', title: 'Hospital Pharmacy Sales Report' },
  { id: 'discharge', label: 'Discharge Register', title: 'Discharge Certificate Register' },
];

export const PrintableDepartmentReportA4: React.FC<{
  vault: VaultState;
  filter: DepartmentReportFilter;
  activeOperatorName: string;
}> = ({ vault, filter, activeOperatorName }) => {
  const data = useMemo(() => buildDepartmentReportData(vault, filter), [vault, filter]);
  const doctors = vault.doctors ?? [];
  const docLabel =
    filter.doctorId === 'ALL'
      ? 'All Doctors'
      : doctors.find((d) => d.id === filter.doctorId)?.name ?? 'Selected Doctor';
  const sectionInfo = SECTION_TABS.find((s) => s.id === filter.section) ?? SECTION_TABS[0];

  return (
    <article
      data-testid="a4-department-report-sheet"
      className="bg-white text-slate-900 rounded-xl border border-slate-200 shadow-sm max-w-[210mm] mx-auto overflow-hidden print:rounded-none print:shadow-none print:border-none text-xs"
    >
      <div className="h-1.5 w-full bg-slate-900 flex">
        <div className="w-1/4 bg-red-600" />
        <div className="w-1/4 bg-sky-600" />
        <div className="flex-1 bg-slate-900" />
      </div>

      <div className="p-6 sm:p-8 space-y-5">
        <header className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200">
          <div>
            <PonguLogo heightClass="h-9" variant="paper" />
            <p className="text-[11px] text-slate-600 mt-1">
              {vault.settings.subtitle} · {vault.settings.address} · {vault.settings.phone}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-bold uppercase tracking-wider text-red-600">
              {vault.settings.experienceLabel}
            </p>
            <h3 className="font-display text-base font-bold text-slate-900">
              {sectionInfo.title} (A4)
            </h3>
            <p className="text-[11px] font-mono text-slate-500">
              Range: {filter.fromDate || 'All'} → {filter.toDate || 'Today'} · Doctor: {docLabel}
            </p>
          </div>
        </header>

        {/* Section-Specific Table & Totals */}
        {filter.section === 'reception' && (
          <>
            <div className="grid grid-cols-4 gap-3 text-center">
              <div className="rounded border border-slate-200 bg-slate-50 p-2">
                <div className="text-[10px] text-slate-500">Total Visits</div>
                <div className="font-mono text-sm font-bold">{data.receptionTotals.total}</div>
              </div>
              <div className="rounded border border-emerald-200 bg-emerald-50 p-2">
                <div className="text-[10px] text-emerald-700">Confirmed</div>
                <div className="font-mono text-sm font-bold text-emerald-800">{data.receptionTotals.confirmed}</div>
              </div>
              <div className="rounded border border-amber-200 bg-amber-50 p-2">
                <div className="text-[10px] text-amber-700">Pending</div>
                <div className="font-mono text-sm font-bold text-amber-800">{data.receptionTotals.pending}</div>
              </div>
              <div className="rounded border border-sky-200 bg-sky-50 p-2">
                <div className="text-[10px] text-sky-700">Visit Fee Collected</div>
                <div className="font-mono text-sm font-bold text-sky-900">
                  {formatNumber(data.receptionTotals.feeCollected)} Tk
                </div>
              </div>
            </div>

            <table className="w-full border-collapse text-left text-[11px]">
              <thead>
                <tr className="bg-slate-100 border-y border-slate-300 font-semibold text-slate-700">
                  <th className="py-1.5 px-2">SL</th>
                  <th className="py-1.5 px-2">Date</th>
                  <th className="py-1.5 px-2">Patient ID</th>
                  <th className="py-1.5 px-2">Patient Name</th>
                  <th className="py-1.5 px-2">Doctor</th>
                  <th className="py-1.5 px-2 text-right">Fee (Tk)</th>
                  <th className="py-1.5 px-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {data.appointments.map((a) => (
                  <tr key={a.id}>
                    <td className="py-1.5 px-2 font-mono">#{a.serialNo}</td>
                    <td className="py-1.5 px-2 font-mono">{formatDisplayDate(a.date)}</td>
                    <td className="py-1.5 px-2 font-mono font-semibold">{a.patientId}</td>
                    <td className="py-1.5 px-2 font-medium">{a.patientName}</td>
                    <td className="py-1.5 px-2">{a.doctorName}</td>
                    <td className="py-1.5 px-2 text-right font-mono">{formatNumber(a.visitFee)}</td>
                    <td className="py-1.5 px-2 text-right font-semibold">{a.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {filter.section === 'doctors' && (
          <table className="w-full border-collapse text-left text-[11px]">
            <thead>
              <tr className="bg-slate-100 border-y border-slate-300 font-semibold text-slate-700">
                <th className="py-1.5 px-2">Rx No</th>
                <th className="py-1.5 px-2">Date</th>
                <th className="py-1.5 px-2">Patient ID</th>
                <th className="py-1.5 px-2">Patient</th>
                <th className="py-1.5 px-2">Doctor</th>
                <th className="py-1.5 px-2">Diagnosis &amp; Advised Tests</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {data.prescriptions.map((p) => (
                <tr key={p.id}>
                  <td className="py-1.5 px-2 font-mono font-semibold">{p.rxNo}</td>
                  <td className="py-1.5 px-2 font-mono">{formatDisplayDate(p.date)}</td>
                  <td className="py-1.5 px-2 font-mono">{p.patientId}</td>
                  <td className="py-1.5 px-2 font-medium">{p.patientName}</td>
                  <td className="py-1.5 px-2">{p.doctorName}</td>
                  <td className="py-1.5 px-2">
                    {p.diagnosis || '—'}
                    {p.advisedTests.length > 0 ? ` (${p.advisedTests.join(', ')})` : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {(filter.section === 'diagnostic' || filter.section === 'hospital') && (() => {
          const list = filter.section === 'diagnostic' ? data.diagnosticMemos : data.hospitalMemos;
          const summary = filter.section === 'diagnostic' ? data.diagnosticTotals : data.hospitalTotals;
          return (
            <>
              <div className="grid grid-cols-4 gap-3 text-center">
                <div className="rounded border border-slate-200 bg-slate-50 p-2">
                  <div className="text-[10px] text-slate-500">Memos</div>
                  <div className="font-mono text-sm font-bold">{summary.count}</div>
                </div>
                <div className="rounded border border-amber-200 bg-amber-50 p-2">
                  <div className="text-[10px] text-amber-800">Net Billed</div>
                  <div className="font-mono text-sm font-bold text-amber-900">{formatNumber(summary.net)} Tk</div>
                </div>
                <div className="rounded border border-emerald-200 bg-emerald-50 p-2">
                  <div className="text-[10px] text-emerald-700">Collected</div>
                  <div className="font-mono text-sm font-bold text-emerald-800">{formatNumber(summary.paid)} Tk</div>
                </div>
                <div className="rounded border border-red-200 bg-red-50 p-2">
                  <div className="text-[10px] text-red-700">Current Due</div>
                  <div className="font-mono text-sm font-bold text-red-800">{formatNumber(summary.due)} Tk</div>
                </div>
              </div>

              <table className="w-full border-collapse text-left text-[11px]">
                <thead>
                  <tr className="bg-slate-100 border-y border-slate-300 font-semibold text-slate-700">
                    <th className="py-1.5 px-2">Memo No</th>
                    <th className="py-1.5 px-2">Date</th>
                    <th className="py-1.5 px-2">Patient ID</th>
                    <th className="py-1.5 px-2">Patient</th>
                    <th className="py-1.5 px-2">Doctor</th>
                    <th className="py-1.5 px-2 text-right">Net</th>
                    <th className="py-1.5 px-2 text-right">Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {list.map((m) => {
                    const t = calculateMemoTotals(m);
                    return (
                      <tr key={m.id}>
                        <td className="py-1.5 px-2 font-mono font-semibold">{m.memoNo}</td>
                        <td className="py-1.5 px-2 font-mono">{formatDisplayDate(m.date)}</td>
                        <td className="py-1.5 px-2 font-mono">{m.patientId || 'Walk-in'}</td>
                        <td className="py-1.5 px-2 font-medium">{m.patientName}</td>
                        <td className="py-1.5 px-2">{m.requestedBy || '—'}</td>
                        <td className="py-1.5 px-2 text-right font-mono">{formatNumber(t.netTotal)}</td>
                        <td className="py-1.5 px-2 text-right font-mono">{formatNumber(t.dueAmount)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </>
          );
        })()}

        {filter.section === 'pharmacy' && (
          <>
            <div className="grid grid-cols-4 gap-3 text-center">
              <div className="rounded border border-slate-200 bg-slate-50 p-2">
                <div className="text-[10px] text-slate-500">Invoices</div>
                <div className="font-mono text-sm font-bold">{data.pharmacyTotals.count}</div>
              </div>
              <div className="rounded border border-amber-200 bg-amber-50 p-2">
                <div className="text-[10px] text-amber-800">Net Sale</div>
                <div className="font-mono text-sm font-bold">{formatNumber(data.pharmacyTotals.net)} Tk</div>
              </div>
              <div className="rounded border border-emerald-200 bg-emerald-50 p-2">
                <div className="text-[10px] text-emerald-700">Paid</div>
                <div className="font-mono text-sm font-bold text-emerald-800">{formatNumber(data.pharmacyTotals.paid)} Tk</div>
              </div>
              <div className="rounded border border-red-200 bg-red-50 p-2">
                <div className="text-[10px] text-red-700">Due</div>
                <div className="font-mono text-sm font-bold text-red-800">{formatNumber(data.pharmacyTotals.due)} Tk</div>
              </div>
            </div>

            <table className="w-full border-collapse text-left text-[11px]">
              <thead>
                <tr className="bg-slate-100 border-y border-slate-300 font-semibold text-slate-700">
                  <th className="py-1.5 px-2">Invoice</th>
                  <th className="py-1.5 px-2">Date</th>
                  <th className="py-1.5 px-2">Patient ID</th>
                  <th className="py-1.5 px-2">Patient</th>
                  <th className="py-1.5 px-2">Doctor</th>
                  <th className="py-1.5 px-2 text-right">Payable</th>
                  <th className="py-1.5 px-2 text-right">Paid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {data.pharmacySales.map((s) => {
                  const t = calculatePharmacySaleTotals(s);
                  return (
                    <tr key={s.id}>
                      <td className="py-1.5 px-2 font-mono font-semibold">{s.invoiceNo}</td>
                      <td className="py-1.5 px-2 font-mono">{formatDisplayDate(s.date)}</td>
                      <td className="py-1.5 px-2 font-mono">{s.patientId || 'Walk-in'}</td>
                      <td className="py-1.5 px-2 font-medium">{s.patientName}</td>
                      <td className="py-1.5 px-2">{s.doctorName || '—'}</td>
                      <td className="py-1.5 px-2 text-right font-mono">{formatNumber(t.payable)}</td>
                      <td className="py-1.5 px-2 text-right font-mono">{formatNumber(t.paid)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        )}

        {filter.section === 'discharge' && (
          <table className="w-full border-collapse text-left text-[11px]">
            <thead>
              <tr className="bg-slate-100 border-y border-slate-300 font-semibold text-slate-700">
                <th className="py-1.5 px-2">Certificate No</th>
                <th className="py-1.5 px-2">Patient ID</th>
                <th className="py-1.5 px-2">Patient Name</th>
                <th className="py-1.5 px-2">Doctor</th>
                <th className="py-1.5 px-2">Admit → Disch</th>
                <th className="py-1.5 px-2">Condition</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {data.discharges.map((d) => (
                <tr key={d.id}>
                  <td className="py-1.5 px-2 font-mono font-semibold">{d.certificateNo}</td>
                  <td className="py-1.5 px-2 font-mono">{d.patientId}</td>
                  <td className="py-1.5 px-2 font-medium">{d.patientName}</td>
                  <td className="py-1.5 px-2">{d.doctorName}</td>
                  <td className="py-1.5 px-2 font-mono">
                    {formatDisplayDate(d.admissionDate)} → {formatDisplayDate(d.dischargeDate)}
                  </td>
                  <td className="py-1.5 px-2 font-semibold">{d.conditionAtDischarge}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <footer className="pt-4 border-t border-slate-200 flex justify-between text-[10px] text-slate-500">
          <span>Prepared By: {activeOperatorName}</span>
          <span>{vault.settings.clinicName} · Section-Wise A4 Report</span>
        </footer>
      </div>
    </article>
  );
};

export const DepartmentReportsA4: React.FC<DepartmentReportsA4Props> = ({
  vault,
  activeOperatorName,
  onPrintA4Report,
}) => {
  const [section, setSection] = useState<ReportSectionKey>('reception');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [doctorId, setDoctorId] = useState('ALL');

  const filter: DepartmentReportFilter = {
    section,
    fromDate,
    toDate,
    doctorId,
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-sky-600 dark:text-sky-400" />
              Section-Wise A4 Reports
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Preview, print on A4 paper, or export A4 PDF separately for every hospital department
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void exportDepartmentReportA4Pdf(vault, filter)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-sky-500"
            >
              <FileDown className="w-3.5 h-3.5" />
              Export A4 PDF
            </button>
            <button
              type="button"
              onClick={() => onPrintA4Report(filter)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Report (A4)
            </button>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="flex flex-wrap gap-1.5">
          {SECTION_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                section === t.id
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-sky-500 dark:bg-sky-600'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div>
            <label htmlFor="rpt-from" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              From Date
            </label>
            <input
              id="rpt-from"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-mono"
            />
          </div>
          <div>
            <label htmlFor="rpt-to" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              To Date
            </label>
            <input
              id="rpt-to"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-mono"
            />
          </div>
          <div>
            <label htmlFor="rpt-doc" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Doctor Filter
            </label>
            <select
              id="rpt-doc"
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
            >
              <option value="ALL">All Consultant Doctors</option>
              {(vault.doctors ?? []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <div className="print-only-container overflow-x-auto">
        <PrintableDepartmentReportA4
          vault={vault}
          filter={filter}
          activeOperatorName={activeOperatorName}
        />
      </div>
    </div>
  );
};

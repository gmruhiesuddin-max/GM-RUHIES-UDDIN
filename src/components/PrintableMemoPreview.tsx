import React from 'react';
import type { ClinicSettings, MemoRecord, PaperSize } from '../types/memo';
import {
  calculateMemoTotals,
  formatDisplayDate,
  formatNumber,
  formatSlashDate,
} from '../utils/memoMath';
import { PonguLogo } from './PonguLogo';

interface PrintableMemoPreviewProps {
  memo: MemoRecord;
  settings: ClinicSettings;
  paperSize?: PaperSize;
  id?: string;
}

export const PrintableMemoPreview: React.FC<PrintableMemoPreviewProps> = ({
  memo,
  settings,
  paperSize = memo.paperSize,
  id,
}) => {
  const totals = calculateMemoTotals(memo);
  const isA5 = paperSize === 'A5';

  const statusTextClass =
    totals.status === 'Paid'
      ? 'text-emerald-700'
      : totals.status === 'Due'
      ? 'text-red-700'
      : 'text-amber-700';

  return (
    <article
      id={id}
      data-testid="printable-memo-sheet"
      className={`bg-white text-slate-900 rounded-xl border border-slate-200 shadow-sm mx-auto overflow-hidden print:rounded-none print:shadow-none print:border-none ${
        isA5 ? 'max-w-[560px] text-[11px]' : 'max-w-[760px] text-[12.5px]'
      }`}
    >
      {/* Top Clinical Accent Bar */}
      <div className="h-1.5 w-full bg-slate-900 flex">
        <div className="w-1/4 bg-red-600" />
        <div className="w-1/4 bg-sky-600" />
        <div className="flex-1 bg-slate-900" />
      </div>

      <div className={isA5 ? 'p-4 sm:p-5' : 'p-6 sm:p-7'}>
        {/* Modern Letterhead */}
        <header className="flex items-start justify-between gap-3 pb-3.5 border-b border-slate-200">
          <div className="space-y-1 min-w-0 flex-1">
            <PonguLogo heightClass={isA5 ? 'h-8' : 'h-11'} variant="paper" />
            {settings.clinicName && settings.clinicName.trim().toUpperCase() !== 'PONGU' && (
              <p className={`font-display font-bold text-slate-900 leading-tight ${isA5 ? 'text-[10.5px]' : 'text-xs'}`}>
                {settings.clinicName}
              </p>
            )}
            <p className={`text-slate-700 font-medium leading-tight ${isA5 ? 'text-[9.5px]' : 'text-xs'}`}>
              {settings.subtitle}
            </p>
            <p className={`text-slate-500 leading-tight ${isA5 ? 'text-[9px]' : 'text-[11px]'}`}>
              {settings.address} · {settings.phone}
            </p>
          </div>

          <div className="text-right space-y-0.5 shrink-0">
            <p className={`font-display font-bold tracking-tight text-amber-800 ${isA5 ? 'text-[10.5px]' : 'text-xs'}`}>
              {settings.experienceLabel}
            </p>
            <h2 className={`font-display font-bold tracking-tight text-slate-900 ${isA5 ? 'text-sm' : 'text-lg'}`}>
              {totals.returnedTotal > 0
                ? 'Billing & Return Memo'
                : memo.memoType === 'Hospital'
                ? 'Hospital Cash Memo'
                : memo.memoType === 'Diagnostic'
                ? 'Diagnostic Cash Memo'
                : 'Patient Cash Memo'}
            </h2>
            <div className={`flex items-center justify-end gap-1 font-mono tabular-nums text-slate-600 ${isA5 ? 'text-[9.5px]' : 'text-xs'}`}>
              <span className="font-bold text-slate-900">{memo.memoNo || '—'}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>{formatDisplayDate(memo.date) || '—'}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>{paperSize}</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className={`font-sans font-bold ${statusTextClass}`}>{totals.status}</span>
            </div>
          </div>
        </header>

        {/* Patient & Referral Summary Card */}
        <section
          aria-label="Patient information"
          className="mt-3.5 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5"
        >
          <div className="grid grid-cols-12 gap-x-4 gap-y-2">
            <div className="col-span-6">
              <div className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-500">
                Patient Name {memo.patientId ? `· ID: ${memo.patientId}` : ''}
              </div>
              <div className={`font-bold text-slate-900 uppercase mt-0.5 ${isA5 ? 'text-xs' : 'text-sm'}`}>
                {memo.patientName || '—'}
              </div>
            </div>

            <div className="col-span-3">
              <div className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-500">
                Age &amp; Sex
              </div>
              <div className="font-mono font-semibold text-slate-800 mt-0.5 tabular-nums whitespace-nowrap">
                {memo.age ? `${memo.age} ${memo.ageUnit}` : '—'}
                {memo.sex ? ` · ${memo.sex}` : ''}
              </div>
            </div>

            <div className="col-span-3 text-right">
              <div className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-500">
                Mobile
              </div>
              <div className="font-mono font-semibold text-slate-800 mt-0.5 tabular-nums whitespace-nowrap">
                {memo.mobile || '—'}
              </div>
            </div>

            <div className="col-span-5 pt-1.5 border-t border-slate-200/80">
              <div className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-500">
                Address
              </div>
              <div className="text-slate-800 mt-0.5">
                {memo.address || '—'}
              </div>
            </div>

            <div className="col-span-7 pt-1.5 border-t border-slate-200/80">
              <div className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-500">
                Requested By (Doctor)
              </div>
              <div className="font-semibold text-slate-900 mt-0.5 leading-snug">
                {memo.requestedBy || '—'}
              </div>
            </div>

            {memo.notes.trim() !== '' && (
              <div className="col-span-12 pt-1.5 border-t border-sky-200/80 flex items-baseline gap-2">
                <span className="text-[9.5px] font-bold uppercase tracking-wider text-sky-800 shrink-0">
                  Note / Ward:
                </span>
                <span className="text-slate-800 font-medium leading-snug">
                  {memo.notes}
                </span>
              </div>
            )}
          </div>
        </section>

        {/* Services & Tests Table (Modern Minimalist Lines) */}
        <section aria-label="Billed services" className="mt-3.5">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-y border-slate-300 bg-slate-100/80 text-slate-600 text-[9.5px] font-semibold uppercase tracking-wider">
                <th className="py-1.5 px-2 text-center w-[7%]">SL</th>
                <th className="py-1.5 px-2 text-left w-[51%]">Service / Test Description</th>
                <th className="py-1.5 px-2 text-center w-[11%]">Qty</th>
                <th className="py-1.5 px-2 text-right w-[14%]">Rate</th>
                <th className="py-1.5 px-2 text-right w-[17%]">Amount (Tk)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {memo.items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400 italic">
                    No services or diagnostic tests added yet.
                  </td>
                </tr>
              ) : (
                memo.items.map((item, idx) => {
                  const activeQty = Math.max(0, item.quantity - item.returnedQty);
                  const lineTotal = activeQty * item.unitPrice;
                  const subMeta = [
                    item.servId > 0 ? `#${item.servId}` : 'Custom Charge',
                    item.room ? `Room ${item.room}` : '',
                    item.category && item.category !== 'CUSTOM' ? item.category : '',
                  ]
                    .filter(Boolean)
                    .join(' · ');

                  return (
                    <tr key={item.uid}>
                      <td className="py-2 px-2 text-center font-mono text-slate-400 tabular-nums align-top">
                        {String(idx + 1).padStart(2, '0')}
                      </td>
                      <td className="py-2 px-2 text-left align-top">
                        <div className={activeQty === 0 ? 'line-through text-slate-400' : 'font-semibold text-slate-900'}>
                          {item.serviceName}
                          {item.returnedQty > 0 && (
                            <span className="ml-1.5 text-[10px] font-semibold text-red-600 no-underline">
                              (Returned: {item.returnedQty})
                            </span>
                          )}
                        </div>
                        {subMeta && (
                          <div className="text-[9.5px] font-mono text-slate-500 mt-0.5">
                            {subMeta}
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-slate-800 tabular-nums align-top">
                        {item.returnedQty > 0 ? `${activeQty}/${item.quantity}` : item.quantity}
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-slate-600 tabular-nums align-top">
                        {formatNumber(item.unitPrice)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono font-bold text-slate-900 tabular-nums align-top">
                        {formatNumber(lineTotal)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </section>

        {/* Bottom Split: Return Record & Signatures (Left) + Color-Coded Sequential Payment Summary (Right) */}
        <section className="mt-4 pt-3 border-t border-slate-300 grid grid-cols-12 gap-4 items-stretch">
          <div className="col-span-5 flex flex-col justify-between gap-3">
            {memo.returns.length > 0 ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-2.5 text-[10px] leading-snug">
                <p className="font-bold text-rose-800 uppercase tracking-wider mb-1">
                  Return &amp; Refund Audit
                </p>
                <div className="space-y-1 text-rose-900">
                  {memo.returns.map((ret) => (
                    <div key={ret.id} className="border-t border-rose-200/80 pt-1 first:border-t-0 first:pt-0">
                      <div className="font-mono font-semibold">
                        {formatDisplayDate(ret.date)} · -{formatNumber(ret.totalReturned)} Tk
                        {ret.refundIssued > 0 ? ` (Refund: ${formatNumber(ret.refundIssued)} Tk)` : ''}
                      </div>
                      <div className="text-rose-700">{ret.reason}</div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-[10px] text-slate-600 leading-relaxed">
                <p className="font-semibold text-slate-800">Receipt Notes</p>
                <p className="mt-0.5">
                  Total Services: <span className="font-mono font-semibold text-slate-900">{memo.items.length}</span>
                  {memo.advanceDate ? ` · Adv Date: ${formatSlashDate(memo.advanceDate)}` : ''}
                </p>
                <p className="mt-0.5 text-slate-500">
                  Retain this memo for diagnostic report collection &amp; billing adjustments.
                </p>
              </div>
            )}

            <div className="pt-5">
              <div className="grid grid-cols-2 gap-3 text-[9.5px] text-slate-500">
                <div className="border-t border-slate-300 pt-1 text-center">
                  Receiver Signature
                </div>
                <div className="border-t border-slate-300 pt-1 text-center">
                  Authorized Sign
                </div>
              </div>
            </div>
          </div>

          <div className="col-span-7">
            <div className="rounded-lg border border-slate-200 overflow-hidden divide-y divide-slate-200/80">
              <div className="flex items-center justify-between px-3 py-1.5 bg-amber-50/90 text-amber-950">
                <span className="font-semibold">Grand Total</span>
                <span className="font-mono font-bold tabular-nums">{formatNumber(totals.grossTotal)} Tk</span>
              </div>

              {totals.returnedTotal > 0 && (
                <>
                  <div className="flex items-center justify-between px-3 py-1.5 bg-rose-50/80 text-rose-700">
                    <span className="font-semibold">Returned</span>
                    <span className="font-mono font-bold tabular-nums">-{formatNumber(totals.returnedTotal)} Tk</span>
                  </div>
                  <div className="flex items-center justify-between px-3 py-1.5 bg-slate-100 text-slate-900">
                    <span className="font-bold">Net Total</span>
                    <span className="font-mono font-bold tabular-nums">{formatNumber(totals.netTotal)} Tk</span>
                  </div>
                </>
              )}

              <div className="flex items-center justify-between px-3 py-1.5 bg-red-50/65 text-red-700">
                <span className="font-semibold">
                  Advance
                  {memo.advanceDate && (
                    <span className="ml-1.5 font-mono text-[9.5px] font-normal text-slate-600">
                      ({formatSlashDate(memo.advanceDate)})
                    </span>
                  )}
                </span>
                <span className="font-mono font-semibold tabular-nums">{formatNumber(memo.advance)} Tk</span>
              </div>

              <div className="flex items-center justify-between px-3 py-1.5 bg-yellow-50/90 text-amber-950">
                <span className="font-semibold">Discount</span>
                <span className="font-mono font-semibold tabular-nums">{formatNumber(memo.discount)} Tk</span>
              </div>

              <div className="flex items-center justify-between px-3 py-1.5 bg-sky-50 text-sky-950">
                <span className="font-bold">Payable Amount</span>
                <span className="font-mono font-bold tabular-nums">{formatNumber(totals.payableAmount)} Tk</span>
              </div>

              <div className="flex items-center justify-between px-3 py-1.5 bg-emerald-50 text-emerald-950">
                <span className="font-bold">Paid</span>
                <span className="font-mono font-bold tabular-nums">{formatNumber(memo.paid)} Tk</span>
              </div>

              <div
                className={`flex items-center justify-between px-3 py-2 ${
                  totals.dueAmount > 0
                    ? 'bg-red-100/90 text-red-800'
                    : 'bg-emerald-100/80 text-emerald-800'
                }`}
              >
                <span className="font-bold uppercase tracking-wide">Current Due</span>
                <span className="font-mono text-sm font-bold tabular-nums">{formatNumber(totals.dueAmount)} Tk</span>
              </div>

              {totals.refundDue > 0 && (
                <div className="flex items-center justify-between px-3 py-1.5 bg-rose-100 text-rose-900">
                  <span className="font-bold">Refund Due</span>
                  <span className="font-mono font-bold tabular-nums">{formatNumber(totals.refundDue)} Tk</span>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Quiet Editorial Document Footer */}
        <footer className="mt-4 pt-2 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500">
          <span>Printed By: {memo.printedBy || settings.defaultOperator}</span>
          <span>{settings.clinicName} · {settings.experienceLabel}</span>
        </footer>
      </div>
    </article>
  );
};

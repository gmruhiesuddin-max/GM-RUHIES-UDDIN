import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  FileDown,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { ClinicSettings, MemoFinancialStatus, MemoRecord, PaperSize } from '../types/memo';
import {
  applyLineItemReturn,
  calculateMemoTotals,
  formatDisplayDate,
  formatTk,
} from '../utils/memoMath';
import { PrintableMemoPreview } from './PrintableMemoPreview';

interface MemoHistoryAndReturnsProps {
  memos: MemoRecord[];
  settings: ClinicSettings;
  activeOperatorName?: string;
  isDefaultAdmin?: boolean;
  onLoadMemo: (memo: MemoRecord) => void;
  onUpdateMemo: (memo: MemoRecord) => void;
  onDeleteMemo: (id: string) => void;
  onExportPdf: (memo: MemoRecord, paperSize: PaperSize) => Promise<void>;
  onPrintMemo: (memo: MemoRecord, paperSize: PaperSize) => void;
}

export const MemoHistoryAndReturns: React.FC<MemoHistoryAndReturnsProps> = ({
  memos,
  settings,
  activeOperatorName,
  isDefaultAdmin = true,
  onLoadMemo,
  onUpdateMemo,
  onDeleteMemo,
  onExportPdf,
  onPrintMemo,
}) => {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | MemoFinancialStatus>('All');
  const [previewMemo, setPreviewMemo] = useState<MemoRecord | null>(null);
  const [previewPaperSize, setPreviewPaperSize] = useState<PaperSize>('A5');
  const [returnTarget, setReturnTarget] = useState<MemoRecord | null>(null);
  const [returnQtys, setReturnQtys] = useState<Record<string, number>>({});
  const [returnReason, setReturnReason] = useState('');
  const [refundCash, setRefundCash] = useState('0');
  const [returnError, setReturnError] = useState('');

  const openPreviewModal = (memo: MemoRecord) => {
    setPreviewMemo(memo);
    setPreviewPaperSize(memo.paperSize);
  };

  const summary = useMemo(() => {
    let totalNet = 0;
    let totalCollected = 0;
    let totalDue = 0;
    let totalReturned = 0;
    for (const m of memos) {
      const t = calculateMemoTotals(m);
      totalNet += t.netTotal;
      totalCollected += m.advance + m.paid - t.totalCashRefunded;
      totalDue += t.dueAmount;
      totalReturned += t.returnedTotal;
    }
    return { totalNet, totalCollected, totalDue, totalReturned };
  }, [memos]);

  const filteredMemos = useMemo(() => {
    const q = query.trim().toLowerCase();
    return memos
      .map((m) => ({ memo: m, totals: calculateMemoTotals(m) }))
      .filter(({ memo, totals }) => {
        if (statusFilter !== 'All' && totals.status !== statusFilter) return false;
        if (!q) return true;
        return (
          memo.memoNo.toLowerCase().includes(q) ||
          memo.patientName.toLowerCase().includes(q) ||
          memo.mobile.toLowerCase().includes(q) ||
          memo.requestedBy.toLowerCase().includes(q)
        );
      });
  }, [memos, query, statusFilter]);

  const openReturnModal = (memo: MemoRecord) => {
    setReturnTarget(memo);
    const init: Record<string, number> = {};
    memo.items.forEach((item) => {
      init[item.uid] = 0;
    });
    setReturnQtys(init);
    setReturnReason('');
    setRefundCash('0');
    setReturnError('');
  };

  const returnPreview = useMemo(() => {
    if (!returnTarget) return null;
    const { updatedItems, totalReturnedNow } = applyLineItemReturn(
      returnTarget.items,
      returnQtys,
      returnReason
    );
    const projected = calculateMemoTotals({
      ...returnTarget,
      items: updatedItems,
    });
    return {
      totalReturnedNow,
      projected,
    };
  }, [returnTarget, returnQtys, returnReason]);

  const handleConfirmReturn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTarget) return;
    const { updatedItems, snapshot, totalReturnedNow } = applyLineItemReturn(
      returnTarget.items,
      returnQtys,
      returnReason.trim() || 'Service Return'
    );
    if (snapshot.length === 0 || totalReturnedNow <= 0) {
      setReturnError('Select at least 1 item quantity to return.');
      return;
    }

    const issued = Math.max(0, Number(refundCash || 0));
    const nextMemo: MemoRecord = {
      ...returnTarget,
      items: updatedItems,
      returns: [
        ...(returnTarget.returns ?? []),
        {
          id: `ret-${Date.now()}`,
          date: new Date().toISOString().slice(0, 10),
          items: snapshot,
          totalReturned: totalReturnedNow,
          refundIssued: issued,
          reason: returnReason.trim() || 'Service Return',
          processedBy: activeOperatorName || settings.defaultOperator,
        },
      ],
      updatedAt: new Date().toISOString(),
    };

    onUpdateMemo(nextMemo);
    setReturnTarget(null);
  };

  const settleDue = (memo: MemoRecord) => {
    const t = calculateMemoTotals(memo);
    if (t.dueAmount <= 0) return;
    onUpdateMemo({
      ...memo,
      paid: memo.paid + t.dueAmount,
      updatedAt: new Date().toISOString(),
    });
  };

  const returnAllRemaining = () => {
    if (!returnTarget) return;
    const all: Record<string, number> = {};
    returnTarget.items.forEach((item) => {
      all[item.uid] = Math.max(0, item.quantity - item.returnedQty);
    });
    setReturnQtys(all);
  };

  const statusColorClass = (status: MemoFinancialStatus) => {
    switch (status) {
      case 'Paid':
        return 'text-emerald-700 dark:text-emerald-400';
      case 'Due':
        return 'text-amber-700 dark:text-amber-400';
      case 'Partial Return':
      case 'Returned':
      case 'Refund Due':
        return 'text-red-700 dark:text-red-400';
    }
  };

  return (
    <div className="space-y-5">
      {/* Financial Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Saved Memos</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {memos.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Net Billed Value</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {formatTk(summary.totalNet)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Outstanding Due</p>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
            {formatTk(summary.totalDue)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Returned</p>
          <p className="mt-1 font-mono text-2xl font-bold text-red-600 dark:text-red-400 tabular-nums">
            {formatTk(summary.totalReturned)}
          </p>
        </div>
      </div>

      {/* Memos Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Memo History &amp; Return Center
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manage patient memos, process item or full returns, settle dues, and print A4/A5 PDFs
            </p>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row gap-3 mb-4">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search saved memos"
              placeholder="Search by Memo ID, PT Name, Mobile, or Doctor..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg" role="group" aria-label="Filter memos by status">
            {(['All', 'Paid', 'Due', 'Partial Return', 'Returned', 'Refund Due'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === st
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-400">
                <th className="py-2.5 px-3">Memo ID</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Patient</th>
                <th className="py-2.5 px-3">Services</th>
                <th className="py-2.5 px-3 text-right">Net Total</th>
                <th className="py-2.5 px-3 text-right">Due / Refund</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredMemos.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    No memos found for the selected search or status.
                  </td>
                </tr>
              ) : (
                filteredMemos.map(({ memo, totals }) => (
                  <tr key={memo.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="py-2.5 px-3 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      <button
                        type="button"
                        onClick={() => openPreviewModal(memo)}
                        className="text-left hover:text-sky-600 dark:hover:text-sky-400 hover:underline focus:outline-none"
                      >
                        {memo.memoNo}
                      </button>
                      <div className="text-[10px] font-normal text-slate-400">
                        {memo.paperSize}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                      {formatDisplayDate(memo.date)}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {memo.patientName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {memo.age ? `${memo.age} ${memo.ageUnit}` : ''}
                        {memo.sex ? ` · ${memo.sex}` : ''}
                        {memo.mobile ? ` · ${memo.mobile}` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600 dark:text-slate-400 max-w-xs">
                      <div className="truncate font-medium text-slate-800 dark:text-slate-200">
                        {memo.items.map((i) => i.serviceName).join(', ')}
                      </div>
                      <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {[
                          memo.requestedBy,
                          memo.notes,
                          memo.printedBy ? `By: ${memo.printedBy}` : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {formatTk(totals.netTotal)}
                      {totals.returnedTotal > 0 && (
                        <div className="text-[11px] text-red-600 dark:text-red-400">
                          Ret: -{formatTk(totals.returnedTotal)}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-xs font-semibold tabular-nums">
                      {totals.refundDue > 0 ? (
                        <span className="text-red-600 dark:text-red-400">
                          Refund {formatTk(totals.refundDue)}
                        </span>
                      ) : totals.dueAmount > 0 ? (
                        <span className="text-amber-600 dark:text-amber-400">
                          Due {formatTk(totals.dueAmount)}
                        </span>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400">0 Tk</span>
                      )}
                    </td>
                    <td className={`py-2.5 px-3 text-xs font-semibold ${statusColorClass(totals.status)}`}>
                      {totals.status}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        {totals.dueAmount > 0 && (
                          <button
                            type="button"
                            onClick={() => settleDue(memo)}
                            title="Mark due as paid"
                            aria-label={`Settle due for ${memo.patientName}`}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Settle
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openPreviewModal(memo)}
                          aria-label={`View memo ${memo.memoNo}`}
                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-sky-700 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40 whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View Memo
                        </button>
                        <button
                          type="button"
                          onClick={() => openReturnModal(memo)}
                          aria-label={`Return items for ${memo.patientName}`}
                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 whitespace-nowrap"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Return
                        </button>
                        {isDefaultAdmin && (
                          <button
                            type="button"
                            onClick={() => onLoadMemo(memo)}
                            aria-label={`Edit memo ${memo.memoNo}`}
                            className="p-1.5 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onExportPdf(memo, memo.paperSize)}
                          aria-label={`Save PDF for ${memo.memoNo}`}
                          className="p-1.5 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <FileDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onPrintMemo(memo, memo.paperSize)}
                          aria-label={`Print memo ${memo.memoNo}`}
                          className="p-1.5 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        {isDefaultAdmin && (
                          <button
                            type="button"
                            onClick={() => onDeleteMemo(memo.id)}
                            aria-label={`Delete memo ${memo.memoNo}`}
                            className="p-1.5 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Return & Refund Modal */}
      {returnTarget && returnPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="return-modal-title"
        >
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 id="return-modal-title" className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Process Service Return · {returnTarget.memoNo}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Patient: {returnTarget.patientName} · Date: {formatDisplayDate(returnTarget.date)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                aria-label="Close return modal"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmReturn} className="mt-4 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Specify quantities to return per service line:
                </span>
                <button
                  type="button"
                  onClick={returnAllRemaining}
                  className="text-xs font-semibold text-red-600 dark:text-red-400 hover:underline"
                >
                  Select Full Return
                </button>
              </div>

              <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                      <th className="py-2 px-3">Service Name</th>
                      <th className="py-2 px-3 text-right">Unit Price</th>
                      <th className="py-2 px-3 text-center">Ordered / Prev Ret</th>
                      <th className="py-2 px-3 text-center w-28">Return Now</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {returnTarget.items.map((item) => {
                      const remaining = Math.max(0, item.quantity - item.returnedQty);
                      return (
                        <tr key={item.uid}>
                          <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100">
                            {item.serviceName}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {formatTk(item.unitPrice)}
                          </td>
                          <td className="py-2 px-3 text-center font-mono tabular-nums text-slate-600 dark:text-slate-400">
                            {item.quantity} / {item.returnedQty}
                          </td>
                          <td className="py-2 px-3 text-center">
                            <input
                              type="number"
                              min={0}
                              max={remaining}
                              disabled={remaining === 0}
                              aria-label={`Return quantity for ${item.serviceName}`}
                              value={returnQtys[item.uid] ?? 0}
                              onChange={(e) =>
                                setReturnQtys({
                                  ...returnQtys,
                                  [item.uid]: Math.min(
                                    remaining,
                                    Math.max(0, parseInt(e.target.value || '0', 10))
                                  ),
                                })
                              }
                              className="w-16 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-center font-mono tabular-nums disabled:opacity-40"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ret-reason" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Return Reason
                  </label>
                  <input
                    id="ret-reason"
                    type="text"
                    placeholder="e.g. Test cancelled, Early discharge"
                    value={returnReason}
                    onChange={(e) => setReturnReason(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="ret-refund-cash" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Cash Refunded to Patient Now (Tk)
                  </label>
                  <input
                    id="ret-refund-cash"
                    type="number"
                    min={0}
                    value={refundCash}
                    onChange={(e) => setRefundCash(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              {/* Projected Return Summary */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Return Value</span>
                  <p className="font-mono font-bold text-red-600 dark:text-red-400 tabular-nums">
                    {formatTk(returnPreview.totalReturnedNow)}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Revised Net Total</span>
                  <p className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                    {formatTk(returnPreview.projected.netTotal)}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Projected Due</span>
                  <p className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                    {formatTk(returnPreview.projected.dueAmount)}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Refundable Balance</span>
                  <p className="font-mono font-bold text-sky-600 dark:text-sky-400 tabular-nums">
                    {formatTk(returnPreview.projected.refundDue)}
                  </p>
                </div>
              </div>

              {returnError && (
                <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                  {returnError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setReturnTarget(null)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
                >
                  Confirm Return &amp; Update Memo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Saved Memo Full Document Viewer Modal */}
      {previewMemo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="saved-memo-viewer-title"
        >
          <div className="w-full max-w-4xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
              <div>
                <h3 id="saved-memo-viewer-title" className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                  Saved Memo · {previewMemo.memoNo} · {previewMemo.patientName || 'Patient'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  All recorded patient, test, note, return, and payment information
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg" role="group" aria-label="Viewer paper size">
                  {(['A5', 'A4'] as PaperSize[]).map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setPreviewPaperSize(size)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                        previewPaperSize === size
                          ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => void onExportPdf(previewMemo, previewPaperSize)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Save PDF ({previewPaperSize})
                </button>
                <button
                  type="button"
                  onClick={() => onPrintMemo(previewMemo, previewPaperSize)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-sky-500"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print ({previewPaperSize})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onLoadMemo(previewMemo);
                    setPreviewMemo(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewMemo(null)}
                  aria-label="Close memo viewer"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto bg-slate-100 dark:bg-slate-950/60">
              <PrintableMemoPreview
                id="saved-memo-modal-preview"
                memo={previewMemo}
                settings={settings}
                paperSize={previewPaperSize}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

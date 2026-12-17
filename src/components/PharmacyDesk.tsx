import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileDown,
  Pill,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import type {
  ClinicSettings,
  PharmacyItem,
  PharmacySaleLine,
  PharmacySaleRecord,
  VaultState,
} from '../types/memo';
import {
  calculatePharmacySaleTotals,
  generatePharmacySaleNo,
} from '../utils/hospitalLogic';
import { exportPharmacySalePdf } from '../utils/hospitalPdf';
import { formatDisplayDate, formatNumber } from '../utils/memoMath';
import { PatientSearchBanner } from './PatientSearchBanner';

interface PharmacyDeskProps {
  vault: VaultState;
  settings: ClinicSettings;
  activeOperatorName: string;
  isDefaultAdmin: boolean;
  preselectedPatientId?: string;
  preselectedDoctorId?: string;
  onSaveSale: (sale: PharmacySaleRecord) => void;
  onReturnSale: (saleId: string, returnQtyMap: Record<string, number>) => void;
  onSaveInventoryItem: (item: PharmacyItem, isNew: boolean) => void;
  onPrintSale: (sale: PharmacySaleRecord) => void;
}

export const PharmacyDesk: React.FC<PharmacyDeskProps> = ({
  vault,
  settings,
  activeOperatorName,
  isDefaultAdmin,
  preselectedPatientId,
  preselectedDoctorId,
  onSaveSale,
  onReturnSale,
  onSaveInventoryItem,
  onPrintSale,
}) => {
  const patients = vault.patients ?? [];
  const doctors = vault.doctors ?? [];
  const inventory = vault.pharmacyItems ?? [];
  const sales = vault.pharmacySales ?? [];
  const prescriptions = vault.prescriptions ?? [];
  const nextPharmacySeq = vault.nextPharmacySeq ?? sales.length + 1;

  const [subTab, setSubTab] = useState<'sale' | 'history' | 'stock'>('sale');

  // Sale Builder State
  const [patientId, setPatientId] = useState<string>(() => preselectedPatientId || '');
  const [walkInName, setWalkInName] = useState('');
  const [walkInMobile, setWalkInMobile] = useState('');
  const [doctorId, setDoctorId] = useState<string>(() => preselectedDoctorId || '');
  const [medQuery, setMedQuery] = useState('');
  const [lines, setLines] = useState<PharmacySaleLine[]>([]);
  const [discount, setDiscount] = useState('0');
  const [paid, setPaid] = useState('0');
  const [notes, setNotes] = useState('');
  const [saleError, setSaleError] = useState('');
  const [saleFeedback, setSaleFeedback] = useState('');

  // Return Modal State
  const [returnTarget, setReturnTarget] = useState<PharmacySaleRecord | null>(null);
  const [returnQtyMap, setReturnQtyMap] = useState<Record<string, number>>({});

  // Stock Form State
  const [medName, setMedName] = useState('');
  const [medGeneric, setMedGeneric] = useState('');
  const [medForm, setMedForm] = useState('Tablet');
  const [medStrength, setMedStrength] = useState('');
  const [medPrice, setMedPrice] = useState('10');
  const [medStock, setMedStock] = useState('100');
  const [medBatch, setMedBatch] = useState('B-2601');
  const [medExpiry, setMedExpiry] = useState('2027-12-31');
  const [stockFeedback, setStockFeedback] = useState('');

  useEffect(() => {
    if (preselectedPatientId) setPatientId(preselectedPatientId);
  }, [preselectedPatientId]);

  useEffect(() => {
    if (preselectedDoctorId) setDoctorId(preselectedDoctorId);
  }, [preselectedDoctorId]);

  const selectedPatient = useMemo(
    () => patients.find((p) => p.patientId === patientId) ?? null,
    [patients, patientId]
  );

  const selectedDoctor = useMemo(
    () => doctors.find((d) => d.id === doctorId) ?? null,
    [doctors, doctorId]
  );

  const patientLatestRx = useMemo(() => {
    if (!patientId) return null;
    return prescriptions.find((rx) => rx.patientId === patientId) ?? null;
  }, [prescriptions, patientId]);

  const filteredInventory = useMemo(() => {
    const q = medQuery.trim().toLowerCase();
    return inventory.filter(
      (i) =>
        i.active &&
        (!q ||
          i.name.toLowerCase().includes(q) ||
          i.genericName.toLowerCase().includes(q) ||
          i.sku.toLowerCase().includes(q))
    );
  }, [inventory, medQuery]);

  const draftSale: PharmacySaleRecord = useMemo(
    () => ({
      id: `pharm-${Date.now()}`,
      invoiceNo: generatePharmacySaleNo(nextPharmacySeq),
      date: new Date().toISOString().slice(0, 10),
      patientId: selectedPatient?.patientId ?? '',
      patientName: selectedPatient?.name ?? (walkInName.trim() || 'Walk-in Customer'),
      patientMobile: selectedPatient?.mobile ?? walkInMobile.trim(),
      doctorId: selectedDoctor?.id,
      doctorName: selectedDoctor?.name ?? '',
      items: lines,
      discount: Math.max(0, Number(discount || 0)),
      paid: Math.max(0, Number(paid || 0)),
      notes: notes.trim(),
      printedBy: activeOperatorName,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }),
    [
      nextPharmacySeq,
      selectedPatient,
      walkInName,
      walkInMobile,
      selectedDoctor,
      lines,
      discount,
      paid,
      notes,
      activeOperatorName,
    ]
  );

  const totals = useMemo(() => calculatePharmacySaleTotals(draftSale), [draftSale]);

  const addItemToSale = (item: PharmacyItem) => {
    setSaleError('');
    setSaleFeedback('');
    setLines((prev) => {
      const existing = prev.find((l) => l.pharmacyItemId === item.id);
      if (existing) {
        return prev.map((l) =>
          l.pharmacyItemId === item.id ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [
        ...prev,
        {
          lineId: `pline-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          pharmacyItemId: item.id,
          medicineName: `${item.name} ${item.strength}`.trim(),
          form: item.form,
          unitPrice: item.unitPrice,
          quantity: 1,
          returnedQty: 0,
        },
      ];
    });
  };

  const handleImportFromPatientRx = () => {
    if (!patientLatestRx) return;
    const matchedLines: PharmacySaleLine[] = [];
    for (const rxMed of patientLatestRx.medicines) {
      const normalizedRx = rxMed.medicineName.toLowerCase().replace(/^(tab|cap|inj|syp)\.?\s*/i, '').trim();
      const match = inventory.find(
        (inv) =>
          inv.name.toLowerCase().includes(normalizedRx) ||
          normalizedRx.includes(inv.name.toLowerCase()) ||
          inv.genericName.toLowerCase().includes(normalizedRx)
      );
      if (match) {
        matchedLines.push({
          lineId: `pline-rx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          pharmacyItemId: match.id,
          medicineName: `${match.name} ${match.strength}`.trim(),
          form: match.form,
          unitPrice: match.unitPrice,
          quantity: 10,
          returnedQty: 0,
        });
      }
    }
    if (matchedLines.length === 0) {
      setSaleError('No matching stock items found for this Rx. Pick medicines from the catalog.');
      return;
    }
    setLines((prev) => [...prev, ...matchedLines]);
    if (patientLatestRx.doctorId) setDoctorId(patientLatestRx.doctorId);
    setSaleFeedback(`Imported ${matchedLines.length} medicine(s) from ${patientLatestRx.rxNo}.`);
  };

  const handleSaveSaleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSaleError('');
    setSaleFeedback('');
    if (lines.length === 0) {
      setSaleError('Add at least one medicine to complete Pharmacy sale.');
      return;
    }
    onSaveSale(draftSale);
    setSaleFeedback(`Completed Pharmacy Memo ${draftSale.invoiceNo} & updated stock.`);
    setLines([]);
    setDiscount('0');
    setPaid('0');
    setNotes('');
  };

  const handleAddStockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName.trim()) return;
    const item: PharmacyItem = {
      id: `med-inv-${Date.now()}`,
      sku: `PH-${String(inventory.length + 1).padStart(3, '0')}`,
      name: medName.trim(),
      genericName: medGeneric.trim(),
      form: medForm,
      strength: medStrength.trim(),
      unitPrice: Math.max(0, Number(medPrice || 0)),
      stock: Math.max(0, Math.floor(Number(medStock || 0))),
      batchNo: medBatch.trim(),
      expiryDate: medExpiry,
      active: true,
    };
    onSaveInventoryItem(item, true);
    setStockFeedback(`Added ${item.name} (${item.stock} in stock).`);
    setMedName('');
    setMedGeneric('');
    setMedStrength('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Pill className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            Hospital Pharmacy Medicine Sale &amp; Stock
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Sell medicines against a Patient ID &amp; Doctor Rx with automatic stock deduction &amp; returns
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
          {(
            [
              { id: 'sale', label: 'Medicine Sale' },
              { id: 'history', label: `Sales & Returns (${sales.length})` },
              { id: 'stock', label: `Medicine Stock (${inventory.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                subTab === t.id
                  ? 'bg-slate-900 text-white dark:bg-sky-600'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'sale' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left: Medicine Picker */}
          <section className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                aria-label="Search medicine inventory"
                placeholder="Search medicine name, generic or SKU..."
                value={medQuery}
                onChange={(e) => setMedQuery(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-2 text-sm"
              />
            </div>

            <div className="max-h-[460px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
              {filteredInventory.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={item.stock <= 0}
                  onClick={() => addItemToSale(item)}
                  className="w-full p-3 flex items-center justify-between gap-2 text-left hover:bg-emerald-50/60 dark:hover:bg-slate-800/70 disabled:opacity-40"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {item.name} {item.strength}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {item.genericName} · {item.form} · Stock:{' '}
                      <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                        {item.stock}
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      {formatNumber(item.unitPrice)} Tk
                    </div>
                    <span className="text-[10px] font-semibold text-sky-700 dark:text-sky-400">
                      + Add
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Right: Patient Link + Cart + Payment */}
          <div className="xl:col-span-7 space-y-4">
            <PatientSearchBanner
              patients={patients}
              selectedPatientId={patientId}
              onSelectPatient={(found) => setPatientId(found ? found.patientId : '')}
              label="Search Registered Patient (Manual Serial ID, Name, or Phone Number)"
            />
            <form
              onSubmit={handleSaveSaleSubmit}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
            >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Pharmacy Cash Memo · <span className="font-mono">{draftSale.invoiceNo}</span>
                </h3>
              </div>
              {patientLatestRx && (
                <button
                  type="button"
                  onClick={handleImportFromPatientRx}
                  className="rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 px-3 py-1.5 text-xs font-semibold text-sky-800 dark:text-sky-300 hover:bg-sky-100"
                >
                  Import Meds from {patientLatestRx.rxNo}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-6">
                <label htmlFor="pharm-pt" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Link Patient ID (or Walk-in)
                </label>
                <select
                  id="pharm-pt"
                  value={patientId}
                  onChange={(e) => setPatientId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  <option value="">Walk-in Customer</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.patientId}>
                      {p.patientId} — {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-6">
                <label htmlFor="pharm-doc" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Prescribed By (Doctor)
                </label>
                <select
                  id="pharm-doc"
                  value={doctorId}
                  onChange={(e) => setDoctorId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  <option value="">Optional / Self</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              {!selectedPatient && (
                <>
                  <div className="sm:col-span-6">
                    <label htmlFor="pharm-walkin" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Walk-in Name
                    </label>
                    <input
                      id="pharm-walkin"
                      type="text"
                      placeholder="Walk-in Customer"
                      value={walkInName}
                      onChange={(e) => setWalkInName(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-6">
                    <label htmlFor="pharm-mobile" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Mobile
                    </label>
                    <input
                      id="pharm-mobile"
                      type="tel"
                      placeholder="017XX-XXXXXX"
                      value={walkInMobile}
                      onChange={(e) => setWalkInMobile(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                </>
              )}
            </div>

            {/* Selected Medicines Table */}
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 font-semibold text-slate-600 dark:text-slate-400">
                    <th className="py-2 px-2.5">Medicine</th>
                    <th className="py-2 px-2.5 w-20 text-center">Qty</th>
                    <th className="py-2 px-2.5 w-20 text-right">Rate</th>
                    <th className="py-2 px-2.5 w-24 text-right">Total</th>
                    <th className="py-2 px-2 w-8" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {lines.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-5 text-center text-slate-500">
                        Click medicines on the left to add them to the sale.
                      </td>
                    </tr>
                  ) : (
                    lines.map((line) => (
                      <tr key={line.lineId}>
                        <td className="py-2 px-2.5 font-medium text-slate-900 dark:text-slate-100">
                          {line.medicineName} <span className="text-slate-400">({line.form})</span>
                        </td>
                        <td className="py-2 px-2.5 text-center">
                          <input
                            type="number"
                            min={1}
                            aria-label={`Quantity for ${line.medicineName}`}
                            value={line.quantity}
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((l) =>
                                  l.lineId === line.lineId
                                    ? { ...l, quantity: Math.max(1, parseInt(e.target.value || '1', 10)) }
                                    : l
                                )
                              )
                            }
                            className="w-16 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-1.5 py-1 text-center font-mono"
                          />
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono">{formatNumber(line.unitPrice)}</td>
                        <td className="py-2 px-2.5 text-right font-mono font-bold">
                          {formatNumber(line.quantity * line.unitPrice)}
                        </td>
                        <td className="py-2 px-2 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setLines((prev) => prev.filter((l) => l.lineId !== line.lineId))
                            }
                            className="text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Payment Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3">
              <div>
                <div className="text-[11px] text-slate-500">Gross Total</div>
                <div className="font-mono text-sm font-bold">{formatNumber(totals.gross)} Tk</div>
              </div>
              <div>
                <label htmlFor="pharm-disc" className="block text-[11px] text-slate-500">
                  Discount (Tk)
                </label>
                <input
                  id="pharm-disc"
                  type="number"
                  min={0}
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                  className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono"
                />
              </div>
              <div>
                <label htmlFor="pharm-paid" className="block text-[11px] text-slate-500">
                  Paid (Tk) ·{' '}
                  <button
                    type="button"
                    onClick={() => setPaid(String(totals.payable))}
                    className="text-sky-700 dark:text-sky-400 underline"
                  >
                    Full ({totals.payable})
                  </button>
                </label>
                <input
                  id="pharm-paid"
                  type="number"
                  min={0}
                  value={paid}
                  onChange={(e) => setPaid(e.target.value)}
                  className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono"
                />
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Payable / Due</div>
                <div className="font-mono text-sm font-bold text-emerald-700 dark:text-emerald-400">
                  {formatNumber(totals.payable)} /{' '}
                  <span className={totals.due > 0 ? 'text-red-600' : ''}>
                    {formatNumber(totals.due)} Tk
                  </span>
                </div>
              </div>
            </div>

            {saleError && (
              <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                {saleError}
              </p>
            )}
            {saleFeedback && (
              <p role="status" className="text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {saleFeedback}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Complete Sale &amp; Deduct Stock
              </button>
              <button
                type="button"
                onClick={() => void exportPharmacySalePdf(draftSale, settings)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium"
              >
                <FileDown className="w-3.5 h-3.5" />
                A4 PDF
              </button>
              <button
                type="button"
                onClick={() => onPrintSale(draftSale)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium"
              >
                <Printer className="w-3.5 h-3.5" />
                Print
              </button>
            </div>
          </form>
          </div>
        </div>
      )}

      {subTab === 'history' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h3 className="font-display text-sm font-semibold">Pharmacy Sales History ({sales.length})</h3>
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 font-semibold text-slate-600 dark:text-slate-400">
                  <th className="py-2.5 px-3">Invoice</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Patient</th>
                  <th className="py-2.5 px-3 text-right">Payable</th>
                  <th className="py-2.5 px-3 text-right">Paid / Due</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sales.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">
                      No pharmacy sales recorded yet.
                    </td>
                  </tr>
                ) : (
                  sales.map((s) => {
                    const t = calculatePharmacySaleTotals(s);
                    return (
                      <tr key={s.id}>
                        <td className="py-2.5 px-3 font-mono font-semibold">{s.invoiceNo}</td>
                        <td className="py-2.5 px-3 font-mono">{formatDisplayDate(s.date)}</td>
                        <td className="py-2.5 px-3">
                          <span className="font-semibold">{s.patientName}</span>{' '}
                          <span className="font-mono text-sky-700 dark:text-sky-400">
                            {s.patientId ? `(${s.patientId})` : ''}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold">
                          {formatNumber(t.payable)} Tk
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {formatNumber(t.paid)} / {formatNumber(t.due)}
                        </td>
                        <td className="py-2.5 px-3 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setReturnTarget(s);
                              setReturnQtyMap({});
                            }}
                            className="inline-flex items-center gap-1 rounded border border-amber-300 px-2 py-1 text-amber-800 dark:text-amber-300"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Return
                          </button>
                          <button
                            type="button"
                            onClick={() => void exportPharmacySalePdf(s, settings)}
                            className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1"
                          >
                            PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => onPrintSale(s)}
                            className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1"
                          >
                            Print
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {subTab === 'stock' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleAddStockSubmit}
            className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
          >
            <h3 className="font-display text-sm font-semibold">Add Medicine to Stock</h3>
            <div>
              <label htmlFor="stk-name" className="block text-xs font-medium mb-1">
                Medicine Brand Name *
              </label>
              <input
                id="stk-name"
                type="text"
                required
                value={medName}
                onChange={(e) => setMedName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="stk-gen" className="block text-xs font-medium mb-1">
                  Generic
                </label>
                <input
                  id="stk-gen"
                  type="text"
                  value={medGeneric}
                  onChange={(e) => setMedGeneric(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="stk-form" className="block text-xs font-medium mb-1">
                  Form
                </label>
                <select
                  id="stk-form"
                  value={medForm}
                  onChange={(e) => setMedForm(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  <option>Tablet</option>
                  <option>Capsule</option>
                  <option>Injection</option>
                  <option>Syrup</option>
                  <option>Gel</option>
                  <option>Support</option>
                </select>
              </div>
              <div>
                <label htmlFor="stk-str" className="block text-xs font-medium mb-1">
                  Strength
                </label>
                <input
                  id="stk-str"
                  type="text"
                  value={medStrength}
                  onChange={(e) => setMedStrength(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="stk-price" className="block text-xs font-medium mb-1">
                  Unit Price (Tk)
                </label>
                <input
                  id="stk-price"
                  type="number"
                  min={0}
                  value={medPrice}
                  onChange={(e) => setMedPrice(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="stk-qty" className="block text-xs font-medium mb-1">
                  Initial Stock
                </label>
                <input
                  id="stk-qty"
                  type="number"
                  min={0}
                  value={medStock}
                  onChange={(e) => setMedStock(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="stk-exp" className="block text-xs font-medium mb-1">
                  Expiry
                </label>
                <input
                  id="stk-exp"
                  type="date"
                  value={medExpiry}
                  onChange={(e) => setMedExpiry(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>
            <input type="hidden" value={medBatch} readOnly />
            {stockFeedback && <p className="text-xs text-emerald-700 dark:text-emerald-400">{stockFeedback}</p>}
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 dark:bg-sky-600 px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              Save Stock Item
            </button>
          </form>

          <section className="xl:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 font-semibold text-slate-600 dark:text-slate-400">
                    <th className="py-2 px-3">SKU</th>
                    <th className="py-2 px-3">Medicine</th>
                    <th className="py-2 px-3">Form</th>
                    <th className="py-2 px-3 text-right">Rate</th>
                    <th className="py-2 px-3 text-right">Stock</th>
                    {isDefaultAdmin && <th className="py-2 px-3 text-right">Restock</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {inventory.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2 px-3 font-mono">{item.sku}</td>
                      <td className="py-2 px-3 font-semibold">
                        {item.name} {item.strength}
                        <div className="text-[11px] font-normal text-slate-500">{item.genericName}</div>
                      </td>
                      <td className="py-2 px-3">{item.form}</td>
                      <td className="py-2 px-3 text-right font-mono">{formatNumber(item.unitPrice)} Tk</td>
                      <td className="py-2 px-3 text-right font-mono font-bold">{item.stock}</td>
                      {isDefaultAdmin && (
                        <td className="py-2 px-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              onSaveInventoryItem({ ...item, stock: item.stock + 50 }, false)
                            }
                            className="rounded border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-[11px] hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            +50 Stock
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Return Modal */}
      {returnTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h3 className="font-display text-base font-bold">
              Return Medicines — {returnTarget.invoiceNo}
            </h3>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {returnTarget.items.map((line) => {
                const maxRet = Math.max(0, line.quantity - line.returnedQty);
                return (
                  <div key={line.lineId} className="flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-semibold">{line.medicineName}</div>
                      <div className="text-slate-500">Sold: {line.quantity} · Returnable: {maxRet}</div>
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={maxRet}
                      value={returnQtyMap[line.lineId] ?? 0}
                      onChange={(e) =>
                        setReturnQtyMap((prev) => ({
                          ...prev,
                          [line.lineId]: Math.min(maxRet, Math.max(0, parseInt(e.target.value || '0', 10))),
                        }))
                      }
                      className="w-20 rounded border border-slate-200 dark:border-slate-700 px-2 py-1 text-right font-mono"
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onReturnSale(returnTarget.id, returnQtyMap);
                  setReturnTarget(null);
                }}
                className="rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white"
              >
                Confirm Return &amp; Restore Stock
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

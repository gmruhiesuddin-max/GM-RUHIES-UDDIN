import React, { useMemo, useRef, useState } from 'react';
import {
  FileDown,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type {
  AgeUnit,
  ClinicSettings,
  DoctorProfile,
  MemoDepartmentType,
  MemoLineItem,
  MemoRecord,
  OperatorProfile,
  PaperSize,
  PatientProfile,
  ServiceItem,
  SexOption,
} from '../types/memo';
import { DEFAULT_DOCTORS } from '../data/initialServices';
import {
  calculateMemoTotals,
  createCustomNoteLineItem,
  formatTk,
  rankServiceMatches,
} from '../utils/memoMath';
import { PrintableMemoPreview } from './PrintableMemoPreview';
import { PatientSearchBanner } from './PatientSearchBanner';

interface MemoBuilderProps {
  memo: MemoRecord;
  services: ServiceItem[];
  settings: ClinicSettings;
  operators?: OperatorProfile[];
  lockedOperator?: OperatorProfile;
  patients?: PatientProfile[];
  doctors?: DoctorProfile[];
  allowDiagnostic?: boolean;
  allowHospital?: boolean;
  isEditingExisting: boolean;
  onChangeMemo: (updated: MemoRecord) => void;
  onSaveMemo: (memo: MemoRecord) => void;
  onNewMemo: () => void;
  onExportPdf: (memo: MemoRecord, paperSize: PaperSize) => Promise<void>;
  onPrint: (paperSize: PaperSize) => void;
  onOpenReturnModal?: (memo: MemoRecord) => void;
}

export const MemoBuilder: React.FC<MemoBuilderProps> = ({
  memo,
  services,
  settings,
  operators = [],
  lockedOperator,
  patients = [],
  doctors = [],
  allowDiagnostic = true,
  allowHospital = true,
  isEditingExisting,
  onChangeMemo,
  onSaveMemo,
  onNewMemo,
  onExportPdf,
  onPrint,
  onOpenReturnModal,
}) => {
  const [serviceQuery, setServiceQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const [stagedService, setStagedService] = useState<ServiceItem | null>(null);
  const [customNote, setCustomNote] = useState('');
  const [customQty, setCustomQty] = useState('1');
  const [customTk, setCustomTk] = useState('');
  const [customNoteError, setCustomNoteError] = useState('');
  const serviceSearchInputRef = useRef<HTMLInputElement>(null);
  const customNoteInputRef = useRef<HTMLInputElement>(null);
  const [validationError, setValidationError] = useState('');
  const [saveFeedback, setSaveFeedback] = useState('');
  const [exportingPdf, setExportingPdf] = useState(false);

  const activeServices = useMemo(
    () => services.filter((s) => s.status === 'Active'),
    [services]
  );

  const categories = useMemo(() => {
    const set = new Set(activeServices.map((s) => s.category));
    return ['All', ...Array.from(set)];
  }, [activeServices]);

  const matchingServices = useMemo(
    () => rankServiceMatches(services, serviceQuery, selectedCategory, 12),
    [services, serviceQuery, selectedCategory]
  );

  const totals = useMemo(() => calculateMemoTotals(memo), [memo]);

  const updateField = <K extends keyof MemoRecord>(key: K, value: MemoRecord[K]) => {
    setValidationError('');
    setSaveFeedback('');
    onChangeMemo({
      ...memo,
      [key]: value,
      updatedAt: new Date().toISOString(),
    });
  };


  const stageServiceToQuickBar = (svc: ServiceItem) => {
    setValidationError('');
    setSaveFeedback('');
    setCustomNoteError('');
    setStagedService(svc);
    setCustomNote('');
    setCustomQty('1');
    setCustomTk(String(svc.price));
    setServiceQuery('');
    setHighlightedIdx(0);
    requestAnimationFrame(() => {
      customNoteInputRef.current?.focus();
    });
  };

  const clearStagedService = () => {
    setStagedService(null);
    setCustomNote('');
    setCustomQty('1');
    setCustomTk('');
    setCustomNoteError('');
  };

  const addCustomLineItem = () => {
    setValidationError('');
    const nextItems: MemoLineItem[] = [
      ...memo.items,
      {
        uid: `line-custom-${Date.now()}`,
        serviceUid: 'custom',
        servId: 0,
        serviceName: 'Custom Service / Charge',
        category: 'Hospital',
        room: '',
        unitPrice: 0,
        quantity: 1,
        returnedQty: 0,
      },
    ];
    onChangeMemo({ ...memo, items: nextItems, updatedAt: new Date().toISOString() });
  };

  const handleAddCustomNoteItem = () => {
    setValidationError('');
    setSaveFeedback('');
    const newItem = createCustomNoteLineItem(customNote, customQty, customTk, stagedService);
    if (!newItem) {
      setCustomNoteError('Write a note/charge name or Tk amount first.');
      customNoteInputRef.current?.focus();
      return;
    }
    setCustomNoteError('');

    const existingIdx =
      newItem.serviceUid !== 'custom'
        ? memo.items.findIndex(
            (item) =>
              item.serviceUid === newItem.serviceUid &&
              item.serviceName === newItem.serviceName &&
              item.unitPrice === newItem.unitPrice
          )
        : -1;

    const nextItems =
      existingIdx >= 0
        ? memo.items.map((item, idx) =>
            idx === existingIdx ? { ...item, quantity: item.quantity + newItem.quantity } : item
          )
        : [...memo.items, newItem];

    const returnFocusToSearch = Boolean(stagedService);
    onChangeMemo({
      ...memo,
      items: nextItems,
      updatedAt: new Date().toISOString(),
    });
    setStagedService(null);
    setCustomNote('');
    setCustomQty('1');
    setCustomTk('');
    requestAnimationFrame(() => {
      if (returnFocusToSearch) {
        serviceSearchInputRef.current?.focus();
      } else {
        customNoteInputRef.current?.focus();
      }
    });
  };

  const handleCustomQuickKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAddCustomNoteItem();
    } else if (e.key === 'Escape' && stagedService) {
      e.preventDefault();
      clearStagedService();
      serviceSearchInputRef.current?.focus();
    }
  };

  const updateLineItem = (uid: string, patch: Partial<MemoLineItem>) => {
    const nextItems = memo.items.map((item) =>
      item.uid === uid ? { ...item, ...patch } : item
    );
    onChangeMemo({ ...memo, items: nextItems, updatedAt: new Date().toISOString() });
  };

  const removeLineItem = (uid: string) => {
    const nextItems = memo.items.filter((item) => item.uid !== uid);
    onChangeMemo({ ...memo, items: nextItems, updatedAt: new Date().toISOString() });
  };

  const effectiveMemo =
    !isEditingExisting && lockedOperator
      ? {
          ...memo,
          printedBy: lockedOperator.displayName,
          createdByOperatorId: lockedOperator.id,
          createdByUsername: lockedOperator.username,
        }
      : memo;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memo.patientName.trim()) {
      setValidationError('Patient Name (PT Name) is required before saving.');
      return;
    }
    if (memo.items.length === 0) {
      setValidationError('Add at least one service or test item to the memo.');
      return;
    }
    onSaveMemo(effectiveMemo);
    setSaveFeedback('Memo saved to encrypted local vault.');
  };

  const handlePdfClick = async () => {
    setExportingPdf(true);
    try {
      await onExportPdf(effectiveMemo, memo.paperSize);
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: Billing Form */}
      <form
        onSubmit={handleSave}
        className="xl:col-span-7 space-y-5 no-print"
        noValidate
      >
        <PatientSearchBanner
          patients={patients}
          selectedPatientId={memo.patientId}
          onSelectPatient={(found) => {
            if (!found) {
              onChangeMemo({ ...memo, patientId: '', updatedAt: new Date().toISOString() });
            } else {
              onChangeMemo({
                ...memo,
                patientId: found.patientId,
                patientName: found.name,
                sex: found.sex,
                age: found.age,
                ageUnit: found.ageUnit,
                mobile: found.mobile,
                address: found.address,
                updatedAt: new Date().toISOString(),
              });
            }
          }}
          label="Search Registered Patient (Manual Serial ID, Name, or Phone Number)"
        />

        {/* Patient Details Card */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                {isEditingExisting ? `Editing Memo ${memo.memoNo}` : 'New Patient Cash Memo'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {settings.clinicName} · {settings.experienceLabel}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {isEditingExisting && onOpenReturnModal && (
                <button
                  type="button"
                  onClick={() => onOpenReturnModal(memo)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Process Return
                </button>
              )}
              <button
                type="button"
                onClick={onNewMemo}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Reset / New
              </button>
            </div>
          </div>

          {/* Unified Patient ID Linker + Memo Department Selector */}
          <div className="mb-3.5 rounded-lg border border-sky-200/80 dark:border-sky-900/70 bg-sky-50/50 dark:bg-sky-950/20 p-3 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-7">
              <label htmlFor="memo-patient-link" className="block text-[11px] font-semibold text-sky-900 dark:text-sky-300 mb-1">
                Link Registered Patient ID (Auto-fills Patient &amp; Doctor)
              </label>
              <select
                id="memo-patient-link"
                value={memo.patientId ?? ''}
                onChange={(e) => {
                  const chosenId = e.target.value;
                  const found = patients.find((p) => p.patientId === chosenId);
                  if (!found) {
                    onChangeMemo({ ...memo, patientId: '', updatedAt: new Date().toISOString() });
                    return;
                  }
                  onChangeMemo({
                    ...memo,
                    patientId: found.patientId,
                    patientName: found.name,
                    sex: found.sex,
                    age: found.age,
                    ageUnit: found.ageUnit,
                    mobile: found.mobile,
                    address: found.address,
                    updatedAt: new Date().toISOString(),
                  });
                }}
                className="w-full rounded-lg border border-sky-200 dark:border-sky-800 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="">Walk-in / Direct Memo (No Patient ID)</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.patientId}>
                    {p.patientId} — {p.name} ({p.mobile || 'No Mobile'})
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-5">
              <span className="block text-[11px] font-semibold text-sky-900 dark:text-sky-300 mb-1">
                Memo Department
              </span>
              <div className="inline-flex w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-0.5">
                {allowDiagnostic && (
                  <button
                    type="button"
                    onClick={() => updateField('memoType', 'Diagnostic' as MemoDepartmentType)}
                    className={`flex-1 rounded-md py-1 text-xs font-semibold transition-colors ${
                      (memo.memoType ?? 'Diagnostic') === 'Diagnostic'
                        ? 'bg-amber-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Diagnostic Memo
                  </button>
                )}
                {allowHospital && (
                  <button
                    type="button"
                    onClick={() => updateField('memoType', 'Hospital' as MemoDepartmentType)}
                    className={`flex-1 rounded-md py-1 text-xs font-semibold transition-colors ${
                      memo.memoType === 'Hospital'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Hospital Memo
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
            <div className="sm:col-span-6">
              <label htmlFor="memo-id" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                ID NO
              </label>
              <input
                id="memo-id"
                type="text"
                value={memo.memoNo}
                onChange={(e) => updateField('memoNo', e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div className="sm:col-span-6">
              <label htmlFor="memo-date" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                DATE
              </label>
              <input
                id="memo-date"
                type="date"
                value={memo.date}
                onChange={(e) => updateField('date', e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="sm:col-span-8">
              <label htmlFor="pt-name" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                PT Name <span className="text-red-600">*</span>
              </label>
              <input
                id="pt-name"
                type="text"
                placeholder="Enter patient full name"
                value={memo.patientName}
                onChange={(e) => updateField('patientName', e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="pt-sex" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Sex
              </label>
              <select
                id="pt-sex"
                value={memo.sex}
                onChange={(e) => updateField('sex', e.target.value as SexOption)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="">Select</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="pt-age" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Age
              </label>
              <input
                id="pt-age"
                type="text"
                placeholder="e.g. 9"
                value={memo.age}
                onChange={(e) => updateField('age', e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="pt-age-unit" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Unit
              </label>
              <select
                id="pt-age-unit"
                value={memo.ageUnit}
                onChange={(e) => updateField('ageUnit', e.target.value as AgeUnit)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="Years">Years</option>
                <option value="Months">Months</option>
                <option value="Days">Days</option>
              </select>
            </div>
            <div className="sm:col-span-6">
              <label htmlFor="pt-mobile" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Mobile
              </label>
              <input
                id="pt-mobile"
                type="tel"
                placeholder="017XX-XXXXXX"
                value={memo.mobile}
                onChange={(e) => updateField('mobile', e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="sm:col-span-5">
              <label htmlFor="pt-address" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Address
              </label>
              <input
                id="pt-address"
                type="text"
                placeholder="City / Upazila / Area"
                value={memo.address}
                onChange={(e) => updateField('address', e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="sm:col-span-7">
              <label htmlFor="pt-doctor" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Requested By (Doctor)
              </label>
              <input
                id="pt-doctor"
                list="pongu-doctor-list"
                placeholder="Select or type consultant name"
                value={memo.requestedBy}
                onChange={(e) => updateField('requestedBy', e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <datalist id="pongu-doctor-list">
                {(doctors.length > 0
                  ? doctors.map((d) => `${d.name}${d.qualification ? ` — ${d.qualification}` : ''}`)
                  : DEFAULT_DOCTORS
                ).map((doc) => (
                  <option key={doc} value={doc} />
                ))}
              </datalist>
            </div>
          </div>
        </section>

        {/* Service Picker & Line Items */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Services &amp; Tests ({memo.items.length})
            </h3>
            <button
              type="button"
              onClick={addCustomLineItem}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Custom Charge
            </button>
          </div>

          {/* Search Catalog Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 mb-3">
            <div className="sm:col-span-8 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={serviceSearchInputRef}
                type="search"
                aria-label="Search service or test by name or Serv ID"
                placeholder="Type test name or ID and press Enter to fill below (e.g. CBC, 742, USG)..."
                value={serviceQuery}
                onChange={(e) => {
                  setServiceQuery(e.target.value);
                  setHighlightedIdx(0);
                }}
                onKeyDown={(e) => {
                  const hasFilter = serviceQuery.trim().length > 0 || selectedCategory !== 'All';
                  if (e.key === 'ArrowDown' && hasFilter && matchingServices.length > 0) {
                    e.preventDefault();
                    setHighlightedIdx((prev) => Math.min(matchingServices.length - 1, prev + 1));
                  } else if (e.key === 'ArrowUp' && hasFilter && matchingServices.length > 0) {
                    e.preventDefault();
                    setHighlightedIdx((prev) => Math.max(0, prev - 1));
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    if (hasFilter && matchingServices.length > 0) {
                      const target = matchingServices[highlightedIdx] ?? matchingServices[0];
                      if (target) {
                        stageServiceToQuickBar(target);
                      }
                    }
                  } else if (e.key === 'Escape' && serviceQuery) {
                    e.preventDefault();
                    setServiceQuery('');
                    setHighlightedIdx(0);
                  }
                }}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div className="sm:col-span-4">
              <select
                aria-label="Filter service picker by category"
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  setHighlightedIdx(0);
                }}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'All' ? 'All Categories' : cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quick-Add Suggestions */}
          {(serviceQuery.trim().length > 0 || selectedCategory !== 'All') && (
            <div className="mb-3 max-h-52 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 bg-slate-50/70 dark:bg-slate-950/70">
              {matchingServices.length === 0 ? (
                <p className="p-3 text-xs text-slate-500 dark:text-slate-400">
                  No active services matched "{serviceQuery}".
                </p>
              ) : (
                matchingServices.map((svc, idx) => {
                  const isHighlighted = idx === highlightedIdx;
                  return (
                    <button
                      key={svc.uid}
                      type="button"
                      onMouseEnter={() => setHighlightedIdx(idx)}
                      onClick={() => stageServiceToQuickBar(svc)}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2 text-left transition-colors ${
                        isHighlighted
                          ? 'bg-sky-50 dark:bg-slate-800/90'
                          : 'hover:bg-sky-50 dark:hover:bg-slate-800/80'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {svc.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          ID #{svc.servId} · {svc.category}
                          {svc.room ? ` · Room ${svc.room}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                          {formatTk(svc.price)}
                        </span>
                        <span className="text-xs font-medium text-sky-700 dark:text-sky-400">
                          {isHighlighted ? 'Enter / Select' : 'Select'}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}

          {/* Quick Note + Quantity + Tk Add Bar */}
          <div className="pt-2.5 mb-3 border-t border-slate-100 dark:border-slate-800">
            {stagedService && (
              <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/40 px-3 py-1.5">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {stagedService.name}
                  {customNote.trim() && (
                    <span className="font-normal text-sky-700 dark:text-sky-300">
                      {' '}({customNote.trim().replace(/^\((.*)\)$/, '$1').trim()})
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={clearStagedService}
                  aria-label="Clear selected test"
                  className="text-[11px] font-medium text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 shrink-0"
                >
                  Clear
                </button>
              </div>
            )}
            <div className="grid grid-cols-12 gap-2 items-end">
              <div className="col-span-12 sm:col-span-6">
                <label
                  htmlFor="quick-custom-note"
                  className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
                >
                  Note / Custom Service
                </label>
                <input
                  ref={customNoteInputRef}
                  id="quick-custom-note"
                  type="text"
                  aria-label="Note or custom service name"
                  placeholder={
                    stagedService
                      ? 'Optional note — shown inside ( ) brackets...'
                      : 'Write custom service or note (e.g. Cabin, Dressing)...'
                  }
                  value={customNote}
                  onChange={(e) => {
                    setCustomNote(e.target.value);
                    if (customNoteError) setCustomNoteError('');
                  }}
                  onKeyDown={handleCustomQuickKeyDown}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div className="col-span-4 sm:col-span-2">
                <label
                  htmlFor="quick-custom-qty"
                  className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
                >
                  Quantity
                </label>
                <input
                  id="quick-custom-qty"
                  type="number"
                  min={1}
                  aria-label="Quick add quantity"
                  value={customQty}
                  onChange={(e) => setCustomQty(e.target.value)}
                  onKeyDown={handleCustomQuickKeyDown}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-center text-sm font-mono text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div className="col-span-4 sm:col-span-2">
                <label
                  htmlFor="quick-custom-tk"
                  className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
                >
                  Tk
                </label>
                <input
                  id="quick-custom-tk"
                  type="number"
                  min={0}
                  aria-label="Quick add amount in Tk"
                  placeholder="Tk"
                  value={customTk}
                  onChange={(e) => {
                    setCustomTk(e.target.value);
                    if (customNoteError) setCustomNoteError('');
                  }}
                  onKeyDown={handleCustomQuickKeyDown}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-right text-sm font-mono text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div className="col-span-4 sm:col-span-2">
                <button
                  type="button"
                  onClick={handleAddCustomNoteItem}
                  aria-label="Add note item"
                  className="w-full inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 dark:bg-sky-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  Add
                </button>
              </div>
            </div>
            {customNoteError && (
              <p role="alert" className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                {customNoteError}
              </p>
            )}
          </div>

          {/* Selected Services Table */}
          {memo.items.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No services added yet. Search above or add from the Service List dashboard.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-400">
                    <th className="py-2 px-2.5 w-10">SL</th>
                    <th className="py-2 px-2.5">Service Name</th>
                    <th className="py-2 px-2.5 w-20 text-center">Qty</th>
                    <th className="py-2 px-2.5 w-28 text-right">Unit (Tk)</th>
                    <th className="py-2 px-2.5 w-24 text-right">Total</th>
                    <th className="py-2 px-2 w-10" aria-label="Remove" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {memo.items.map((item, idx) => {
                    const activeQty = Math.max(0, item.quantity - item.returnedQty);
                    return (
                      <tr key={item.uid} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-2 px-2.5 font-mono text-xs text-slate-500 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-2 px-2.5">
                          {item.serviceUid === 'custom' ? (
                            <input
                              type="text"
                              aria-label={`Service name for line ${idx + 1}`}
                              value={item.serviceName}
                              onChange={(e) => updateLineItem(item.uid, { serviceName: e.target.value })}
                              className="w-full bg-transparent text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:underline"
                            />
                          ) : (
                            <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                              {item.serviceName}
                            </span>
                          )}
                          {item.returnedQty > 0 && (
                            <span className="text-[11px] font-medium text-red-600 dark:text-red-400">
                              Returned: {item.returnedQty}
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-2.5 text-center">
                          <input
                            type="number"
                            min={1}
                            aria-label={`Quantity for ${item.serviceName}`}
                            value={item.quantity}
                            onChange={(e) =>
                              updateLineItem(item.uid, {
                                quantity: Math.max(1, parseInt(e.target.value || '1', 10)),
                              })
                            }
                            className="w-14 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-1.5 py-1 text-center font-mono text-xs tabular-nums"
                          />
                        </td>
                        <td className="py-2 px-2.5 text-right">
                          <input
                            type="number"
                            min={0}
                            aria-label={`Unit price for ${item.serviceName}`}
                            value={item.unitPrice}
                            onChange={(e) =>
                              updateLineItem(item.uid, {
                                unitPrice: Math.max(0, Number(e.target.value || 0)),
                              })
                            }
                            className="w-24 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-right font-mono text-xs tabular-nums"
                          />
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                          {(activeQty * item.unitPrice).toLocaleString('en-US')}
                        </td>
                        <td className="py-2 px-2 text-right">
                          <button
                            type="button"
                            onClick={() => removeLineItem(item.uid)}
                            aria-label={`Remove ${item.serviceName}`}
                            className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Financial Adjustments & Save */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Payment Summary
              </h3>
              <span
                aria-label={`Payment status: ${totals.status}`}
                className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  totals.status === 'Paid'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                    : totals.status === 'Due'
                    ? 'bg-red-100 text-red-800 dark:bg-red-950/70 dark:text-red-300 border border-red-200 dark:border-red-800'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                }`}
              >
                {totals.status}
              </span>
            </div>
            <button
              type="button"
              onClick={() => updateField('paid', totals.payableAmount)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0"
            >
              <UserCheck className="w-3.5 h-3.5" />
              Mark Full Paid ({formatTk(totals.payableAmount)})
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
            {/* Compact Color-Coded Sequential Ledger */}
            <div className="lg:col-span-8 rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-200/80 dark:divide-slate-800 overflow-hidden">
              {/* 1. Grand Total (Amber / Orange) */}
              <div className="flex items-center justify-between gap-3 px-3 py-1.5 border-l-4 border-l-amber-500 bg-amber-50/90 dark:bg-amber-950/35">
                <span className="text-xs font-bold text-amber-950 dark:text-amber-200">
                  Grand Total
                </span>
                <span className="font-mono text-sm font-bold text-amber-950 dark:text-amber-100 tabular-nums">
                  {formatTk(totals.grossTotal)}
                </span>
              </div>

              {/* Optional Return Adjustment Rows */}
              {totals.returnedTotal > 0 && (
                <>
                  <div className="flex items-center justify-between gap-3 px-3 py-1.5 border-l-4 border-l-rose-500 bg-rose-50/80 dark:bg-rose-950/35">
                    <span className="text-xs font-semibold text-rose-800 dark:text-rose-300">
                      Returned Amount
                    </span>
                    <span className="font-mono text-sm font-bold text-rose-700 dark:text-rose-300 tabular-nums">
                      -{formatTk(totals.returnedTotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-3 py-1.5 border-l-4 border-l-slate-500 bg-slate-100/80 dark:bg-slate-800/60">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Net Total
                    </span>
                    <span className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                      {formatTk(totals.netTotal)}
                    </span>
                  </div>
                </>
              )}

              {/* 2. Advance & Advance Date (Red / Coral) */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-l-4 border-l-red-500 bg-red-50/60 dark:bg-red-950/25">
                <label htmlFor="fin-advance" className="text-xs font-bold text-red-700 dark:text-red-300 shrink-0">
                  Advance (Tk)
                </label>
                <div className="flex items-center gap-1.5">
                  <label htmlFor="fin-advance-date" className="sr-only">
                    Advance Date
                  </label>
                  <input
                    id="fin-advance-date"
                    type="date"
                    aria-label="Advance Date"
                    title="Advance Date"
                    value={memo.advanceDate}
                    onChange={(e) => updateField('advanceDate', e.target.value)}
                    className="w-[126px] rounded border border-red-200 dark:border-red-900/70 bg-white dark:bg-slate-950 px-2 py-1 text-xs font-mono text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                  <input
                    id="fin-advance"
                    type="number"
                    min={0}
                    value={memo.advance}
                    onChange={(e) => updateField('advance', Math.max(0, Number(e.target.value || 0)))}
                    className="w-24 rounded border border-red-200 dark:border-red-900/70 bg-white dark:bg-slate-950 px-2 py-1 text-right text-sm font-mono font-semibold text-red-700 dark:text-red-300 tabular-nums focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                </div>
              </div>

              {/* 3. Discount (Yellow / Gold) */}
              <div className="flex items-center justify-between gap-3 px-3 py-1.5 border-l-4 border-l-yellow-500 bg-yellow-50/85 dark:bg-yellow-950/25">
                <label htmlFor="fin-discount" className="text-xs font-bold text-amber-900 dark:text-yellow-300">
                  Discount (Tk)
                </label>
                <input
                  id="fin-discount"
                  type="number"
                  min={0}
                  value={memo.discount}
                  onChange={(e) => updateField('discount', Math.max(0, Number(e.target.value || 0)))}
                  className="w-24 rounded border border-yellow-300 dark:border-yellow-900/70 bg-white dark:bg-slate-950 px-2 py-1 text-right text-sm font-mono font-semibold text-slate-900 dark:text-yellow-200 tabular-nums focus:outline-none focus:ring-2 focus:ring-yellow-500"
                />
              </div>

              {/* 4. Payable Amount (Sky / Blue — Double-click amount to auto-fill Paid) */}
              <div className="flex items-center justify-between gap-3 px-3 py-1.5 border-l-4 border-l-sky-600 bg-sky-50/90 dark:bg-sky-950/35">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-bold text-sky-900 dark:text-sky-200">
                    Payable Amount
                  </span>
                  <span className="text-[10px] font-medium text-sky-700/80 dark:text-sky-400/80 whitespace-nowrap">
                    (2× click Tk = Full Paid)
                  </span>
                </div>
                <span
                  role="button"
                  tabIndex={0}
                  data-testid="payable-amount-value"
                  title="Double-click to move full Payable Amount into Paid (Tk)"
                  aria-label={`Payable Amount ${formatTk(totals.payableAmount)}, double-click to fill Paid`}
                  onDoubleClick={() => updateField('paid', totals.payableAmount)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      updateField('paid', totals.payableAmount);
                    }
                  }}
                  className="cursor-pointer select-none rounded border border-sky-200 dark:border-sky-800 bg-white/90 dark:bg-slate-950/90 px-2.5 py-0.5 font-mono text-sm font-bold text-sky-800 dark:text-sky-200 hover:bg-sky-100 dark:hover:bg-sky-900/60 transition-colors tabular-nums"
                >
                  {formatTk(totals.payableAmount)}
                </span>
              </div>

              {/* 5. Paid (Emerald / Green) */}
              <div className="flex items-center justify-between gap-3 px-3 py-1.5 border-l-4 border-l-emerald-500 bg-emerald-50/75 dark:bg-emerald-950/30">
                <label htmlFor="fin-paid" className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
                  Paid (Tk)
                </label>
                <input
                  id="fin-paid"
                  type="number"
                  min={0}
                  value={memo.paid}
                  onChange={(e) => updateField('paid', Math.max(0, Number(e.target.value || 0)))}
                  className="w-24 rounded border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-950 px-2 py-1 text-right text-sm font-mono font-bold text-emerald-800 dark:text-emerald-200 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* 6. Current Due (Crimson Red when due > 0, Emerald Green when 0) */}
              <div
                className={`flex items-center justify-between gap-3 px-3 py-1.5 border-l-4 ${
                  totals.dueAmount > 0
                    ? 'border-l-red-600 bg-red-100/80 dark:bg-red-950/45'
                    : 'border-l-emerald-600 bg-emerald-100/75 dark:bg-emerald-950/40'
                }`}
              >
                <span
                  className={`text-xs font-bold uppercase tracking-wide ${
                    totals.dueAmount > 0
                      ? 'text-red-800 dark:text-red-300'
                      : 'text-emerald-800 dark:text-emerald-300'
                  }`}
                >
                  Current Due
                </span>
                <span
                  className={`font-mono text-base font-bold tabular-nums ${
                    totals.dueAmount > 0
                      ? 'text-red-700 dark:text-red-300'
                      : 'text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {formatTk(totals.dueAmount)}
                </span>
              </div>

              {/* Optional Refund Due Row */}
              {totals.refundDue > 0 && (
                <div className="flex items-center justify-between gap-3 px-3 py-1.5 border-l-4 border-l-rose-600 bg-rose-100/85 dark:bg-rose-950/50">
                  <span className="text-xs font-bold text-rose-800 dark:text-rose-200">
                    Refund Due
                  </span>
                  <span className="font-mono text-sm font-bold text-rose-800 dark:text-rose-200 tabular-nums">
                    {formatTk(totals.refundDue)}
                  </span>
                </div>
              )}
            </div>

            {/* Printed By & Optional Note compactly alongside the ledger */}
            <div className="lg:col-span-4 space-y-2.5">
              <div>
                <label htmlFor="fin-operator" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Printed By
                </label>
                <input
                  id="fin-operator"
                  type="text"
                  readOnly={Boolean(lockedOperator)}
                  list={lockedOperator ? undefined : 'operator-names-list'}
                  value={!isEditingExisting && lockedOperator ? lockedOperator.displayName : memo.printedBy}
                  onChange={(e) => {
                    if (lockedOperator) return;
                    updateField('printedBy', e.target.value);
                  }}
                  className={`w-full rounded-lg border px-3 py-1.5 text-sm focus:outline-none ${
                    lockedOperator
                      ? 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/70 text-slate-800 dark:text-slate-200 font-semibold cursor-not-allowed'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-sky-500'
                  }`}
                />
                {lockedOperator ? (
                  <p className="mt-1 text-[11px] text-sky-700 dark:text-sky-400">
                    Active login: @{lockedOperator.username}
                  </p>
                ) : (
                  <datalist id="operator-names-list">
                    {operators
                      .filter((op) => op.active)
                      .map((op) => (
                        <option key={op.id} value={op.displayName} />
                      ))}
                  </datalist>
                )}
              </div>
              <div>
                <label htmlFor="fin-notes" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Optional Note
                </label>
                <input
                  id="fin-notes"
                  type="text"
                  placeholder="Ward / Bed / Remarks"
                  value={memo.notes}
                  onChange={(e) => updateField('notes', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>
          </div>

          {validationError && (
            <div role="alert" className="mt-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300">
              {validationError}
            </div>
          )}
          {saveFeedback && (
            <div role="status" className="mt-3 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              {saveFeedback}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0"
            >
              <Save className="w-4 h-4" />
              {isEditingExisting ? 'Update Memo' : 'Save Memo'}
            </button>
            <button
              type="button"
              onClick={handlePdfClick}
              disabled={exportingPdf}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <FileDown className="w-4 h-4" />
              {exportingPdf ? 'Generating PDF...' : `Save PDF (${memo.paperSize})`}
            </button>
            <button
              type="button"
              onClick={() => onPrint(memo.paperSize)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              Print ({memo.paperSize})
            </button>
          </div>
        </section>
      </form>

      {/* Right: Live A5 / A4 Print Preview */}
      <aside className="xl:col-span-5 xl:sticky xl:top-20 space-y-3">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2.5 no-print">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Live Print Preview
          </span>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg" role="group" aria-label="Paper size">
            {(['A5', 'A4'] as PaperSize[]).map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => updateField('paperSize', size)}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  memo.paperSize === size
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {size}
              </button>
            ))}
          </div>
        </div>

        <div className="print-only-container overflow-x-auto">
          <PrintableMemoPreview
            id="active-memo-preview"
            memo={effectiveMemo}
            settings={settings}
            paperSize={memo.paperSize}
          />
        </div>
      </aside>
    </div>
  );
};

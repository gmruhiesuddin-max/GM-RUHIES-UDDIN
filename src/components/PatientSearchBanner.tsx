import React, { useMemo, useState } from 'react';
import { Search, UserCheck, X } from 'lucide-react';
import type { PatientProfile } from '../types/memo';

interface PatientSearchBannerProps {
  patients: PatientProfile[];
  selectedPatientId?: string;
  onSelectPatient: (patient: PatientProfile | null) => void;
  label?: string;
}

export const PatientSearchBanner: React.FC<PatientSearchBannerProps> = ({
  patients,
  selectedPatientId,
  onSelectPatient,
  label = 'Patient Search (Manual Serial ID, Name, or Phone Number)',
}) => {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  const selectedPatient = useMemo(
    () => patients.find((p) => p.patientId === selectedPatientId) ?? null,
    [patients, selectedPatientId]
  );

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const cleanNum = q.startsWith('#') ? q.slice(1) : q;
    return patients.filter((p) => {
      const listSerialStr = String(p.serialNo ?? '');
      const docSerialStr = String(p.doctorSerialNo ?? '');
      return (
        listSerialStr === cleanNum ||
        docSerialStr === cleanNum ||
        p.patientId.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.mobile.toLowerCase().includes(q)
      );
    }).slice(0, 10);
  }, [patients, query]);

  return (
    <div className="rounded-xl border border-sky-300 dark:border-sky-800 bg-gradient-to-r from-sky-50 to-blue-50 dark:from-sky-950/40 dark:to-slate-900 p-4 shadow-sm no-print space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <UserCheck className="w-4 h-4 text-sky-700 dark:text-sky-400" />
          <span className="text-xs font-bold uppercase tracking-wider text-sky-900 dark:text-sky-200">
            {label}
          </span>
        </div>
        {selectedPatient ? (
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-100 text-emerald-900 dark:bg-emerald-950/80 dark:text-emerald-300 px-2.5 py-1 text-xs font-semibold">
              Selected: #{selectedPatient.serialNo ?? '—'} {selectedPatient.name} ({selectedPatient.patientId})
              {selectedPatient.doctorName ? ` · ${selectedPatient.doctorName}` : ''}
            </span>
            <button
              type="button"
              onClick={() => onSelectPatient(null)}
              aria-label="Clear selected patient"
              className="text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 p-1"
              title="Clear patient selection"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <span className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
            ⚠ Please search &amp; select a patient before proceeding with work.
          </span>
        )}
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          aria-label="Search patient by Manual Serial ID, Name or Phone Number"
          placeholder="Search by Manual Serial ID (e.g. 1, 12), Patient Name, or Phone Number..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          className="w-full rounded-lg border border-sky-300 dark:border-sky-700 bg-white dark:bg-slate-950 pl-9 pr-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
        />

        {isOpen && query.trim().length > 0 && (
          <div className="absolute left-0 right-0 top-full mt-1.5 max-h-64 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg z-30 divide-y divide-slate-100 dark:divide-slate-800">
            {searchResults.length === 0 ? (
              <div className="p-3 text-xs text-slate-500 dark:text-slate-400">
                No registered patients matched "{query}". Try another Serial ID, name, or phone number.
              </div>
            ) : (
              searchResults.map((pat) => (
                <button
                  key={pat.id}
                  type="button"
                  onClick={() => {
                    onSelectPatient(pat);
                    setQuery('');
                    setIsOpen(false);
                  }}
                  className="w-full p-2.5 flex items-center justify-between gap-3 text-left hover:bg-sky-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                      <span className="font-mono px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-950 text-sky-800 dark:text-sky-300">
                        SL #{pat.serialNo ?? '—'} {pat.doctorSerialNo ? `(Doc SL #${pat.doctorSerialNo})` : ''}
                      </span>
                      <span>{pat.name}</span>
                      <span className="font-mono text-slate-500">({pat.patientId})</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Mobile: {pat.mobile || 'No Phone'} · {pat.address || 'No Address'} · {pat.doctorName || 'General'}
                    </div>
                  </div>
                  <span className="text-xs font-bold text-sky-700 dark:text-sky-400 shrink-0">
                    Select
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};

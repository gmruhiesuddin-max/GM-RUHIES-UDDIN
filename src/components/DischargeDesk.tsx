import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, FileDown, FileText, Printer } from 'lucide-react';
import type {
  ClinicSettings,
  DischargeCertificateRecord,
  DischargeCondition,
  VaultState,
} from '../types/memo';
import { generateDischargeNo } from '../utils/hospitalLogic';
import { exportDischargeCertificatePdf } from '../utils/hospitalPdf';
import { formatDisplayDate } from '../utils/memoMath';
import { PonguLogo } from './PonguLogo';
import { PatientSearchBanner } from './PatientSearchBanner';

interface DischargeDeskProps {
  vault: VaultState;
  settings: ClinicSettings;
  activeOperatorName: string;
  preselectedPatientId?: string;
  preselectedDoctorId?: string;
  onSaveDischarge: (cert: DischargeCertificateRecord) => void;
  onPrintDischarge: (cert: DischargeCertificateRecord) => void;
}

export const DischargeDesk: React.FC<DischargeDeskProps> = ({
  vault,
  settings,
  activeOperatorName,
  preselectedPatientId,
  preselectedDoctorId,
  onSaveDischarge,
  onPrintDischarge,
}) => {
  const patients = vault.patients ?? [];
  const doctors = vault.doctors ?? [];
  const discharges = vault.discharges ?? [];
  const prescriptions = vault.prescriptions ?? [];
  const nextDischargeSeq = vault.nextDischargeSeq ?? discharges.length + 1;

  const today = new Date().toISOString().slice(0, 10);
  const [patientId, setPatientId] = useState<string>(
    () => preselectedPatientId || patients[0]?.patientId || ''
  );
  const [doctorId, setDoctorId] = useState<string>(
    () => preselectedDoctorId || doctors[0]?.id || ''
  );
  const [admissionDate, setAdmissionDate] = useState(today);
  const [dischargeDate, setDischargeDate] = useState(today);
  const [wardOrCabin, setWardOrCabin] = useState('Post-Op Cabin 04');
  const [finalDiagnosis, setFinalDiagnosis] = useState('');
  const [clinicalSummary, setClinicalSummary] = useState('');
  const [treatmentGiven, setTreatmentGiven] = useState('');
  const [conditionAtDischarge, setConditionAtDischarge] =
    useState<DischargeCondition>('Improved');
  const [dischargeMedicines, setDischargeMedicines] = useState('');
  const [followUpAdvice, setFollowUpAdvice] = useState(
    'Come for suture/dressing review after 7 days with all investigation reports.'
  );
  const [errorMsg, setErrorMsg] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');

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
    () => doctors.find((d) => d.id === doctorId) ?? doctors[0] ?? null,
    [doctors, doctorId]
  );

  const patientRx = useMemo(
    () => prescriptions.find((rx) => rx.patientId === patientId) ?? null,
    [prescriptions, patientId]
  );

  const draftCert: DischargeCertificateRecord = useMemo(
    () => ({
      id: `dis-${Date.now()}`,
      certificateNo: generateDischargeNo(nextDischargeSeq),
      date: dischargeDate,
      patientId: selectedPatient?.patientId ?? '',
      patientName: selectedPatient?.name ?? '',
      patientAge: selectedPatient?.age ?? '',
      patientAgeUnit: selectedPatient?.ageUnit ?? 'Years',
      patientSex: selectedPatient?.sex ?? '',
      patientAddress: selectedPatient?.address ?? '',
      patientMobile: selectedPatient?.mobile ?? '',
      doctorId: selectedDoctor?.id ?? '',
      doctorName: selectedDoctor?.name ?? '',
      doctorQualification: selectedDoctor?.qualification ?? '',
      admissionDate,
      dischargeDate,
      wardOrCabin: wardOrCabin.trim(),
      finalDiagnosis: finalDiagnosis.trim(),
      clinicalSummary: clinicalSummary.trim(),
      treatmentGiven: treatmentGiven.trim(),
      conditionAtDischarge,
      dischargeMedicines: dischargeMedicines.trim(),
      followUpAdvice: followUpAdvice.trim(),
      issuedBy: activeOperatorName,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }),
    [
      nextDischargeSeq,
      dischargeDate,
      selectedPatient,
      selectedDoctor,
      admissionDate,
      wardOrCabin,
      finalDiagnosis,
      clinicalSummary,
      treatmentGiven,
      conditionAtDischarge,
      dischargeMedicines,
      followUpAdvice,
      activeOperatorName,
    ]
  );

  const handleImportFromRx = () => {
    if (!patientRx) return;
    if (patientRx.diagnosis) setFinalDiagnosis(patientRx.diagnosis);
    if (patientRx.complaints) setClinicalSummary(`Complaints: ${patientRx.complaints}. Vitals: ${patientRx.vitals}`);
    if (patientRx.medicines.length > 0) {
      setDischargeMedicines(
        patientRx.medicines
          .map((m) => `${m.medicineName} ${m.strength} (${m.dosage} × ${m.duration})`)
          .join('\n')
      );
    }
    if (patientRx.doctorId) setDoctorId(patientRx.doctorId);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setFeedbackMsg('');
    if (!selectedPatient) {
      setErrorMsg('Select a registered Patient ID first.');
      return;
    }
    if (!finalDiagnosis.trim()) {
      setErrorMsg('Final Diagnosis is required for Discharge Certificate.');
      return;
    }
    onSaveDischarge(draftCert);
    setFeedbackMsg(`Saved Discharge Certificate ${draftCert.certificateNo} for ${selectedPatient.patientId}.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <FileText className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            Hospital Discharge Certificate
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Generate, save, print &amp; export A4 Discharge Certificates linked to Patient ID &amp; Consultant
          </p>
        </div>
        {patientRx && (
          <button
            type="button"
            onClick={handleImportFromRx}
            className="rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 px-3 py-1.5 text-xs font-semibold text-sky-800 dark:text-sky-300"
          >
            Auto-Fill from {patientRx.rxNo}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 space-y-4">
          <PatientSearchBanner
            patients={patients}
            selectedPatientId={patientId}
            onSelectPatient={(found) => setPatientId(found ? found.patientId : '')}
            label="Search Registered Patient (Manual Serial ID, Name, or Phone Number)"
          />
          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
          >
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6">
              <label htmlFor="dis-pt" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Patient ID *
              </label>
              <select
                id="dis-pt"
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                {patients.length === 0 ? (
                  <option value="">Register patient in Out-Door Reception first</option>
                ) : (
                  patients.map((p) => (
                    <option key={p.id} value={p.patientId}>
                      {p.patientId} — {p.name}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div className="sm:col-span-6">
              <label htmlFor="dis-doc" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Consultant Doctor *
              </label>
              <select
                id="dis-doc"
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-4">
              <label htmlFor="dis-admit" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Admission Date
              </label>
              <input
                id="dis-admit"
                type="date"
                value={admissionDate}
                onChange={(e) => setAdmissionDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="dis-date" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Discharge Date
              </label>
              <input
                id="dis-date"
                type="date"
                value={dischargeDate}
                onChange={(e) => setDischargeDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="dis-cond" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Condition at Discharge
              </label>
              <select
                id="dis-cond"
                value={conditionAtDischarge}
                onChange={(e) => setConditionAtDischarge(e.target.value as DischargeCondition)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="Improved">Improved</option>
                <option value="Recovered">Recovered</option>
                <option value="Stable">Stable</option>
                <option value="Referred">Referred</option>
                <option value="DORB">DORB</option>
              </select>
            </div>

            <div className="sm:col-span-5">
              <label htmlFor="dis-ward" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Ward / Cabin / Bed
              </label>
              <input
                id="dis-ward"
                type="text"
                value={wardOrCabin}
                onChange={(e) => setWardOrCabin(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-7">
              <label htmlFor="dis-diag" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Final Diagnosis *
              </label>
              <input
                id="dis-diag"
                type="text"
                placeholder="e.g. Right Distal Radius Fracture (Post ORIF)"
                value={finalDiagnosis}
                onChange={(e) => setFinalDiagnosis(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-12">
              <label htmlFor="dis-summary" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Clinical Summary &amp; Investigations
              </label>
              <textarea
                id="dis-summary"
                rows={2}
                value={clinicalSummary}
                onChange={(e) => setClinicalSummary(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-12">
              <label htmlFor="dis-treat" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Treatment / Operation Performed
              </label>
              <textarea
                id="dis-treat"
                rows={2}
                value={treatmentGiven}
                onChange={(e) => setTreatmentGiven(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-12">
              <label htmlFor="dis-meds" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Medicines on Discharge
              </label>
              <textarea
                id="dis-meds"
                rows={2}
                value={dischargeMedicines}
                onChange={(e) => setDischargeMedicines(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-12">
              <label htmlFor="dis-follow" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Follow-up &amp; Advice
              </label>
              <input
                id="dis-follow"
                type="text"
                value={followUpAdvice}
                onChange={(e) => setFollowUpAdvice(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {errorMsg && <p role="alert" className="text-xs font-medium text-red-600">{errorMsg}</p>}
          {feedbackMsg && (
            <p role="status" className="text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {feedbackMsg}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="submit"
              className="rounded-lg bg-slate-900 dark:bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-sky-500"
            >
              Save Discharge Certificate
            </button>
            <button
              type="button"
              onClick={() => void exportDischargeCertificatePdf(draftCert, settings)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium"
            >
              <FileDown className="w-3.5 h-3.5" />
              Export A4 PDF
            </button>
            <button
              type="button"
              onClick={() => onPrintDischarge(draftCert)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium"
            >
              <Printer className="w-3.5 h-3.5" />
              Print A4
            </button>
          </div>
        </form>
        </div>

        {/* Right: Live Discharge Certificate Preview & Saved Register */}
        <div className="xl:col-span-5 space-y-4">
          <article className="bg-white text-slate-900 rounded-xl border border-slate-200 shadow-sm overflow-hidden text-xs">
            <div className="h-1.5 w-full bg-slate-900 flex">
              <div className="w-1/4 bg-red-600" />
              <div className="w-1/4 bg-sky-600" />
              <div className="flex-1 bg-slate-900" />
            </div>
            <div className="p-5 space-y-3">
              <header className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-200">
                <PonguLogo heightClass="h-8" variant="paper" />
                <div className="text-right">
                  <div className="font-display font-bold text-sm">DISCHARGE CERTIFICATE</div>
                  <div className="font-mono text-[11px] text-slate-600">
                    {draftCert.certificateNo} · {formatDisplayDate(draftCert.dischargeDate)}
                  </div>
                </div>
              </header>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-1">
                <div className="flex justify-between font-semibold">
                  <span>{draftCert.patientName || 'Patient Name'}</span>
                  <span className="font-mono text-sky-700">{draftCert.patientId || '—'}</span>
                </div>
                <div className="text-[11px] text-slate-600 flex justify-between">
                  <span>Admit: {formatDisplayDate(admissionDate)} · Disch: {formatDisplayDate(dischargeDate)}</span>
                  <span>{wardOrCabin}</span>
                </div>
                <div className="text-[11px] text-slate-700">
                  Consultant: <span className="font-semibold">{draftCert.doctorName}</span> · Condition:{' '}
                  <span className="font-semibold text-emerald-700">{conditionAtDischarge}</span>
                </div>
              </div>

              <div className="space-y-2 text-[11px]">
                <div>
                  <span className="font-bold text-sky-800">Final Diagnosis: </span>
                  {finalDiagnosis || '—'}
                </div>
                {clinicalSummary && (
                  <div>
                    <span className="font-bold text-sky-800">Clinical Summary: </span>
                    {clinicalSummary}
                  </div>
                )}
                {treatmentGiven && (
                  <div>
                    <span className="font-bold text-sky-800">Treatment / OT: </span>
                    {treatmentGiven}
                  </div>
                )}
                {dischargeMedicines && (
                  <div>
                    <span className="font-bold text-sky-800">Discharge Medicines: </span>
                    <div className="whitespace-pre-line">{dischargeMedicines}</div>
                  </div>
                )}
              </div>

              <footer className="pt-3 border-t border-slate-200 flex justify-between text-[10px] text-slate-500">
                <span>Issued By: {activeOperatorName}</span>
                <span>Authorized Medical Officer</span>
              </footer>
            </div>
          </article>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Saved Certificates ({discharges.length})
            </h3>
            <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {discharges.length === 0 ? (
                <p className="py-3 text-slate-500 text-center">No discharge certificates saved yet.</p>
              ) : (
                discharges.map((c) => (
                  <div key={c.id} className="py-2 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold">
                        <span className="font-mono text-sky-700 dark:text-sky-400">{c.certificateNo}</span> ·{' '}
                        {c.patientName} ({c.patientId})
                      </div>
                      <div className="text-[11px] text-slate-500">{c.finalDiagnosis}</div>
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void exportDischargeCertificatePdf(c, settings)}
                        className="rounded border border-slate-200 dark:border-slate-700 px-2 py-0.5"
                      >
                        PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => onPrintDischarge(c)}
                        className="rounded border border-slate-200 dark:border-slate-700 px-2 py-0.5"
                      >
                        Print
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

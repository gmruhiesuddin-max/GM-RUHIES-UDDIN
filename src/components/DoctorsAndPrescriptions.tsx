import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  FileDown,
  FilePlus2,
  Plus,
  Printer,
  Stethoscope,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type {
  ClinicSettings,
  DepartmentKey,
  DoctorProfile,
  MemoDepartmentType,
  PrescriptionMedicine,
  PrescriptionRecord,
  VaultState,
} from '../types/memo';
import { generatePrescriptionNo } from '../utils/hospitalLogic';
import { exportPrescriptionPdf } from '../utils/hospitalPdf';
import { formatDisplayDate } from '../utils/memoMath';
import { PonguLogo } from './PonguLogo';
import { PatientSearchBanner } from './PatientSearchBanner';

interface DoctorsAndPrescriptionsProps {
  vault: VaultState;
  settings: ClinicSettings;
  activeOperatorName: string;
  isDefaultAdmin: boolean;
  preselectedPatientId?: string;
  preselectedDoctorId?: string;
  preselectedAppointmentId?: string;
  canSendToDiagnostic: boolean;
  canSendToPharmacy: boolean;
  onSaveDoctor: (doctor: DoctorProfile, isNew: boolean) => void;
  onSavePrescription: (rx: PrescriptionRecord, isNew: boolean) => void;
  onSendTestsToDiagnosticMemo: (
    patientId: string,
    doctorId: string,
    testNames: string[]
  ) => void;
  onOpenPatientInDepartment: (
    patientId: string,
    dept: DepartmentKey,
    options?: { doctorId?: string; memoType?: MemoDepartmentType }
  ) => void;
  onPrintRx: (rx: PrescriptionRecord) => void;
}

export const DoctorsAndPrescriptions: React.FC<DoctorsAndPrescriptionsProps> = ({
  vault,
  settings,
  activeOperatorName,
  isDefaultAdmin,
  preselectedPatientId,
  preselectedDoctorId,
  preselectedAppointmentId,
  canSendToDiagnostic,
  canSendToPharmacy,
  onSaveDoctor,
  onSavePrescription,
  onSendTestsToDiagnosticMemo,
  onOpenPatientInDepartment,
  onPrintRx,
}) => {
  const doctors = vault.doctors ?? [];
  const patients = vault.patients ?? [];
  const appointments = vault.appointments ?? [];
  const prescriptions = vault.prescriptions ?? [];
  const nextRxSeq = vault.nextRxSeq ?? prescriptions.length + 1;

  const [subView, setSubView] = useState<'rx' | 'profiles'>('rx');

  // Rx Form State
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(
    () => preselectedDoctorId || doctors[0]?.id || ''
  );
  const [selectedPatientId, setSelectedPatientId] = useState<string>(
    () => preselectedPatientId || patients[0]?.patientId || ''
  );
  const [rxDate, setRxDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [vitals, setVitals] = useState('BP: 120/80 mmHg · Pulse: 76/min');
  const [complaints, setComplaints] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [medicines, setMedicines] = useState<PrescriptionMedicine[]>([
    {
      id: `med-${Date.now()}`,
      medicineName: '',
      strength: '',
      dosage: '1+0+1',
      duration: '7 Days',
      instruction: 'After Meal',
    },
  ]);
  const [testInput, setTestInput] = useState('');
  const [advisedTests, setAdvisedTests] = useState<string[]>([]);
  const [advice, setAdvice] = useState('Take rest and avoid heavy lifting.');
  const [followUpDate, setFollowUpDate] = useState('');
  const [rxFeedback, setRxFeedback] = useState('');
  const [rxError, setRxError] = useState('');

  // Doctor Profile Editor State (Default ID only)
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [docName, setDocName] = useState('');
  const [docQual, setDocQual] = useState('MBBS, MS (Ortho)');
  const [docSpec, setDocSpec] = useState('Orthopaedic & Trauma Surgery');
  const [docRoom, setDocRoom] = useState('');
  const [docNewFee, setDocNewFee] = useState('700');
  const [docOldFee, setDocOldFee] = useState('400');
  const [docSchedule, setDocSchedule] = useState('Sat–Thu 4:00 PM – 9:00 PM');
  const [docPhone, setDocPhone] = useState('');
  const [docBio, setDocBio] = useState('');
  const [docActive, setDocActive] = useState(true);
  const [docFeedback, setDocFeedback] = useState('');

  useEffect(() => {
    if (preselectedPatientId) setSelectedPatientId(preselectedPatientId);
  }, [preselectedPatientId]);

  useEffect(() => {
    if (preselectedDoctorId) setSelectedDoctorId(preselectedDoctorId);
  }, [preselectedDoctorId]);

  const activeDoctor = useMemo(
    () => doctors.find((d) => d.id === selectedDoctorId) ?? doctors[0] ?? null,
    [doctors, selectedDoctorId]
  );

  const activePatient = useMemo(
    () => patients.find((p) => p.patientId === selectedPatientId) ?? null,
    [patients, selectedPatientId]
  );

  const doctorQueue = useMemo(() => {
    if (!activeDoctor) return [];
    return appointments.filter((a) => a.doctorId === activeDoctor.id);
  }, [appointments, activeDoctor]);

  const draftRxRecord: PrescriptionRecord = useMemo(
    () => ({
      id: `rx-${Date.now()}`,
      rxNo: generatePrescriptionNo(nextRxSeq),
      date: rxDate,
      patientId: activePatient?.patientId ?? '',
      patientName: activePatient?.name ?? '',
      patientAge: activePatient?.age ?? '',
      patientAgeUnit: activePatient?.ageUnit ?? 'Years',
      patientSex: activePatient?.sex ?? '',
      patientMobile: activePatient?.mobile ?? '',
      doctorId: activeDoctor?.id ?? '',
      doctorName: activeDoctor?.name ?? '',
      doctorQualification: activeDoctor?.qualification ?? '',
      appointmentId: preselectedAppointmentId,
      vitals,
      complaints,
      diagnosis,
      medicines: medicines.filter((m) => m.medicineName.trim().length > 0),
      advisedTests,
      advice,
      followUpDate,
      createdBy: activeOperatorName,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }),
    [
      nextRxSeq,
      rxDate,
      activePatient,
      activeDoctor,
      preselectedAppointmentId,
      vitals,
      complaints,
      diagnosis,
      medicines,
      advisedTests,
      advice,
      followUpDate,
      activeOperatorName,
    ]
  );

  const addMedicineRow = () => {
    setMedicines((prev) => [
      ...prev,
      {
        id: `med-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        medicineName: '',
        strength: '',
        dosage: '1+0+1',
        duration: '7 Days',
        instruction: 'After Meal',
      },
    ]);
  };

  const updateMedicineRow = (id: string, patch: Partial<PrescriptionMedicine>) => {
    setMedicines((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  const removeMedicineRow = (id: string) => {
    setMedicines((prev) => (prev.length > 1 ? prev.filter((m) => m.id !== id) : prev));
  };

  const addAdvisedTest = () => {
    const clean = testInput.trim();
    if (!clean) return;
    if (!advisedTests.includes(clean)) {
      setAdvisedTests((prev) => [...prev, clean]);
    }
    setTestInput('');
  };

  const handleSaveRxSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setRxError('');
    setRxFeedback('');
    if (!activePatient) {
      setRxError('Select a registered Patient ID from Out-Door Reception first.');
      return;
    }
    if (!activeDoctor) {
      setRxError('Select an attending Doctor.');
      return;
    }
    onSavePrescription(draftRxRecord, true);
    setRxFeedback(`Saved Prescription ${draftRxRecord.rxNo} for ${activePatient.patientId}.`);
  };

  const startEditDoctor = (doc: DoctorProfile) => {
    setEditingDocId(doc.id);
    setDocName(doc.name);
    setDocQual(doc.qualification);
    setDocSpec(doc.specialty);
    setDocRoom(doc.room);
    setDocNewFee(String(doc.newVisitFee ?? doc.visitFee ?? 700));
    setDocOldFee(String(doc.oldVisitFee ?? Math.max(200, Math.round((doc.newVisitFee ?? doc.visitFee ?? 700) * 0.6))));
    setDocSchedule(doc.schedule);
    setDocPhone(doc.phone);
    setDocBio(doc.bio);
    setDocActive(doc.active);
    setDocFeedback('');
  };

  const resetDoctorForm = () => {
    setEditingDocId(null);
    setDocName('');
    setDocQual('MBBS, MS (Ortho)');
    setDocSpec('Orthopaedic & Trauma Surgery');
    setDocRoom('');
    setDocNewFee('700');
    setDocOldFee('400');
    setDocSchedule('Sat–Thu 4:00 PM – 9:00 PM');
    setDocPhone('');
    setDocBio('');
    setDocActive(true);
  };

  const handleSaveDoctorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isDefaultAdmin || !docName.trim()) return;
    const now = new Date().toISOString();
    const existing = editingDocId ? doctors.find((d) => d.id === editingDocId) : null;
    const nFee = Math.max(0, Number(docNewFee || 700));
    const oFee = Math.max(0, Number(docOldFee || 400));
    const saved: DoctorProfile = {
      id: existing?.id ?? `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: docName.trim(),
      qualification: docQual.trim(),
      specialty: docSpec.trim(),
      room: docRoom.trim(),
      visitFee: nFee,
      newVisitFee: nFee,
      oldVisitFee: oFee,
      schedule: docSchedule.trim(),
      phone: docPhone.trim(),
      bio: docBio.trim(),
      active: docActive,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    onSaveDoctor(saved, !existing);
    setDocFeedback(existing ? `Updated profile for ${saved.name}.` : `Added ${saved.name}.`);
    resetDoctorForm();
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Stethoscope className="w-5 h-5 text-sky-600 dark:text-sky-400" />
            Doctors, Profiles &amp; Prescription (Rx)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Doctor-wise patient consultation queue, digital Rx pad &amp; 1-click test referral to Diagnostic Memo
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
          <button
            type="button"
            onClick={() => setSubView('rx')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              subView === 'rx'
                ? 'bg-slate-900 text-white dark:bg-sky-600'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Doctor Prescription (Rx)
          </button>
          <button
            type="button"
            onClick={() => setSubView('profiles')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              subView === 'profiles'
                ? 'bg-slate-900 text-white dark:bg-sky-600'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Doctor Profiles ({doctors.length})
          </button>
        </div>
      </div>

      {subView === 'profiles' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {isDefaultAdmin && (
            <form
              onSubmit={handleSaveDoctorSubmit}
              className="xl:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {editingDocId ? 'Edit Doctor Profile' : 'Add New Consultant Doctor'}
                </h3>
                {editingDocId && (
                  <button
                    type="button"
                    onClick={resetDoctorForm}
                    className="text-xs text-slate-500 underline"
                  >
                    Cancel
                  </button>
                )}
              </div>

              <div>
                <label htmlFor="doc-name" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Doctor Name *
                </label>
                <input
                  id="doc-name"
                  type="text"
                  required
                  value={docName}
                  onChange={(e) => setDocName(e.target.value)}
                  placeholder="Prof. Dr. ..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="doc-qual" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Qualification
                  </label>
                  <input
                    id="doc-qual"
                    type="text"
                    value={docQual}
                    onChange={(e) => setDocQual(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="doc-spec" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Specialty
                  </label>
                  <input
                    id="doc-spec"
                    type="text"
                    value={docSpec}
                    onChange={(e) => setDocSpec(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="doc-room" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Room No
                  </label>
                  <input
                    id="doc-room"
                    type="text"
                    value={docRoom}
                    onChange={(e) => setDocRoom(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="doc-phone" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Phone
                  </label>
                  <input
                    id="doc-phone"
                    type="text"
                    value={docPhone}
                    onChange={(e) => setDocPhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="doc-new-fee" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    New Visit Fee (Tk)
                  </label>
                  <input
                    id="doc-new-fee"
                    type="number"
                    min={0}
                    value={docNewFee}
                    onChange={(e) => setDocNewFee(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="doc-old-fee" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Old Visit Fee (Tk)
                  </label>
                  <input
                    id="doc-old-fee"
                    type="number"
                    min={0}
                    value={docOldFee}
                    onChange={(e) => setDocOldFee(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="doc-sched" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Consultation Schedule
                </label>
                <input
                  id="doc-sched"
                  type="text"
                  value={docSchedule}
                  onChange={(e) => setDocSchedule(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="doc-bio" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Personal Profile / Bio
                </label>
                <textarea
                  id="doc-bio"
                  rows={2}
                  value={docBio}
                  onChange={(e) => setDocBio(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={docActive}
                  onChange={(e) => setDocActive(e.target.checked)}
                />
                Doctor Active in Appointment List
              </label>

              {docFeedback && (
                <p role="status" className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  {docFeedback}
                </p>
              )}

              <button
                type="submit"
                className="w-full rounded-lg bg-slate-900 dark:bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-sky-500"
              >
                {editingDocId ? 'Update Doctor Profile' : 'Add Doctor Profile'}
              </button>
            </form>
          )}

          <div
            className={`${
              isDefaultAdmin ? 'xl:col-span-8' : 'xl:col-span-12'
            } grid grid-cols-1 md:grid-cols-2 gap-4`}
          >
            {doctors.map((doc) => {
              const docAppts = appointments.filter((a) => a.doctorId === doc.id);
              const confirmedCount = docAppts.filter(
                (a) => a.status === 'Confirmed' || a.status === 'Completed'
              ).length;
              return (
                <article
                  key={doc.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                        {doc.name}
                      </h3>
                      <p className="text-xs font-medium text-sky-700 dark:text-sky-400">
                        {doc.qualification} · {doc.specialty}
                      </p>
                    </div>
                    {isDefaultAdmin && (
                      <button
                        type="button"
                        onClick={() => startEditDoctor(doc)}
                        aria-label={`Edit doctor ${doc.name}`}
                        className="p-1.5 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{doc.bio}</p>
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <span>
                      Room {doc.room || '—'} · New: {doc.newVisitFee ?? doc.visitFee} Tk · Old: {doc.oldVisitFee ?? 400} Tk · {doc.schedule}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDoctorId(doc.id);
                        setSubView('rx');
                      }}
                      className="font-semibold text-sky-700 dark:text-sky-400 hover:underline"
                    >
                      Visits ({confirmedCount}) →
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left: Rx Builder + Doctor's Queue */}
          <div className="xl:col-span-7 space-y-5 no-print">
            <PatientSearchBanner
              patients={patients}
              selectedPatientId={selectedPatientId}
              onSelectPatient={(found) => setSelectedPatientId(found ? found.patientId : '')}
              label="Search Registered Patient (Manual Serial ID, Name, or Phone Number)"
            />

            {/* Doctor Selector & Patient Queue under Doctor */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-6">
                  <label htmlFor="rx-doctor" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Consultant Doctor
                  </label>
                  <select
                    id="rx-doctor"
                    value={selectedDoctorId}
                    onChange={(e) => setSelectedDoctorId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    {doctors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} (Room {d.room})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-6">
                  <label htmlFor="rx-patient" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Patient ID *
                  </label>
                  <select
                    id="rx-patient"
                    value={selectedPatientId}
                    onChange={(e) => setSelectedPatientId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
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
              </div>

              {doctorQueue.length > 0 && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                    Doctor Queue ({doctorQueue.length}) — Click to Load Patient
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {doctorQueue.map((appt) => (
                      <button
                        key={appt.id}
                        type="button"
                        onClick={() => {
                          setSelectedPatientId(appt.patientId);
                          if (appt.chiefComplaint && !complaints) {
                            setComplaints(appt.chiefComplaint);
                          }
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                          appt.patientId === selectedPatientId
                            ? 'border-sky-600 bg-sky-50 text-sky-900 dark:bg-sky-950/60 dark:text-sky-200'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <UserCheck className="w-3 h-3 text-emerald-600" />
                        <span className="font-mono font-semibold">#{appt.serialNo}</span>
                        <span>{appt.patientName}</span>
                        <span className="font-mono text-[10px] text-slate-500">
                          ({appt.patientId})
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Prescription Entry Form */}
            <form
              onSubmit={handleSaveRxSubmit}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-4">
                  <label htmlFor="rx-date" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Rx Date
                  </label>
                  <input
                    id="rx-date"
                    type="date"
                    value={rxDate}
                    onChange={(e) => setRxDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div className="sm:col-span-8">
                  <label htmlFor="rx-vitals" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Vitals (BP / Pulse / Temp / SpO2)
                  </label>
                  <input
                    id="rx-vitals"
                    type="text"
                    value={vitals}
                    onChange={(e) => setVitals(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-6">
                  <label htmlFor="rx-complaints" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Chief Complaints (C/C)
                  </label>
                  <input
                    id="rx-complaints"
                    type="text"
                    placeholder="e.g. Right knee pain after fall"
                    value={complaints}
                    onChange={(e) => setComplaints(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-6">
                  <label htmlFor="rx-diagnosis" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Clinical Diagnosis
                  </label>
                  <input
                    id="rx-diagnosis"
                    type="text"
                    placeholder="e.g. Soft Tissue Injury / Osteoarthritis"
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Rx Medicines Table */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-sky-800 dark:text-sky-400">
                    Rx — Prescribed Medicines
                  </h3>
                  <button
                    type="button"
                    onClick={addMedicineRow}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Medicine
                  </button>
                </div>

                <div className="space-y-2">
                  <datalist id="rx-medicine-suggestions">
                    {(vault.pharmacyItems ?? []).map((p) => (
                      <option key={p.id} value={p.name} />
                    ))}
                  </datalist>
                  {medicines.map((med, idx) => (
                    <div
                      key={med.id}
                      className="grid grid-cols-12 gap-2 items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-2"
                    >
                      <input
                        type="text"
                        list="rx-medicine-suggestions"
                        aria-label={`Medicine name ${idx + 1}`}
                        placeholder="Medicine (e.g. Napa Extend 665mg)"
                        value={med.medicineName}
                        onChange={(e) => updateMedicineRow(med.id, { medicineName: e.target.value })}
                        className="col-span-12 sm:col-span-4 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        aria-label={`Strength ${idx + 1}`}
                        placeholder="665mg"
                        value={med.strength}
                        onChange={(e) => updateMedicineRow(med.id, { strength: e.target.value })}
                        className="col-span-4 sm:col-span-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        aria-label={`Dosage ${idx + 1}`}
                        placeholder="1+0+1"
                        value={med.dosage}
                        onChange={(e) => updateMedicineRow(med.id, { dosage: e.target.value })}
                        className="col-span-4 sm:col-span-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs font-mono"
                      />
                      <input
                        type="text"
                        aria-label={`Duration ${idx + 1}`}
                        placeholder="7 Days"
                        value={med.duration}
                        onChange={(e) => updateMedicineRow(med.id, { duration: e.target.value })}
                        className="col-span-4 sm:col-span-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        aria-label={`Instruction ${idx + 1}`}
                        placeholder="After Meal"
                        value={med.instruction}
                        onChange={(e) => updateMedicineRow(med.id, { instruction: e.target.value })}
                        className="col-span-10 sm:col-span-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => removeMedicineRow(med.id)}
                        aria-label={`Remove medicine ${idx + 1}`}
                        className="col-span-2 sm:col-span-1 p-1 text-slate-400 hover:text-red-600 justify-self-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Advised Investigations / Diagnostic Tests */}
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <label htmlFor="rx-test-input" className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Advised Diagnostic Tests / Investigations
                </label>
                <div className="flex gap-2">
                  <input
                    id="rx-test-input"
                    type="text"
                    list="rx-service-suggestions"
                    placeholder="Type test name (e.g. CBC, X-Ray Right Knee AP/LAT) & click Add"
                    value={testInput}
                    onChange={(e) => setTestInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addAdvisedTest();
                      }
                    }}
                    className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
                  />
                  <datalist id="rx-service-suggestions">
                    {vault.services.slice(0, 120).map((s) => (
                      <option key={s.uid} value={s.name} />
                    ))}
                  </datalist>
                  <button
                    type="button"
                    onClick={addAdvisedTest}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Add Test
                  </button>
                </div>

                {advisedTests.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {advisedTests.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1 rounded border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 px-2 py-0.5 text-xs text-sky-900 dark:text-sky-200"
                      >
                        {t}
                        <button
                          type="button"
                          onClick={() =>
                            setAdvisedTests((prev) => prev.filter((item) => item !== t))
                          }
                          aria-label={`Remove test ${t}`}
                          className="text-sky-600 hover:text-red-600 font-bold"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-8">
                  <label htmlFor="rx-advice" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Doctor Advice
                  </label>
                  <input
                    id="rx-advice"
                    type="text"
                    value={advice}
                    onChange={(e) => setAdvice(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label htmlFor="rx-followup" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Next Follow-Up
                  </label>
                  <input
                    id="rx-followup"
                    type="date"
                    value={followUpDate}
                    onChange={(e) => setFollowUpDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              {rxError && (
                <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                  {rxError}
                </p>
              )}
              {rxFeedback && (
                <p role="status" className="text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {rxFeedback}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-sky-500"
                >
                  Save Prescription (Rx)
                </button>
                <button
                  type="button"
                  onClick={() => void exportPrescriptionPdf(draftRxRecord, settings)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Export A4 PDF
                </button>
                <button
                  type="button"
                  onClick={() => onPrintRx(draftRxRecord)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print A4
                </button>
                {canSendToDiagnostic && activePatient && advisedTests.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onSendTestsToDiagnosticMemo(
                        activePatient.patientId,
                        activeDoctor?.id ?? '',
                        advisedTests
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    <FilePlus2 className="w-3.5 h-3.5" />
                    Send Tests to Diagnostic Memo
                  </button>
                )}
                {canSendToPharmacy && activePatient && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenPatientInDepartment(activePatient.patientId, 'pharmacy', {
                        doctorId: activeDoctor?.id,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white"
                  >
                    Send to Pharmacy
                  </button>
                )}
              </div>
            </form>

            {/* Saved Prescriptions History */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Saved Prescriptions ({prescriptions.length})
              </h3>
              <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg text-xs">
                {prescriptions.length === 0 ? (
                  <p className="p-4 text-center text-slate-500">No prescriptions saved yet.</p>
                ) : (
                  prescriptions.map((rx) => (
                    <div key={rx.id} className="p-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          <span className="font-mono text-sky-700 dark:text-sky-400">{rx.rxNo}</span> ·{' '}
                          {rx.patientName} ({rx.patientId})
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {formatDisplayDate(rx.date)} · {rx.doctorName} · {rx.diagnosis || 'No diagnosis noted'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void exportPrescriptionPdf(rx, settings)}
                          className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => onPrintRx(rx)}
                          className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800"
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

          {/* Right: Live A4 Prescription Preview */}
          <aside className="xl:col-span-5 xl:sticky xl:top-20">
            <article className="bg-white text-slate-900 rounded-xl border border-slate-200 shadow-sm overflow-hidden text-xs">
              <div className="h-1.5 w-full bg-slate-900 flex">
                <div className="w-1/4 bg-red-600" />
                <div className="w-1/4 bg-sky-600" />
                <div className="flex-1 bg-slate-900" />
              </div>
              <div className="p-5 space-y-4">
                <header className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
                  <div>
                    <PonguLogo heightClass="h-8" variant="paper" />
                    <p className="text-[11px] text-slate-600 mt-1">{settings.address} · {settings.phone}</p>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-bold text-slate-900">{activeDoctor?.name || 'Consultant Doctor'}</div>
                    <div className="text-[11px] text-sky-700 font-medium">{activeDoctor?.qualification}</div>
                    <div className="text-[11px] text-slate-500">
                      {draftRxRecord.rxNo} · {formatDisplayDate(draftRxRecord.date)}
                    </div>
                  </div>
                </header>

                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] uppercase text-slate-500">Patient:</span>{' '}
                    <span className="font-bold">{draftRxRecord.patientName || '—'}</span>{' '}
                    <span className="font-mono text-sky-700">({draftRxRecord.patientId || '—'})</span>
                  </div>
                  <div className="text-right font-mono">
                    {draftRxRecord.patientAge ? `${draftRxRecord.patientAge} ${draftRxRecord.patientAgeUnit}` : '—'}{' '}
                    {draftRxRecord.patientSex ? `· ${draftRxRecord.patientSex}` : ''}
                  </div>
                  <div className="col-span-2 text-[11px] text-slate-600">
                    <span className="font-semibold">Vitals:</span> {vitals || '—'}
                  </div>
                </div>

                {(complaints || diagnosis) && (
                  <div className="space-y-1 text-[11px]">
                    {complaints && (
                      <p>
                        <span className="font-bold">C/C:</span> {complaints}
                      </p>
                    )}
                    {diagnosis && (
                      <p>
                        <span className="font-bold">Diagnosis:</span> {diagnosis}
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <p className="font-display text-sm font-bold text-sky-700">Rx</p>
                  {draftRxRecord.medicines.length === 0 ? (
                    <p className="text-slate-400 italic">No medicines added yet.</p>
                  ) : (
                    <ol className="space-y-1.5 list-decimal list-inside">
                      {draftRxRecord.medicines.map((m) => (
                        <li key={m.id} className="border-b border-slate-100 pb-1">
                          <span className="font-semibold">
                            {m.medicineName} {m.strength}
                          </span>
                          <div className="pl-4 text-[11px] font-mono text-slate-600">
                            {m.dosage} · {m.duration} · {m.instruction}
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>

                {advisedTests.length > 0 && (
                  <div className="pt-2 border-t border-slate-200">
                    <p className="text-[11px] font-bold uppercase text-slate-700">
                      Advised Diagnostic Tests
                    </p>
                    <p className="text-[11px] text-slate-700 mt-0.5">{advisedTests.join(', ')}</p>
                  </div>
                )}

                <footer className="pt-3 border-t border-slate-200 flex justify-between text-[10px] text-slate-500">
                  <span>Prepared By: {activeOperatorName}</span>
                  <span>{followUpDate ? `Follow-up: ${formatDisplayDate(followUpDate)}` : 'Consultant Signature'}</span>
                </footer>
              </div>
            </article>
          </aside>
        </div>
      )}
    </div>
  );
};

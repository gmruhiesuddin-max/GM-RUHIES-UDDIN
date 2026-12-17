import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Edit3,
  FilePlus2,
  HeartPulse,
  Pill,
  Plus,
  Printer,
  RotateCcw,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  AgeUnit,
  ClinicSettings,
  ClinicalChecklist,
  DepartmentKey,
  DoctorAppointment,
  DoctorProfile,
  MemoDepartmentType,
  PatientAddressDetails,
  PatientProfile,
  SexOption,
  VaultState,
} from '../types/memo';
import {
  buildBlankPatient,
  calculateAgeFromDOB,
  calculateBMI,
  determinePatientVisitType,
  evaluateVisitTypeFromPrescriptionDate,
  findActiveAppointmentForSerial,
  findConfirmedAppointmentForSerial,
  findDuplicateDoctorSerialInRegistration,
  formatPatientAgeDisplay,
  getNextDoctorSerial,
  getNextRegistrationDoctorSerial,
  getPatientTimeline,
} from '../utils/hospitalLogic';
import {
  BANGLADESH_OCCUPATIONS,
  BD_COMMON_VILLAGES,
  BD_DISTRICTS,
  BD_DIVISIONS,
  BD_UNIONS_BY_UPAZILA,
  BD_WARDS,
  BLOOD_GROUPS,
  formatBangladeshAddress,
  searchBangladeshLocations,
} from '../data/bangladeshData';
import { formatDisplayDate, formatNumber, formatTk } from '../utils/memoMath';

const BarcodeSvg: React.FC<{ value: string }> = ({ value }) => {
  const bars = useMemo(() => {
    const raw = (value || 'PONGU').replace(/[^a-zA-Z0-9]/g, '');
    const pattern: Array<{ width: number; space: number }> = [];
    for (let i = 0; i < raw.length; i++) {
      const code = raw.charCodeAt(i);
      pattern.push({ width: (code % 3) + 1.2, space: ((code >> 1) % 2) + 1.2 });
      pattern.push({ width: ((code >> 2) % 3) + 1, space: ((code >> 3) % 2) + 1 });
    }
    return pattern;
  }, [value]);

  let currentX = 10;
  return (
    <div className="flex flex-col items-center my-1.5">
      <svg className="w-56 h-10" viewBox="0 0 240 40" fill="currentColor">
        {bars.map((bar, idx) => {
          const x = currentX;
          currentX += bar.width + bar.space;
          return <rect key={idx} x={x} y={2} width={bar.width} height={30} fill="#0f172a" />;
        })}
      </svg>
      <div className="font-mono text-[10px] tracking-widest text-slate-700 font-semibold -mt-1">
        *{value}*
      </div>
    </div>
  );
};

const ChecklistItemToggle: React.FC<{
  label: string;
  value: string;
  yesLabel?: string;
  noLabel?: string;
  onChange: (val: any) => void;
}> = ({ label, value, yesLabel = 'আছে', noLabel = 'নাই', onChange }) => (
  <div className="flex items-center justify-between gap-1.5 p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60">
    <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">{label}</span>
    <div className="flex rounded-md border border-slate-300 dark:border-slate-700 overflow-hidden shrink-0">
      <button
        type="button"
        onClick={() => onChange(yesLabel)}
        className={`px-2 py-0.5 text-[11px] font-semibold transition-colors ${
          value === yesLabel
            ? 'bg-red-600 text-white'
            : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
        }`}
      >
        {yesLabel}
      </button>
      <button
        type="button"
        onClick={() => onChange(noLabel)}
        className={`px-2 py-0.5 text-[11px] font-semibold transition-colors ${
          value === noLabel
            ? 'bg-emerald-600 text-white'
            : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
        }`}
      >
        {noLabel}
      </button>
    </div>
  </div>
);

const formatSlipPrintTime = (d = new Date()) => {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = String(d.getDate()).padStart(2, '0');
  const month = months[d.getMonth()] ?? 'Dec';
  const year = d.getFullYear();
  let hours = d.getHours();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  const hStr = String(hours).padStart(2, '0');
  const mStr = String(d.getMinutes()).padStart(2, '0');
  const sStr = String(d.getSeconds()).padStart(2, '0');
  return `${day}-${month}-${year} ${hStr}-${mStr}-${sStr} ${ampm}`;
};

const formatSlipDate = (isoDate: string) => {
  if (!isoDate) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (match) {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const month = months[parseInt(match[2], 10) - 1] || match[2];
    return `${match[3]}-${month}-${match[1]}`;
  }
  return isoDate;
};

const formatRegDateTime = (iso?: string) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = String(d.getDate()).padStart(2, '0');
  const month = months[d.getMonth()] ?? 'Dec';
  const year = d.getFullYear();
  let hours = d.getHours();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  const hStr = String(hours).padStart(2, '0');
  const mStr = String(d.getMinutes()).padStart(2, '0');
  const sStr = String(d.getSeconds()).padStart(2, '0');
  return `${day}-${month}-${year} ${hStr}:${mStr}:${sStr} ${ampm}`;
};

interface OutDoorReceptionProps {
  vault: VaultState;
  settings: ClinicSettings;
  activeOperatorName: string;
  isDefaultAdmin: boolean;
  canAccessDept: (dept: DepartmentKey) => boolean;
  viewMode?: 'all' | 'registration' | 'appointments';
  selectedPatientIdOverride?: string;
  onSelectPatientId?: (patientId: string) => void;
  onSwitchToAppointments?: (patientId?: string) => void;
  onSwitchToRegistration?: () => void;
  onSavePatient: (patient: PatientProfile, isNew: boolean) => void;
  onCreateAppointment: (
    appt: Omit<DoctorAppointment, 'id' | 'appointmentNo' | 'serialNo' | 'createdAt' | 'updatedAt'> & {
      serialNo?: number;
    }
  ) => void;
  onConfirmVisit: (appointmentId: string) => void;
  onOpenPatientInDepartment: (
    patientId: string,
    dept: DepartmentKey,
    options?: { doctorId?: string; appointmentId?: string; memoType?: MemoDepartmentType }
  ) => void;
}

export const OutDoorReception: React.FC<OutDoorReceptionProps> = ({
  vault,
  settings,
  activeOperatorName,
  isDefaultAdmin,
  canAccessDept,
  viewMode = 'all',
  selectedPatientIdOverride,
  onSelectPatientId,
  onSwitchToAppointments,
  onSwitchToRegistration,
  onSavePatient,
  onCreateAppointment,
  onConfirmVisit,
  onOpenPatientInDepartment,
}) => {
  const patients = vault.patients ?? [];
  const doctors = (vault.doctors ?? []).filter((d) => d.active);
  const appointments = vault.appointments ?? [];
  const nextPatientSeq = vault.nextPatientSeq ?? patients.length + 1;

  // Cashier & fee receiver authorization check
  const canReceiveFeeAndConfirm = canAccessDept('reception') || isDefaultAdmin;

  const [editingPatientId, setEditingPatientId] = useState<string | null>(null);
  const [patientForm, setPatientForm] = useState<PatientProfile>(() =>
    buildBlankPatient(settings, nextPatientSeq, activeOperatorName)
  );
  const [patientError, setPatientError] = useState('');
  const [patientFeedback, setPatientFeedback] = useState('');
  const [lastSavedPatient, setLastSavedPatient] = useState<PatientProfile | null>(null);
  const [printingPatient, setPrintingPatient] = useState<PatientProfile | null>(null);
  const [regCategory, setRegCategory] = useState<'both' | 'register' | 'list'>('both');
  const [addressSearch, setAddressSearch] = useState('');

  const [internalSelectedPatientId, setInternalSelectedPatientId] = useState<string>(
    () => selectedPatientIdOverride || patients[0]?.patientId || ''
  );
  const selectedPatientId =
    selectedPatientIdOverride !== undefined
      ? selectedPatientIdOverride || patients[0]?.patientId || ''
      : internalSelectedPatientId;
  const setSelectedPatientId = (id: string) => {
    setInternalSelectedPatientId(id);
    onSelectPatientId?.(id);
  };
  const [patientSearch, setPatientSearch] = useState('');
  const [reRegPatientId, setReRegPatientId] = useState<string | null>(null);
  const [prevPatientSearchQuery, setPrevPatientSearchQuery] = useState('');
  const [isPrevPatientSearchOpen, setIsPrevPatientSearchOpen] = useState(false);
  const [patientListDateFilter, setPatientListDateFilter] = useState<string>('');
  const [patientListDoctorFilter, setPatientListDoctorFilter] = useState<string>('');

  // Appointment Form State
  const today = new Date().toISOString().slice(0, 10);
  const [apptDate, setApptDate] = useState(today);
  const [apptDoctorId, setApptDoctorId] = useState<string>(() => doctors[0]?.id ?? '');
  const [apptPatientType, setApptPatientType] = useState<'New' | 'Old'>('New');
  const [apptVisitFee, setApptVisitFee] = useState<string>(() =>
    String(doctors[0]?.newVisitFee ?? doctors[0]?.visitFee ?? 700)
  );
  const [apptPaidFee, setApptPaidFee] = useState<string>(() =>
    String(doctors[0]?.newVisitFee ?? doctors[0]?.visitFee ?? 700)
  );
  const [apptComplaint, setApptComplaint] = useState('');
  const [apptOccupation, setApptOccupation] = useState('');
  const [apptWeight, setApptWeight] = useState('');
  const [apptHeight, setApptHeight] = useState('');
  const [apptBmi, setApptBmi] = useState('');
  const [apptBp, setApptBp] = useState('');
  const [apptInvestigationResult, setApptInvestigationResult] = useState('');
  const [apptAdvice, setApptAdvice] = useState('');
  const [apptOtherProblems, setApptOtherProblems] = useState('');
  const [apptChecklist, setApptChecklist] = useState<ClinicalChecklist>({
    pressure: 'নাই',
    diabetes: 'নাই',
    heart: 'নাই',
    asthma: 'নাই',
    acidity: 'নাই',
    pastSurgery: 'নাই',
    smoking: 'না',
  });
  const [apptConfirmNow, setApptConfirmNow] = useState(true);
  const [apptManualSerial, setApptManualSerial] = useState<string>('');
  const [apptPatientSearch, setApptPatientSearch] = useState('');
  const [queueSearch, setQueueSearch] = useState('');
  const [apptError, setApptError] = useState('');
  const [apptFeedback, setApptFeedback] = useState('');
  const [visitDateFilter, setVisitDateFilter] = useState<string>(today);
  const [printingAppt, setPrintingAppt] = useState<DoctorAppointment | null>(null);

  const selectedPatient = useMemo(
    () => patients.find((p) => p.patientId === selectedPatientId) ?? null,
    [patients, selectedPatientId]
  );

  const selectedDoctor = useMemo(
    () => doctors.find((d) => d.id === apptDoctorId) ?? doctors[0] ?? null,
    [doctors, apptDoctorId]
  );

  const timeline = useMemo(
    () => (selectedPatientId ? getPatientTimeline(vault, selectedPatientId) : null),
    [vault, selectedPatientId]
  );

  const patientsWithSerial = useMemo(
    () =>
      patients.map((p, idx) => ({
        ...p,
        serialNo: p.serialNo ?? patients.length - idx,
      })),
    [patients]
  );

  // Search previously registered patients (for re-registration in Outdoor)
  const prevPatientSearchResults = useMemo(() => {
    const q = prevPatientSearchQuery.trim().toLowerCase();
    if (!q) return [];
    const cleanNum = q.startsWith('#') ? q.slice(1) : q;
    const patientMap = new Map<string, (typeof patientsWithSerial)[0]>();
    for (const p of patientsWithSerial) {
      if (!patientMap.has(p.patientId)) {
        patientMap.set(p.patientId, p);
      }
    }
    const uniquePatients = Array.from(patientMap.values());
    return uniquePatients
      .filter((p) => {
        return (
          p.patientId.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          p.mobile.toLowerCase().includes(q) ||
          String(p.serialNo ?? '').includes(cleanNum) ||
          String(p.doctorSerialNo ?? '').includes(cleanNum) ||
          (p.guardianName ?? '').toLowerCase().includes(q) ||
          (p.address ?? '').toLowerCase().includes(q)
        );
      })
      .slice(0, 10);
  }, [patientsWithSerial, prevPatientSearchQuery]);

  const filteredPatients = useMemo(() => {
    let result = patientsWithSerial;

    if (patientListDateFilter) {
      result = result.filter((p) => {
        const regDate = p.registeredAt ? p.registeredAt.slice(0, 10) : '';
        return regDate === patientListDateFilter;
      });
    }

    if (patientListDoctorFilter) {
      result = result.filter(
        (p) => p.doctorId === patientListDoctorFilter || p.doctorName === patientListDoctorFilter
      );
    }

    const q = patientSearch.trim().toLowerCase();
    if (q) {
      const cleanNum = q.startsWith('#') ? q.slice(1) : q;
      result = result.filter(
        (p) =>
          String(p.serialNo ?? '').includes(cleanNum) ||
          String(p.doctorSerialNo ?? '').includes(cleanNum) ||
          p.patientId.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          p.mobile.toLowerCase().includes(q) ||
          (p.doctorName ?? '').toLowerCase().includes(q) ||
          (p.address ?? '').toLowerCase().includes(q)
      );
    }

    return result;
  }, [patientsWithSerial, patientSearch, patientListDateFilter, patientListDoctorFilter]);

  const apptSearchMatches = useMemo(() => {
    const raw = apptPatientSearch.trim().toLowerCase();
    if (!raw) return patientsWithSerial;
    const cleanNum = raw.startsWith('#') ? raw.slice(1) : raw;
    return patientsWithSerial.filter((p) => {
      const hasMatchingApptSerial = appointments.some(
        (a) =>
          a.patientId === p.patientId &&
          (String(a.serialNo) === cleanNum || a.appointmentNo.toLowerCase().includes(raw))
      );
      return (
        p.name.toLowerCase().includes(raw) ||
        p.patientId.toLowerCase().includes(raw) ||
        p.mobile.toLowerCase().includes(raw) ||
        String(p.doctorSerialNo ?? '').includes(cleanNum) ||
        String(p.serialNo ?? '').includes(cleanNum) ||
        hasMatchingApptSerial
      );
    });
  }, [patientsWithSerial, apptPatientSearch, appointments]);

  const filteredAppointments = useMemo(() => {
    const raw = queueSearch.trim().toLowerCase();
    const cleanNum = raw.startsWith('#') ? raw.slice(1) : raw;
    return appointments.filter((a) => {
      if (visitDateFilter && a.date !== visitDateFilter) return false;
      if (!raw) return true;
      return (
        a.patientName.toLowerCase().includes(raw) ||
        a.patientId.toLowerCase().includes(raw) ||
        a.patientMobile.toLowerCase().includes(raw) ||
        a.doctorName.toLowerCase().includes(raw) ||
        a.appointmentNo.toLowerCase().includes(raw) ||
        String(a.serialNo) === cleanNum ||
        String(a.serialNo).includes(cleanNum)
      );
    });
  }, [appointments, visitDateFilter, queueSearch]);

  const updateFeeForDoctorAndType = (docId: string, type: 'New' | 'Old') => {
    const doc = doctors.find((d) => d.id === docId);
    if (doc) {
      const fee =
        type === 'New'
          ? (doc.newVisitFee ?? doc.visitFee ?? 700)
          : (doc.oldVisitFee ?? Math.max(200, Math.round((doc.newVisitFee ?? doc.visitFee ?? 700) * 0.6)));
      setApptVisitFee(String(fee));
      setApptPaidFee(String(fee));
    }
  };

  const handleDoctorSelect = (docId: string) => {
    setApptDoctorId(docId);
    updateFeeForDoctorAndType(docId, apptPatientType);
    if (selectedPatient?.doctorId) {
      if (docId === selectedPatient.doctorId && selectedPatient.doctorSerialNo) {
        setApptManualSerial(String(selectedPatient.doctorSerialNo));
      } else {
        setApptManualSerial('');
      }
    }
  };

  const handlePatientTypeChange = (type: 'New' | 'Old') => {
    setApptPatientType(type);
    if (apptDoctorId) {
      updateFeeForDoctorAndType(apptDoctorId, type);
    }
  };

  const visitEvaluation = useMemo(() => {
    if (!selectedPatientId || !apptDoctorId) return { visitType: 'New' as const };
    return determinePatientVisitType(
      selectedPatientId,
      apptDoctorId,
      appointments,
      apptDate || today,
      selectedPatient?.previousPrescriptionDate,
      selectedPatient?.hasPreviousPrescription
    );
  }, [
    selectedPatientId,
    apptDoctorId,
    appointments,
    apptDate,
    today,
    selectedPatient?.previousPrescriptionDate,
    selectedPatient?.hasPreviousPrescription,
  ]);

  // Sync 3-month rule evaluation when patient or doctor changes
  useEffect(() => {
    if (selectedPatientId && apptDoctorId) {
      const ev = determinePatientVisitType(
        selectedPatientId,
        apptDoctorId,
        appointments,
        apptDate || today,
        selectedPatient?.previousPrescriptionDate,
        selectedPatient?.hasPreviousPrescription
      );
      setApptPatientType(ev.visitType);
      updateFeeForDoctorAndType(apptDoctorId, ev.visitType);
    }
  }, [
    selectedPatientId,
    apptDoctorId,
    apptDate,
    appointments,
    selectedPatient?.previousPrescriptionDate,
    selectedPatient?.hasPreviousPrescription,
  ]);

  // Sync selected patient clinical info, assigned doctor & manual main serial into appointment fields
  useEffect(() => {
    if (selectedPatient) {
      if (selectedPatient.doctorId && doctors.some((d) => d.id === selectedPatient.doctorId)) {
        setApptDoctorId(selectedPatient.doctorId);
      }
      setApptManualSerial(
        selectedPatient.doctorSerialNo && selectedPatient.doctorSerialNo > 0
          ? String(selectedPatient.doctorSerialNo)
          : ''
      );
      setApptOccupation(selectedPatient.occupation || '');
      setApptWeight(selectedPatient.weight || '');
      setApptHeight(selectedPatient.height || '');
      setApptBmi(selectedPatient.bmi || '');
      setApptBp(selectedPatient.bp || '');
      setApptComplaint(selectedPatient.chiefComplaint || '');
      setApptInvestigationResult(selectedPatient.investigationResult || '');
      setApptAdvice(selectedPatient.advice || '');
      setApptOtherProblems(selectedPatient.otherProblems || '');
      if (selectedPatient.checklist) {
        setApptChecklist(selectedPatient.checklist);
      }
    } else {
      setApptManualSerial('');
    }
  }, [selectedPatient]);

  // Helper functions for Patient registration BMI calculations
  const handlePatientWeightChange = (val: string) => {
    const calculatedBmi = calculateBMI(val, patientForm.height || '');
    setPatientForm((prev) => ({
      ...prev,
      weight: val,
      bmi: calculatedBmi,
    }));
  };

  const handlePatientHeightChange = (val: string) => {
    const calculatedBmi = calculateBMI(patientForm.weight || '', val);
    setPatientForm((prev) => ({
      ...prev,
      height: val,
      bmi: calculatedBmi,
    }));
  };

  // Helper functions for Appointment BMI calculations
  const handleApptWeightChange = (val: string) => {
    setApptWeight(val);
    const calculatedBmi = calculateBMI(val, apptHeight);
    setApptBmi(calculatedBmi);
  };

  const handleApptHeightChange = (val: string) => {
    setApptHeight(val);
    const calculatedBmi = calculateBMI(apptWeight, val);
    setApptBmi(calculatedBmi);
  };

  // Helper functions for DOB and Y/M/D age
  const handlePatientDobChange = (dob: string) => {
    const calc = calculateAgeFromDOB(dob, today);
    setPatientForm((prev) => ({
      ...prev,
      dateOfBirth: dob,
      ageYears: calc ? String(calc.years) : prev.ageYears,
      ageMonths: calc ? String(calc.months) : prev.ageMonths,
      ageDays: calc ? String(calc.days) : prev.ageDays,
      age: calc ? calc.primaryAge : prev.age,
      ageUnit: calc ? calc.primaryUnit : prev.ageUnit,
    }));
  };

  const handlePatientYmdChange = (field: 'ageYears' | 'ageMonths' | 'ageDays', val: string) => {
    const sanitized = val.replace(/[^0-9]/g, '');
    setPatientForm((prev) => {
      const nextY = field === 'ageYears' ? sanitized : (prev.ageYears || '');
      const nextM = field === 'ageMonths' ? sanitized : (prev.ageMonths || '');
      const nextD = field === 'ageDays' ? sanitized : (prev.ageDays || '');
      let primaryAge = prev.age;
      let primaryUnit: AgeUnit = prev.ageUnit;
      if (nextY && Number(nextY) > 0) {
        primaryAge = nextY;
        primaryUnit = 'Years';
      } else if (nextM && Number(nextM) > 0) {
        primaryAge = nextM;
        primaryUnit = 'Months';
      } else if (nextD) {
        primaryAge = nextD;
        primaryUnit = 'Days';
      } else if (nextY === '0') {
        primaryAge = '0';
        primaryUnit = 'Years';
      } else {
        primaryAge = '';
      }
      return {
        ...prev,
        [field]: sanitized,
        age: primaryAge,
        ageUnit: primaryUnit,
      };
    });
  };

  const updatePatientAddressDetails = (patch: Partial<PatientAddressDetails>) => {
    setPatientForm((prev) => {
      const nextDetails: PatientAddressDetails = {
        ...(prev.addressDetails ?? {}),
        ...patch,
      };
      const formatted = formatBangladeshAddress(nextDetails);
      return {
        ...prev,
        addressDetails: nextDetails,
        address: formatted || prev.address,
      };
    });
  };

  const availableDistricts = useMemo(() => {
    const divName = patientForm.addressDetails?.division;
    if (!divName) return BD_DISTRICTS;
    const div = BD_DIVISIONS.find((d) => d.name === divName || d.bn === divName || d.en === divName);
    if (!div) return BD_DISTRICTS;
    return BD_DISTRICTS.filter((dist) => dist.divisionId === div.id);
  }, [patientForm.addressDetails?.division]);

  const availableUpazilas = useMemo(() => {
    const distName = patientForm.addressDetails?.district;
    const sourceDistricts = distName
      ? BD_DISTRICTS.filter((d) => d.name === distName || d.bn === distName || d.en === distName)
      : availableDistricts;
    const targetDistricts = sourceDistricts.length > 0 ? sourceDistricts : availableDistricts;
    return targetDistricts.flatMap((d) =>
      d.upazilas.map((upz) => ({
        key: `${d.id}::${upz}`,
        district: d,
        upazila: upz,
      }))
    );
  }, [patientForm.addressDetails?.district, availableDistricts]);

  const selectedUpazilaOptionValue = useMemo(() => {
    const upz = patientForm.addressDetails?.upazila;
    if (!upz) return '';
    const distName = patientForm.addressDetails?.district;
    const exact = availableUpazilas.find(
      (item) => item.upazila === upz && (!distName || item.district.name === distName)
    );
    return exact?.key || availableUpazilas.find((item) => item.upazila === upz)?.key || '';
  }, [availableUpazilas, patientForm.addressDetails?.district, patientForm.addressDetails?.upazila]);

  const availableUnions = useMemo(() => {
    const upz = patientForm.addressDetails?.upazila || '';
    const seeded = upz && BD_UNIONS_BY_UPAZILA[upz] ? BD_UNIONS_BY_UPAZILA[upz] : [];
    const saved = patients
      .map((p) => p.addressDetails)
      .filter((d) => d?.union && (!upz || d.upazila === upz))
      .map((d) => d!.union!);
    const generic = upz
      ? [`${upz.split(' (')[0]} সদর ইউনিয়ন`, `${upz.split(' (')[0]} পৌরসভা`]
      : [];
    return Array.from(new Set([...seeded, ...saved, ...generic]));
  }, [patientForm.addressDetails?.upazila, patients]);

  const availableVillages = useMemo(() => {
    const upz = patientForm.addressDetails?.upazila || '';
    const seeded = BD_COMMON_VILLAGES.filter((v) => !upz || v.upazila === upz).map((v) => v.village);
    const saved = patients
      .map((p) => p.addressDetails)
      .filter((d) => d?.village && (!upz || d.upazila === upz))
      .map((d) => d!.village!);
    return Array.from(new Set([...saved, ...seeded]));
  }, [patientForm.addressDetails?.upazila, patients]);

  const addressSearchMatches = useMemo(
    () => searchBangladeshLocations(addressSearch, patients),
    [addressSearch, patients]
  );

  const regVisitEvaluation = useMemo(
    () =>
      evaluateVisitTypeFromPrescriptionDate(
        patientForm.previousPrescriptionDate,
        today,
        Boolean(patientForm.previousPrescriptionDate) && patientForm.hasPreviousPrescription !== false
      ),
    [patientForm.previousPrescriptionDate, patientForm.hasPreviousPrescription, today]
  );

  const resetPatientForm = (seqOverride?: number, keepFeedback = false) => {
    setEditingPatientId(null);
    setReRegPatientId(null);
    setPrevPatientSearchQuery('');
    setIsPrevPatientSearchOpen(false);
    setPatientForm(buildBlankPatient(settings, seqOverride ?? nextPatientSeq, activeOperatorName));
    setAddressSearch('');
    setPatientError('');
    if (!keepFeedback) {
      setPatientFeedback('');
      setLastSavedPatient(null);
    }
  };

  const handleLoadPreviousPatientForReRegistration = (pat: PatientProfile) => {
    setEditingPatientId(null);
    setReRegPatientId(pat.patientId);
    setPrevPatientSearchQuery('');
    setIsPrevPatientSearchOpen(false);
    const now = new Date().toISOString();
    setPatientForm({
      ...pat,
      id: `pat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      serialNo: nextPatientSeq,
      patientId: pat.patientId,
      doctorId: undefined,
      doctorName: undefined,
      doctorSerialNo: undefined,
      visitType: 'Old',
      hasPreviousPrescription: true,
      previousPrescriptionDate: pat.registeredAt ? pat.registeredAt.slice(0, 10) : today,
      registeredBy: activeOperatorName,
      registeredAt: now,
      updatedAt: now,
    });
    setAddressSearch('');
    setPatientError('');
    setPatientFeedback(
      `পূর্বের রোগী ${pat.name} (${pat.patientId}) লোড হয়েছে। আজকের ডাক্তার ও প্রয়োজন অনুযায়ী তথ্য আপডেট করে নতুন ভিজিট রেজিস্টার করুন।`
    );
    setLastSavedPatient(null);
    if (viewMode === 'registration' && regCategory === 'list') {
      setRegCategory('both');
    }
  };

  const startEditPatient = (pat: PatientProfile) => {
    if (!isDefaultAdmin) return;
    setEditingPatientId(pat.id);
    setReRegPatientId(null);
    setPrevPatientSearchQuery('');
    setIsPrevPatientSearchOpen(false);
    setPatientForm(pat);
    setAddressSearch('');
    setPatientError('');
    setPatientFeedback('');
    setLastSavedPatient(null);
    if (viewMode === 'registration' && regCategory === 'list') {
      setRegCategory('both');
    }
  };

  const handleSavePatientSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPatientError('');
    setPatientFeedback('');
    if (!patientForm.name.trim()) {
      setPatientError('Patient Name is required.');
      return;
    }
    const now = new Date().toISOString();
    const isNew = !editingPatientId;
    const regDoctor = patientForm.doctorId
      ? doctors.find((d) => d.id === patientForm.doctorId)
      : undefined;
    const parsedDocSerial = Number(patientForm.doctorSerialNo);
    const doctorSerialNo =
      regDoctor && Number.isFinite(parsedDocSerial) && parsedDocSerial > 0
        ? Math.floor(parsedDocSerial)
        : undefined;
    const regCheckDate =
      !isNew && patientForm.registeredAt ? patientForm.registeredAt.slice(0, 10) : today;
    const serialDup = findDuplicateDoctorSerialInRegistration({
      doctorId: regDoctor?.id,
      serialNo: doctorSerialNo,
      date: regCheckDate,
      patients,
      appointments,
      excludePatientRecordId: editingPatientId,
      excludePatientId: editingPatientId ? patientForm.patientId : undefined,
    });
    if (serialDup) {
      setPatientError(
        `এই ম্যানুয়াল সিরিয়াল (#${serialDup.serialNo}) ইতিমধ্যেই ${serialDup.patientName} (${serialDup.patientId})-কে দেওয়া হয়েছে — দ্বিতীয় বার দেওয়া যাবে না।`
      );
      return;
    }
    const rxEval = evaluateVisitTypeFromPrescriptionDate(
      patientForm.previousPrescriptionDate,
      today,
      Boolean(patientForm.previousPrescriptionDate) && patientForm.hasPreviousPrescription !== false
    );
    const composedAddr = formatBangladeshAddress(patientForm.addressDetails);
    const saved: PatientProfile = {
      ...patientForm,
      serialNo: isNew ? nextPatientSeq : (patientForm.serialNo ?? nextPatientSeq),
      doctorId: regDoctor?.id,
      doctorName: regDoctor?.name,
      doctorSerialNo,
      name: patientForm.name.trim(),
      mobile: patientForm.mobile.trim(),
      address: (patientForm.address.trim() || composedAddr).trim(),
      guardianName: patientForm.guardianName.trim(),
      bloodGroup: patientForm.bloodGroup.trim(),
      occupation: (patientForm.occupation || '').trim(),
      previousPrescriptionDate: patientForm.hasPreviousPrescription === false ? '' : (patientForm.previousPrescriptionDate || ''),
      hasPreviousPrescription: Boolean(patientForm.previousPrescriptionDate) && patientForm.hasPreviousPrescription !== false,
      visitType: rxEval.visitType,
      weight: (patientForm.weight || '').trim(),
      height: (patientForm.height || '').trim(),
      bmi: (patientForm.bmi || '').trim(),
      bp: (patientForm.bp || '').trim(),
      chiefComplaint: (patientForm.chiefComplaint || '').trim(),
      investigationResult: (patientForm.investigationResult || '').trim(),
      advice: (patientForm.advice || '').trim(),
      otherProblems: (patientForm.otherProblems || '').trim(),
      checklist: patientForm.checklist || {
        pressure: 'নাই',
        diabetes: 'নাই',
        heart: 'নাই',
        asthma: 'নাই',
        acidity: 'নাই',
        pastSurgery: 'নাই',
        smoking: 'না',
      },
      notes: patientForm.notes.trim(),
      registeredBy: patientForm.registeredBy || activeOperatorName,
      registeredAt: isNew ? now : (patientForm.registeredAt || now),
      updatedAt: now,
    };
    onSavePatient(saved, isNew);
    setSelectedPatientId(saved.patientId);
    setLastSavedPatient(saved);
    setPatientFeedback(
      editingPatientId
        ? `রোগীর তথ্য আপডেট করা হয়েছে: ${saved.patientId}`
        : reRegPatientId
        ? `পূর্বের রোগী পুনঃনিবন্ধিত! লিস্ট #${saved.serialNo}${
            saved.doctorName ? ` · ${saved.doctorName}` : ''
          }${saved.doctorSerialNo ? ` (মূল সিরিয়াল #${saved.doctorSerialNo})` : ''} · ${saved.name} (${saved.patientId})`
        : `রেজিস্টার্ড লিস্ট #${saved.serialNo}${
            saved.doctorName ? ` · ${saved.doctorName}` : ''
          }${saved.doctorSerialNo ? ` (মূল সিরিয়াল #${saved.doctorSerialNo})` : ''} · ${saved.name} (${saved.patientId}).`
    );
    setReRegPatientId(null);
    resetPatientForm(isNew ? nextPatientSeq + 1 : nextPatientSeq, true);
  };

  const handleCreateAppointmentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setApptError('');
    setApptFeedback('');

    if (!selectedPatient) {
      setApptError('Select or register a Patient ID first before assigning a Doctor.');
      return;
    }
    if (!selectedDoctor) {
      setApptError('Select a consultant Doctor.');
      return;
    }

    if (apptConfirmNow && !canReceiveFeeAndConfirm) {
      setApptError(
        `শুধুমাত্র ক্যাশিয়ার বা রিসেপশন পারমিশনপ্রাপ্ত অপারেটর টাকা গ্রহণ ও ভিজিট কনফার্ম করতে পারবে। Signed in: ${activeOperatorName}`
      );
      return;
    }

    const targetDate = apptDate || today;
    const fee = Math.max(0, Number(apptVisitFee || 0));
    const paid = Math.max(0, Number(apptPaidFee || 0));
    const now = new Date().toISOString();
    const parsedApptSerial = Number(apptManualSerial);
    const resolvedSerial =
      Number.isFinite(parsedApptSerial) && parsedApptSerial > 0
        ? Math.floor(parsedApptSerial)
        : selectedPatient.doctorSerialNo && selectedPatient.doctorSerialNo > 0
        ? selectedPatient.doctorSerialNo
        : undefined;
    const usedSerial = resolvedSerial ?? nextPreviewSerial;

    const existingConfirmed = findConfirmedAppointmentForSerial(
      appointments,
      selectedDoctor.id,
      targetDate,
      usedSerial
    );
    if (existingConfirmed) {
      setApptError(
        `এই সিরিয়াল (#${usedSerial}) ইতিমধ্যেই কনফার্ম করা হয়েছে (${existingConfirmed.patientName}) — একটি সিরিয়াল একবারই কনফার্ম হবে।`
      );
      return;
    }

    const existingActive = findActiveAppointmentForSerial(
      appointments,
      selectedDoctor.id,
      targetDate,
      usedSerial
    );
    if (existingActive) {
      if (existingActive.patientId === selectedPatient.patientId && existingActive.status === 'Pending') {
        if (!apptConfirmNow) {
          setApptError(
            `এই সিরিয়াল (#${usedSerial}) ইতিমধ্যেই Pending অবস্থায় আছে — কনফার্ম করতে checkbox চালু রেখে সাবমিট করুন।`
          );
          return;
        }
        onConfirmVisit(existingActive.id);
        setApptFeedback(
          `Confirmed Doctor visit (SL #${usedSerial}) for ${selectedPatient.name} (${selectedPatient.patientId}) under ${selectedDoctor.name}. (টাকা গ্রহণকারী: ${activeOperatorName})`
        );
        return;
      }
      setApptError(
        `এই সিরিয়াল (#${usedSerial}) ইতিমধ্যেই ${existingActive.patientName} (${existingActive.patientId})-এর জন্য নেওয়া হয়েছে।`
      );
      return;
    }

    const otherPatientWithSameManualSerial = patients.find((p) => {
      if (p.patientId === selectedPatient.patientId) return false;
      if (p.doctorId !== selectedDoctor.id || p.doctorSerialNo !== usedSerial) return false;
      const regDate = p.registeredAt ? p.registeredAt.slice(0, 10) : targetDate;
      return regDate === targetDate;
    });
    if (otherPatientWithSameManualSerial) {
      setApptError(
        `এই ম্যানুয়াল সিরিয়াল (#${usedSerial}) ইতিমধ্যেই আউটডোরে ${otherPatientWithSameManualSerial.name} (${otherPatientWithSameManualSerial.patientId})-কে দেওয়া হয়েছে।`
      );
      return;
    }

    onCreateAppointment({
      date: targetDate,
      serialNo: resolvedSerial,
      patientId: selectedPatient.patientId,
      patientName: selectedPatient.name,
      patientMobile: selectedPatient.mobile,
      doctorId: selectedDoctor.id,
      doctorName: selectedDoctor.name,
      room: selectedDoctor.room,
      patientType: apptPatientType,
      visitFee: fee,
      paidFee: apptConfirmNow ? (paid > 0 ? paid : fee) : paid,
      status: apptConfirmNow ? 'Confirmed' : 'Pending',
      confirmedAt: apptConfirmNow ? now : undefined,
      confirmedBy: apptConfirmNow ? activeOperatorName : undefined,
      collectedBy: apptConfirmNow ? activeOperatorName : undefined,
      chiefComplaint: apptComplaint.trim(),
      occupation: apptOccupation.trim(),
      weight: apptWeight.trim(),
      height: apptHeight.trim(),
      bmi: apptBmi.trim(),
      bp: apptBp.trim(),
      investigationResult: apptInvestigationResult.trim(),
      advice: apptAdvice.trim(),
      otherProblems: apptOtherProblems.trim(),
      checklist: apptChecklist,
      createdBy: activeOperatorName,
    });

    setApptFeedback(
      `${apptConfirmNow ? 'Confirmed' : 'Scheduled'} Doctor visit (SL #${usedSerial}) for ${selectedPatient.patientId} under ${selectedDoctor.name}. (টাকা গ্রহণকারী: ${activeOperatorName})`
    );
  };

  const regSelectedDoctor = useMemo(
    () => (patientForm.doctorId ? doctors.find((d) => d.id === patientForm.doctorId) ?? null : null),
    [doctors, patientForm.doctorId]
  );

  const regDoctorNextSerial = useMemo(
    () =>
      regSelectedDoctor
        ? getNextRegistrationDoctorSerial(appointments, patients, regSelectedDoctor.id, today)
        : 1,
    [appointments, patients, regSelectedDoctor, today]
  );

  const regFormCheckDate =
    editingPatientId && patientForm.registeredAt ? patientForm.registeredAt.slice(0, 10) : today;

  const regSerialConflict = useMemo(
    () =>
      findDuplicateDoctorSerialInRegistration({
        doctorId: regSelectedDoctor?.id,
        serialNo: patientForm.doctorSerialNo,
        date: regFormCheckDate,
        patients,
        appointments,
        excludePatientRecordId: editingPatientId,
        excludePatientId: editingPatientId ? patientForm.patientId : undefined,
      }),
    [
      regSelectedDoctor?.id,
      patientForm.doctorSerialNo,
      regFormCheckDate,
      patients,
      appointments,
      editingPatientId,
      patientForm.patientId,
    ]
  );

  const nextPreviewSerial = selectedDoctor
    ? getNextDoctorSerial(appointments, selectedDoctor.id, apptDate || today)
    : 1;
  const parsedManualSerialPreview = Number(apptManualSerial);
  const effectivePreviewSerial =
    Number.isFinite(parsedManualSerialPreview) && parsedManualSerialPreview > 0
      ? Math.floor(parsedManualSerialPreview)
      : nextPreviewSerial;

  const apptTargetDate = apptDate || today;
  const confirmedSerialConflict = useMemo(
    () =>
      selectedDoctor
        ? findConfirmedAppointmentForSerial(
            appointments,
            selectedDoctor.id,
            apptTargetDate,
            effectivePreviewSerial
          )
        : null,
    [appointments, selectedDoctor, apptTargetDate, effectivePreviewSerial]
  );

  const activeSerialAppt = useMemo(
    () =>
      selectedDoctor
        ? findActiveAppointmentForSerial(
            appointments,
            selectedDoctor.id,
            apptTargetDate,
            effectivePreviewSerial
          )
        : null,
    [appointments, selectedDoctor, apptTargetDate, effectivePreviewSerial]
  );

  const apptOtherRegConflict = useMemo(() => {
    if (!selectedDoctor || !effectivePreviewSerial) return null;
    return (
      patients.find((p) => {
        if (selectedPatient && p.patientId === selectedPatient.patientId) return false;
        if (p.doctorId !== selectedDoctor.id || p.doctorSerialNo !== effectivePreviewSerial) return false;
        const regDate = p.registeredAt ? p.registeredAt.slice(0, 10) : apptTargetDate;
        return regDate === apptTargetDate;
      }) ?? null
    );
  }, [patients, selectedPatient, selectedDoctor, effectivePreviewSerial, apptTargetDate]);

  const patientRegistrationSection = (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            {editingPatientId
              ? `Edit Patient Profile (${patientForm.patientId})`
              : reRegPatientId
              ? `পূর্বের রোগীর নতুন ভিজিট রেজিস্ট্রেশন (${patientForm.patientId})`
              : 'Out-Door Patient Registration (নতুন রোগী নিবন্ধন)'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            রিসেপশনে রোগী নিবন্ধন, পূর্বের রোগী সার্চ ও নতুন ভিজিট, ডাক্তার নির্বাচন এবং সিরিয়াল প্রদান
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-bold px-2.5 py-1 rounded bg-slate-900 text-white dark:bg-sky-600">
            List SL #{patientForm.serialNo ?? nextPatientSeq}
          </span>
          {(editingPatientId || reRegPatientId) && (
            <button
              type="button"
              onClick={() => resetPatientForm()}
              className="text-xs font-medium text-sky-700 dark:text-sky-400 hover:underline whitespace-nowrap"
            >
              + নতুন রোগী ফর্ম
            </button>
          )}
        </div>
      </div>

      {/* Previous Patient Quick Lookup & Auto-fill Banner */}
      <div className="relative rounded-xl border-2 border-dashed border-sky-300 dark:border-sky-700 bg-sky-50/60 dark:bg-sky-950/30 p-3 sm:p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0" />
            <span className="text-xs sm:text-sm font-bold text-sky-900 dark:text-sky-200">
              পূর্বে রেজিস্টার্ড রোগী খুঁজুন ও ডাটা লোড করুন (Re-visit / Re-register)
            </span>
          </div>
          {reRegPatientId && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 px-2.5 py-0.5 text-xs font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              আইডি লোডেড: {reRegPatientId}
            </span>
          )}
        </div>
        <p className="text-xs text-sky-800/80 dark:text-sky-300/80">
          পূর্বের রেজিস্ট্রেশন আইডি (যেমন PT-2026-0001), রোগীর নাম, মোবাইল নম্বর অথবা সিরিয়াল দিয়ে সার্চ করুন। সিলেক্ট করলে পূর্বের যাবতীয় তথ্য ফর্মে বসে যাবে এবং আজ নতুন ভিজিট হিসেবে রেজিস্টার করা যাবে।
        </p>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={prevPatientSearchQuery}
            onChange={(e) => {
              setPrevPatientSearchQuery(e.target.value);
              setIsPrevPatientSearchOpen(true);
            }}
            onFocus={() => {
              if (prevPatientSearchQuery.trim()) setIsPrevPatientSearchOpen(true);
            }}
            placeholder="পূর্বের পেশেন্ট আইডি, নাম, মোবাইল বা সিরিয়াল নম্বর লিখুন (সার্চ দিয়ে সিলেক্ট করুন)..."
            className="w-full rounded-lg border border-sky-300 dark:border-sky-600 bg-white dark:bg-slate-950 pl-9 pr-10 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 shadow-sm"
          />
          {prevPatientSearchQuery && (
            <button
              type="button"
              onClick={() => {
                setPrevPatientSearchQuery('');
                setIsPrevPatientSearchOpen(false);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Dropdown Results */}
          {isPrevPatientSearchOpen && prevPatientSearchQuery.trim() && (
            <div className="absolute left-0 right-0 top-full mt-1.5 z-30 max-h-72 overflow-y-auto rounded-xl border border-sky-200 dark:border-sky-800 bg-white dark:bg-slate-900 shadow-2xl p-1 divide-y divide-slate-100 dark:divide-slate-800">
              {prevPatientSearchResults.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                  "{prevPatientSearchQuery}" দিয়ে কোনো পূর্বের রেজিস্টার্ড রোগী পাওয়া যায়নি।
                </div>
              ) : (
                prevPatientSearchResults.map((pat) => (
                  <button
                    key={pat.id}
                    type="button"
                    onClick={() => handleLoadPreviousPatientForReRegistration(pat)}
                    className="w-full text-left p-2.5 rounded-lg hover:bg-sky-50 dark:hover:bg-sky-950/40 transition-colors flex items-center justify-between gap-3 group"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-sky-700 dark:text-sky-400">
                          {pat.patientId}
                        </span>
                        <span className="font-semibold text-xs sm:text-sm text-slate-900 dark:text-slate-100">
                          {pat.name}
                        </span>
                        {pat.bloodGroup && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300">
                            {pat.bloodGroup}
                          </span>
                        )}
                        {pat.serialNo && (
                          <span className="text-[10px] font-mono text-slate-500">
                            #SL-{pat.serialNo}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-2">
                        <span>মোবাইল: {pat.mobile || 'নাই'}</span>
                        {pat.guardianName && <span>অভিভাবক: {pat.guardianName}</span>}
                        {pat.doctorName && <span>পূর্বের ডাক্তার: {pat.doctorName}</span>}
                        {pat.address && <span className="truncate max-w-xs">{pat.address}</span>}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md bg-sky-600 group-hover:bg-sky-700 text-white text-[11px] font-semibold px-2.5 py-1.5 whitespace-nowrap shadow-sm">
                      তথ্য লোড করুন ↵
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Alert banner if previous patient is loaded */}
        {reRegPatientId && (
          <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 p-2.5 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                পূর্বের রোগী <strong>{patientForm.name} ({reRegPatientId})</strong>-এর তথ্য লোড হয়েছে। আজকের ডাক্তার ও প্রয়োজন অনুযায়ী তথ্য আপডেট করে নিচে <strong>'পূর্বের রোগীর নতুন ভিজিট রেজিস্টার করুন'</strong> বাটনে চাপ দিন।
              </span>
            </div>
            <button
              type="button"
              onClick={() => resetPatientForm()}
              className="rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              ক্লিয়ার / নতুন রোগী
            </button>
          </div>
        )}
      </div>

      <form onSubmit={handleSavePatientSubmit} className="space-y-4">
            {/* Basic Info */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-4">
                <label htmlFor="rec-pt-id" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Patient ID (Auto)
                </label>
                <input
                  id="rec-pt-id"
                  type="text"
                  readOnly
                  value={patientForm.patientId}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2.5 py-2 text-xs sm:text-sm font-mono font-bold text-sky-800 dark:text-sky-300"
                />
              </div>
              <div className="sm:col-span-8">
                <label htmlFor="rec-pt-name" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Patient Full Name <span className="text-red-600">*</span>
                </label>
                <input
                  id="rec-pt-name"
                  type="text"
                  placeholder="e.g. Mr. Naimul"
                  value={patientForm.name}
                  onChange={(e) => setPatientForm({ ...patientForm, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              {/* Doctor Selection & Doctor-Specific Main Serial */}
              <div className="sm:col-span-12 rounded-lg border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/40 dark:bg-emerald-950/20 p-3">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                  <div className="sm:col-span-7">
                    <label htmlFor="rec-pt-doctor" className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1">
                      কোন ডাক্তার দেখাবেন (Doctors List)
                    </label>
                    <select
                      id="rec-pt-doctor"
                      value={patientForm.doctorId ?? ''}
                      onChange={(e) => {
                        const docId = e.target.value;
                        const doc = doctors.find((d) => d.id === docId);
                        setPatientForm({
                          ...patientForm,
                          doctorId: doc?.id,
                          doctorName: doc?.name,
                          doctorSerialNo: doc ? patientForm.doctorSerialNo : undefined,
                        });
                      }}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
                    >
                      <option value="">-- ডাক্তার সিলেক্ট করুন --</option>
                      {doctors.map((d: DoctorProfile) => (
                        <option key={d.id} value={d.id}>
                          {d.name} — {d.specialty} (Room {d.room})
                        </option>
                      ))}
                    </select>
                    {regSelectedDoctor ? (
                      <div className="text-[11px] text-emerald-800 dark:text-emerald-300 mt-1 truncate">
                        {regSelectedDoctor.qualification} · Room {regSelectedDoctor.room} · Fee: Tk {regSelectedDoctor.newVisitFee ?? regSelectedDoctor.visitFee ?? 700}
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        ডাক্তার সিলেক্ট করলে সে ডাক্তারের সিরিয়াল দেওয়া যাবে
                      </div>
                    )}
                  </div>

                  <div className="sm:col-span-5">
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <label htmlFor="rec-pt-doc-serial" className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
                        ডাক্তারের সিরিয়াল (মূল SL)
                      </label>
                      {regSelectedDoctor && (
                        <button
                          type="button"
                          onClick={() =>
                            setPatientForm({
                              ...patientForm,
                              doctorSerialNo: regDoctorNextSerial,
                            })
                          }
                          className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                          title="অটো সিরিয়াল বসাতে ক্লিক করুন"
                        >
                          Auto #{regDoctorNextSerial}
                        </button>
                      )}
                    </div>
                    <input
                      id="rec-pt-doc-serial"
                      type="number"
                      min={1}
                      disabled={!regSelectedDoctor}
                      placeholder={
                        regSelectedDoctor
                          ? `e.g. ${regDoctorNextSerial} (Manual)`
                          : 'আগে ডাক্তার সিলেক্ট করুন'
                      }
                      value={regSelectedDoctor ? (patientForm.doctorSerialNo ?? '') : ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPatientForm({
                          ...patientForm,
                          doctorSerialNo: val ? Math.max(1, Math.floor(Number(val))) : undefined,
                        });
                      }}
                      title={
                        regSelectedDoctor
                          ? `${regSelectedDoctor.name}-এর জন্য রোগীর মূল সিরিয়াল দিন`
                          : 'প্রথমে ডাক্তার সিলেক্ট করুন'
                      }
                      className={`w-full rounded-lg border px-2.5 py-2 text-sm font-mono font-bold ${
                        !regSelectedDoctor
                          ? 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                          : regSerialConflict
                          ? 'border-red-500 dark:border-red-600 bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-300 ring-2 ring-red-500/20'
                          : 'border-emerald-400 dark:border-emerald-700 bg-white dark:bg-slate-950 text-emerald-900 dark:text-emerald-300'
                      }`}
                    />
                    {regSerialConflict && (
                      <div
                        role="alert"
                        className="mt-1.5 flex items-start gap-1 text-[11px] font-semibold text-red-700 dark:text-red-400"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>
                          এই ম্যানুয়াল সিরিয়াল (#{regSerialConflict.serialNo}) আগেও দেওয়া হয়েছে ({regSerialConflict.patientName}) — দ্বিতীয় বার দেওয়া যাবে না।
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Age (Years / Months / Days) + Auto from Date of Birth */}
              <div className="sm:col-span-12 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 p-2.5 space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                  <div className="sm:col-span-4">
                    <label htmlFor="rec-pt-dob" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      জন্মতারিখ (DOB → Auto Age)
                    </label>
                    <input
                      id="rec-pt-dob"
                      type="date"
                      max={today}
                      value={patientForm.dateOfBirth || ''}
                      onChange={(e) => handlePatientDobChange(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="rec-pt-age-years" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      বছর (Year)
                    </label>
                    <input
                      id="rec-pt-age-years"
                      type="number"
                      min={0}
                      max={130}
                      placeholder="0"
                      value={patientForm.ageYears ?? (patientForm.ageUnit === 'Years' ? patientForm.age : '')}
                      onChange={(e) => handlePatientYmdChange('ageYears', e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-sm font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="rec-pt-age-months" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      মাস (Month)
                    </label>
                    <input
                      id="rec-pt-age-months"
                      type="number"
                      min={0}
                      max={11}
                      placeholder="0"
                      value={patientForm.ageMonths ?? (patientForm.ageUnit === 'Months' ? patientForm.age : '')}
                      onChange={(e) => handlePatientYmdChange('ageMonths', e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-sm font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="rec-pt-age-days" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      দিন (Day)
                    </label>
                    <input
                      id="rec-pt-age-days"
                      type="number"
                      min={0}
                      max={31}
                      placeholder="0"
                      value={patientForm.ageDays ?? (patientForm.ageUnit === 'Days' ? patientForm.age : '')}
                      onChange={(e) => handlePatientYmdChange('ageDays', e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-sm font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="rec-pt-sex" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Sex
                    </label>
                    <select
                      id="rec-pt-sex"
                      value={patientForm.sex}
                      onChange={(e) => setPatientForm({ ...patientForm, sex: e.target.value as SexOption })}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 text-sm text-slate-900 dark:text-slate-100"
                    >
                      <option value="">Select</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="sm:col-span-4">
                <label htmlFor="rec-pt-blood" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Blood Group (রক্তের গ্রুপ)
                </label>
                <select
                  id="rec-pt-blood"
                  value={patientForm.bloodGroup}
                  onChange={(e) => setPatientForm({ ...patientForm, bloodGroup: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="">-- সিলেক্ট করুন --</option>
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg.value} value={bg.value}>
                      {bg.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-4">
                <label htmlFor="rec-pt-mobile" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Mobile
                </label>
                <input
                  id="rec-pt-mobile"
                  type="tel"
                  placeholder="+8801621229831"
                  value={patientForm.mobile}
                  onChange={(e) => setPatientForm({ ...patientForm, mobile: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="sm:col-span-4">
                <label htmlFor="rec-pt-occupation" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Occupation (বাংলাদেশ পেশা)
                </label>
                <select
                  id="rec-pt-occupation"
                  value={patientForm.occupation || ''}
                  onChange={(e) => setPatientForm({ ...patientForm, occupation: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="">-- পেশা সিলেক্ট করুন --</option>
                  {patientForm.occupation && !BANGLADESH_OCCUPATIONS.includes(patientForm.occupation) && (
                    <option value={patientForm.occupation}>{patientForm.occupation}</option>
                  )}
                  {BANGLADESH_OCCUPATIONS.map((occ) => (
                    <option key={occ} value={occ}>
                      {occ}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-12">
                <label htmlFor="rec-pt-guardian" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Guardian / Care Of (পিতা / স্বামী / অভিভাবক)
                </label>
                <input
                  id="rec-pt-guardian"
                  type="text"
                  placeholder="Father / Spouse name"
                  value={patientForm.guardianName}
                  onChange={(e) => setPatientForm({ ...patientForm, guardianName: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              {/* Previous Prescription Date -> Auto New / Old Detection (3-Month Rule) */}
              <div className="sm:col-span-12 rounded-lg border border-amber-200 dark:border-amber-900/70 bg-amber-50/40 dark:bg-amber-950/20 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    আগের প্রেসক্রিপশন তারিখ (রোগী নতুন / পুরাতন অটো নির্ণয় · ৩ মাসের নিয়ম)
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                      regVisitEvaluation.visitType === 'Old'
                        ? 'bg-indigo-100 text-indigo-900 dark:bg-indigo-950/70 dark:text-indigo-300'
                        : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-300'
                    }`}
                  >
                    অটো: {regVisitEvaluation.visitType === 'Old' ? 'পুরাতন (Old)' : 'নতুন (New)'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                  <div className="sm:col-span-5">
                    <label htmlFor="rec-pt-prev-rx-date" className="sr-only">
                      Previous Prescription Date
                    </label>
                    <input
                      id="rec-pt-prev-rx-date"
                      type="date"
                      max={today}
                      value={patientForm.previousPrescriptionDate || ''}
                      onChange={(e) => {
                        const dateVal = e.target.value;
                        const ev = evaluateVisitTypeFromPrescriptionDate(dateVal, today, Boolean(dateVal));
                        setPatientForm({
                          ...patientForm,
                          previousPrescriptionDate: dateVal,
                          hasPreviousPrescription: Boolean(dateVal),
                          visitType: ev.visitType,
                        });
                      }}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="sm:col-span-7 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-700 dark:text-slate-300">
                      {regVisitEvaluation.reason}
                    </span>
                    {patientForm.previousPrescriptionDate && (
                      <button
                        type="button"
                        onClick={() =>
                          setPatientForm({
                            ...patientForm,
                            previousPrescriptionDate: '',
                            hasPreviousPrescription: false,
                            visitType: 'New',
                          })
                        }
                        className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        প্রেসক্রিপশন দেখাতে পারেননি (নতুন)
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Searchable Bangladesh Address (Division / District / Upazila / Union / Village / Ward) */}
              <div className="sm:col-span-12 rounded-lg border border-sky-200 dark:border-sky-900/70 bg-sky-50/30 dark:bg-sky-950/20 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="rec-pt-addr-search" className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    ঠিকানা (বাংলাদেশ বিভাগ, জেলা, উপজেলা, ইউনিয়ন, গ্রাম ও ওয়ার্ড সার্চ)
                  </label>
                </div>

                {/* Universal Search Box across Division, District, Upazila, Union, Village, Ward */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="rec-pt-addr-search"
                    type="search"
                    placeholder="যেকোনো বিভাগ, জেলা, উপজেলা, ইউনিয়ন, গ্রাম বা ওয়ার্ড সার্চ করুন (বাংলা/English)..."
                    value={addressSearch}
                    onChange={(e) => setAddressSearch(e.target.value)}
                    className="w-full rounded-lg border border-sky-300 dark:border-sky-800 bg-white dark:bg-slate-950 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>

                {addressSearch.trim() && (
                  <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 divide-y divide-slate-100 dark:divide-slate-800">
                    {addressSearchMatches.length === 0 ? (
                      <div className="px-3 py-2 text-[11px] text-slate-500">
                        মিল পাওয়া যায়নি — নিচের ঘরগুলোতে সরাসরি লিখুন বা সিলেক্ট করুন।
                      </div>
                    ) : (
                      addressSearchMatches.map((m, idx) => (
                        <button
                          key={`${m.type}-${m.label}-${idx}`}
                          type="button"
                          onClick={() => {
                            updatePatientAddressDetails(m.details);
                            setAddressSearch('');
                          }}
                          className="w-full text-left px-3 py-1.5 text-xs hover:bg-sky-50 dark:hover:bg-sky-950/40 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {m.label}
                            </div>
                            <div className="text-[10px] text-slate-500 truncate">{m.sublabel}</div>
                          </div>
                          <span className="shrink-0 rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] uppercase font-mono text-slate-600 dark:text-slate-300">
                            {m.type}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label htmlFor="rec-pt-division" className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-0.5">
                      বিভাগ (Division)
                    </label>
                    <select
                      id="rec-pt-division"
                      value={patientForm.addressDetails?.division || ''}
                      onChange={(e) =>
                        updatePatientAddressDetails({
                          division: e.target.value,
                          district: '',
                          upazila: '',
                          union: '',
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                    >
                      <option value="">-- বিভাগ --</option>
                      {BD_DIVISIONS.map((dv) => (
                        <option key={dv.id} value={dv.name}>
                          {dv.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="rec-pt-district" className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-0.5">
                      জেলা (District - ৬৪টি)
                    </label>
                    <select
                      id="rec-pt-district"
                      value={patientForm.addressDetails?.district || ''}
                      onChange={(e) => {
                        const distName = e.target.value;
                        const dist = BD_DISTRICTS.find((d) => d.name === distName);
                        const div = dist
                          ? BD_DIVISIONS.find((dv) => dv.id === dist.divisionId)?.name
                          : patientForm.addressDetails?.division;
                        updatePatientAddressDetails({
                          division: div || '',
                          district: distName,
                          upazila: '',
                          union: '',
                        });
                      }}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                    >
                      <option value="">-- জেলা --</option>
                      {availableDistricts.map((dist) => (
                        <option key={dist.id} value={dist.name}>
                          {dist.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="rec-pt-upazila" className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-0.5">
                      উপজেলা / থানা (Upazila)
                    </label>
                    <select
                      id="rec-pt-upazila"
                      value={selectedUpazilaOptionValue}
                      onChange={(e) => {
                        const rawVal = e.target.value;
                        if (!rawVal) {
                          updatePatientAddressDetails({ upazila: '', union: '' });
                          return;
                        }
                        const [distId, ...upzParts] = rawVal.split('::');
                        const upz = upzParts.join('::');
                        const matchedDist = BD_DISTRICTS.find((d) => d.id === distId);
                        const matchedDiv = matchedDist
                          ? BD_DIVISIONS.find((dv) => dv.id === matchedDist.divisionId)?.name
                          : undefined;
                        updatePatientAddressDetails({
                          division: matchedDiv || patientForm.addressDetails?.division || '',
                          district: matchedDist?.name || patientForm.addressDetails?.district || '',
                          upazila: upz,
                          union: '',
                        });
                      }}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                    >
                      <option value="">-- উপজেলা / থানা --</option>
                      {availableUpazilas.map((item) => (
                        <option key={item.key} value={item.key}>
                          {patientForm.addressDetails?.district
                            ? item.upazila
                            : `${item.upazila} — ${item.district.bn}`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="rec-pt-union" className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-0.5">
                      ইউনিয়ন / পৌরসভা (Union)
                    </label>
                    <input
                      id="rec-pt-union"
                      type="text"
                      list="bd-unions-list"
                      placeholder="লিখুন বা সার্চ করুন"
                      value={patientForm.addressDetails?.union || ''}
                      onChange={(e) => updatePatientAddressDetails({ union: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                    />
                    <datalist id="bd-unions-list">
                      {availableUnions.map((un) => (
                        <option key={un} value={un} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label htmlFor="rec-pt-village" className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-0.5">
                      গ্রাম / মহল্লা (Village)
                    </label>
                    <input
                      id="rec-pt-village"
                      type="text"
                      list="bd-villages-list"
                      placeholder="গ্রামের নাম লিখুন"
                      value={patientForm.addressDetails?.village || ''}
                      onChange={(e) => updatePatientAddressDetails({ village: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                    />
                    <datalist id="bd-villages-list">
                      {availableVillages.map((vil) => (
                        <option key={vil} value={vil} />
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label htmlFor="rec-pt-ward" className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-0.5">
                      ওয়ার্ড নং (Ward No.)
                    </label>
                    <input
                      id="rec-pt-ward"
                      type="text"
                      list="bd-wards-list"
                      placeholder="যেমন: ওয়ার্ড-০৩"
                      value={patientForm.addressDetails?.ward || ''}
                      onChange={(e) => updatePatientAddressDetails({ ward: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                    />
                    <datalist id="bd-wards-list">
                      {BD_WARDS.map((w) => (
                        <option key={w} value={w} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div>
                  <label htmlFor="rec-pt-address" className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-0.5">
                    সম্পূর্ণ ঠিকানা (Full Address Preview / Editable)
                  </label>
                  <input
                    id="rec-pt-address"
                    type="text"
                    placeholder="উপরের ঘরগুলো সিলেক্ট করলে অটো ঠিকানা তৈরি হবে অথবা সরাসরি লিখুন"
                    value={patientForm.address}
                    onChange={(e) => setPatientForm({ ...patientForm, address: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>

            {/* Vitals Section */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <Scale className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                Physical Vitals &amp; Blood Pressure
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label htmlFor="rec-pt-weight" className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Weight (Kg)
                  </label>
                  <input
                    id="rec-pt-weight"
                    type="number"
                    step="0.1"
                    placeholder="e.g. 65"
                    value={patientForm.weight || ''}
                    onChange={(e) => handlePatientWeightChange(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="rec-pt-height" className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Height (cm)
                  </label>
                  <input
                    id="rec-pt-height"
                    type="number"
                    step="0.5"
                    placeholder="e.g. 170"
                    value={patientForm.height || ''}
                    onChange={(e) => handlePatientHeightChange(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="rec-pt-bmi" className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                    BMI (Auto)
                  </label>
                  <input
                    id="rec-pt-bmi"
                    type="text"
                    readOnly
                    placeholder="0 (Unwt)"
                    value={patientForm.bmi || ''}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-mono font-semibold text-slate-700 dark:text-slate-200"
                  />
                </div>
                <div>
                  <label htmlFor="rec-pt-bp" className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                    বিপি / BP (mmHg)
                  </label>
                  <input
                    id="rec-pt-bp"
                    type="text"
                    placeholder="e.g. 120/80"
                    value={patientForm.bp || ''}
                    onChange={(e) => setPatientForm({ ...patientForm, bp: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Clinical Checklist: আছে / নাই & হ্যাঁ / না */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <HeartPulse className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                ক্লিনিক্যাল হিস্ট্রি ও স্বাস্থ্য চেকলিস্ট (Checklist)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <ChecklistItemToggle
                  label="প্রেশার (High BP)"
                  value={patientForm.checklist?.pressure ?? 'নাই'}
                  onChange={(val) =>
                    setPatientForm({
                      ...patientForm,
                      checklist: { ...(patientForm.checklist ?? {}), pressure: val },
                    })
                  }
                />
                <ChecklistItemToggle
                  label="ডায়াবেটিস (Diabetes)"
                  value={patientForm.checklist?.diabetes ?? 'নাই'}
                  onChange={(val) =>
                    setPatientForm({
                      ...patientForm,
                      checklist: { ...(patientForm.checklist ?? {}), diabetes: val },
                    })
                  }
                />
                <ChecklistItemToggle
                  label="হার্টের সমস্যা (Heart)"
                  value={patientForm.checklist?.heart ?? 'নাই'}
                  onChange={(val) =>
                    setPatientForm({
                      ...patientForm,
                      checklist: { ...(patientForm.checklist ?? {}), heart: val },
                    })
                  }
                />
                <ChecklistItemToggle
                  label="হাঁপানী (Asthma)"
                  value={patientForm.checklist?.asthma ?? 'নাই'}
                  onChange={(val) =>
                    setPatientForm({
                      ...patientForm,
                      checklist: { ...(patientForm.checklist ?? {}), asthma: val },
                    })
                  }
                />
                <ChecklistItemToggle
                  label="গলাবুক জ্বলা (Acidity)"
                  value={patientForm.checklist?.acidity ?? 'নাই'}
                  onChange={(val) =>
                    setPatientForm({
                      ...patientForm,
                      checklist: { ...(patientForm.checklist ?? {}), acidity: val },
                    })
                  }
                />
                <ChecklistItemToggle
                  label="পূর্বে অপারেশন (Surgery)"
                  value={patientForm.checklist?.pastSurgery ?? 'নাই'}
                  onChange={(val) =>
                    setPatientForm({
                      ...patientForm,
                      checklist: { ...(patientForm.checklist ?? {}), pastSurgery: val },
                    })
                  }
                />
                <div className="sm:col-span-2">
                  <ChecklistItemToggle
                    label="ধুমপান করেন (Smoking)"
                    value={patientForm.checklist?.smoking ?? 'না'}
                    yesLabel="হ্যাঁ"
                    noLabel="না"
                    onChange={(val) =>
                      setPatientForm({
                        ...patientForm,
                        checklist: { ...(patientForm.checklist ?? {}), smoking: val },
                      })
                    }
                  />
                </div>
              </div>
            </div>

            {/* Clinical Findings & Problems */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="sm:col-span-2">
                  <label htmlFor="rec-pt-complaint" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    মুল সমস্যা (Chief Complaint)
                  </label>
                  <input
                    id="rec-pt-complaint"
                    type="text"
                    placeholder="e.g. Severe knee pain / Persistent fever"
                    value={patientForm.chiefComplaint || ''}
                    onChange={(e) => setPatientForm({ ...patientForm, chiefComplaint: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label htmlFor="rec-pt-inv" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Investigation Result
                  </label>
                  <input
                    id="rec-pt-inv"
                    type="text"
                    placeholder="e.g. X-Ray Left Knee normal"
                    value={patientForm.investigationResult || ''}
                    onChange={(e) => setPatientForm({ ...patientForm, investigationResult: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label htmlFor="rec-pt-advice" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Advice
                  </label>
                  <input
                    id="rec-pt-advice"
                    type="text"
                    placeholder="e.g. Rest, avoid heavy lifting"
                    value={patientForm.advice || ''}
                    onChange={(e) => setPatientForm({ ...patientForm, advice: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="rec-pt-other" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    অন্যান্য সমস্যা (Other Problems)
                  </label>
                  <input
                    id="rec-pt-other"
                    type="text"
                    placeholder="e.g. Allergy to penicillin / Acidity"
                    value={patientForm.otherProblems || ''}
                    onChange={(e) => setPatientForm({ ...patientForm, otherProblems: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>

            {patientError && (
              <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                {patientError}
              </p>
            )}
            {patientFeedback && (
              <div
                role="status"
                className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-2 flex flex-wrap items-center justify-between gap-2"
              >
                <span className="text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  {patientFeedback}
                </span>
                {lastSavedPatient && (
                  <button
                    type="button"
                    onClick={() => setPrintingPatient(lastSavedPatient)}
                    className="inline-flex items-center gap-1 rounded bg-sky-600 hover:bg-sky-500 px-2.5 py-1 text-[11px] font-semibold text-white whitespace-nowrap"
                  >
                    <Printer className="w-3 h-3" />
                    Print Registration Slip
                  </button>
                )}
              </div>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 dark:bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors"
            >
              <Plus className="w-4 h-4" />
              {editingPatientId ? 'Update Patient Profile' : 'Register & Generate Patient ID'}
            </button>
          </form>
        </section>
  );

  const appointmentFormCard = (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <CalendarCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  Doctor Appointment &amp; Visit Confirmation
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Select attending Doctor, confirm Out-Door visit &amp; collect visit fee (Doctor SL #{effectivePreviewSerial})
                </p>
              </div>

              {/* Operator / Cashier Identity Badge */}
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium border ${
                  canReceiveFeeAndConfirm
                    ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                    : 'border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                }`}
              >
                {canReceiveFeeAndConfirm ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                )}
                <span>
                  টাকা গ্রহণকারী (Cashier): <strong>{activeOperatorName}</strong>
                </span>
              </div>
            </div>

            {!canReceiveFeeAndConfirm && (
              <div className="p-3 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong>ফি গ্রহণ সীমাবদ্ধ:</strong> বর্তমান অপারেটরের রিসেপশন বা ক্যাশিয়ার পারমিশন নেই। শুধুমাত্র নির্ধারিত ক্যাশিয়ার আইডি থেকে ভিজিট ফি গ্রহণ ও কনফার্ম করা যাবে।
                </div>
              </div>
            )}

            <form onSubmit={handleCreateAppointmentSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                {/* Patient Search & Selection */}
                <div className="sm:col-span-5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="appt-patient-search" className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Patient Search &amp; Select *
                    </label>
                    {viewMode === 'appointments' && onSwitchToRegistration && (
                      <button
                        type="button"
                        onClick={onSwitchToRegistration}
                        className="text-[11px] font-semibold text-sky-700 dark:text-sky-400 hover:underline whitespace-nowrap"
                      >
                        + New Patient
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="appt-patient-search"
                      type="search"
                      placeholder="নাম, ম্যানুয়াল সিরিয়াল, ID বা মোবাইল..."
                      value={apptPatientSearch}
                      onChange={(e) => {
                        const q = e.target.value;
                        setApptPatientSearch(q);
                        const trimmed = q.trim().toLowerCase();
                        if (trimmed) {
                          const clean = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
                          const exact = patientsWithSerial.find(
                            (p) =>
                              p.patientId.toLowerCase() === trimmed ||
                              p.mobile.toLowerCase() === trimmed ||
                              (p.doctorSerialNo && String(p.doctorSerialNo) === clean)
                          );
                          if (exact) {
                            setSelectedPatientId(exact.patientId);
                          }
                        }
                      }}
                      className="w-full rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50/40 dark:bg-slate-950 pl-8 pr-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  {apptPatientSearch.trim() && (
                    <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 divide-y divide-slate-100 dark:divide-slate-800">
                      {apptSearchMatches.length === 0 ? (
                        <div className="px-2.5 py-2 text-[11px] text-slate-500">
                          কোনো রোগী পাওয়া যায়নি।
                        </div>
                      ) : (
                        apptSearchMatches.slice(0, 8).map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setSelectedPatientId(p.patientId);
                              setApptPatientSearch('');
                            }}
                            className={`w-full text-left px-2.5 py-1.5 text-xs hover:bg-sky-50 dark:hover:bg-sky-950/40 flex items-center justify-between gap-2 ${
                              p.patientId === selectedPatientId
                                ? 'bg-sky-50/80 dark:bg-sky-950/30 font-semibold'
                                : ''
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="truncate text-slate-900 dark:text-slate-100">
                                <span className="font-mono text-sky-700 dark:text-sky-400 mr-1">
                                  {p.patientId}
                                </span>
                                {p.name}
                              </div>
                              <div className="text-[10px] text-slate-500 truncate">
                                {[p.mobile, p.doctorName].filter(Boolean).join(' · ') || '—'}
                              </div>
                            </div>
                            {p.doctorSerialNo && (
                              <span className="shrink-0 rounded bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-300 px-1.5 py-0.5 font-mono text-[10px] font-bold">
                                মূল SL #{p.doctorSerialNo}
                              </span>
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  )}
                  <select
                    id="appt-patient"
                    aria-label="Patient ID"
                    value={selectedPatientId}
                    onChange={(e) => setSelectedPatientId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    {apptSearchMatches.length === 0 ? (
                      <option value="">
                        {patients.length === 0 ? 'Register a patient first' : 'No matching patient'}
                      </option>
                    ) : (
                      apptSearchMatches.map((p) => (
                        <option key={p.id} value={p.patientId}>
                          {p.patientId} — {p.name}
                          {p.doctorSerialNo ? ` (মূল SL #${p.doctorSerialNo})` : ''}
                          {p.mobile ? ` · ${p.mobile}` : ''}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                {/* Attending Doctor */}
                <div className="sm:col-span-7">
                  <label htmlFor="appt-doctor" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Attending Doctor (কনসালট্যান্ট ডাক্তার) *
                  </label>
                  <select
                    id="appt-doctor"
                    value={selectedDoctor?.id ?? ''}
                    onChange={(e) => handleDoctorSelect(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    {doctors.map((d: DoctorProfile) => (
                      <option key={d.id} value={d.id}>
                        {d.name} — {d.specialty} (Room {d.room})
                      </option>
                    ))}
                  </select>
                  {selectedDoctor && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                      {selectedDoctor.qualification} · New Fee: Tk {selectedDoctor.newVisitFee ?? 700} · Old Fee: Tk {selectedDoctor.oldVisitFee ?? 400}
                    </div>
                  )}
                </div>

                {/* 3-Month Rule Visit Type Toggle */}
                <div className="sm:col-span-4">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Visit Type (3-Mo Rule)
                    </label>
                    {visitEvaluation.lastVisitDate ? (
                      <span className="text-[10px] text-sky-700 dark:text-sky-400 font-mono">
                        Last: {visitEvaluation.lastVisitDate} ({visitEvaluation.daysAgo}d)
                      </span>
                    ) : (
                      <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-mono">
                        First visit
                      </span>
                    )}
                  </div>
                  <div className="flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-0.5">
                    <button
                      type="button"
                      onClick={() => handlePatientTypeChange('New')}
                      className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                        apptPatientType === 'New'
                          ? 'bg-slate-900 text-white dark:bg-sky-600'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      নতুন ({selectedDoctor?.newVisitFee ?? 700})
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePatientTypeChange('Old')}
                      className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                        apptPatientType === 'Old'
                          ? 'bg-slate-900 text-white dark:bg-sky-600'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      পুরাতন ({selectedDoctor?.oldVisitFee ?? 400})
                    </button>
                  </div>
                </div>

                {/* Visit Date */}
                <div className="sm:col-span-4">
                  <label htmlFor="appt-date" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Visit Date
                  </label>
                  <input
                    id="appt-date"
                    type="date"
                    value={apptDate}
                    onChange={(e) => setApptDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>

                {/* Manual / Main Doctor Serial */}
                <div className="sm:col-span-4">
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <label htmlFor="appt-serial" className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                      মূল সিরিয়াল (Doctor SL)
                    </label>
                    {selectedPatient?.doctorSerialNo ? (
                      <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                        Main #{selectedPatient.doctorSerialNo}
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-400">Auto #{nextPreviewSerial}</span>
                    )}
                  </div>
                  <input
                    id="appt-serial"
                    type="number"
                    min={1}
                    placeholder={`Auto (#${nextPreviewSerial})`}
                    value={apptManualSerial}
                    onChange={(e) => setApptManualSerial(e.target.value)}
                    className="w-full rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50/40 dark:bg-emerald-950/20 px-3 py-2 text-sm font-mono font-bold text-emerald-900 dark:text-emerald-300"
                  />
                </div>

                {/* Fees */}
                <div className="sm:col-span-4">
                  <label htmlFor="appt-fee" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Doctor Visit Fee (Tk)
                  </label>
                  <input
                    id="appt-fee"
                    type="number"
                    min={0}
                    value={apptVisitFee}
                    onChange={(e) => setApptVisitFee(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label htmlFor="appt-paid" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Paid Fee (Tk)
                  </label>
                  <input
                    id="appt-paid"
                    type="number"
                    min={0}
                    value={apptPaidFee}
                    onChange={(e) => setApptPaidFee(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label htmlFor="appt-occupation-input" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Occupation (পেশা)
                  </label>
                  <select
                    id="appt-occupation-input"
                    value={apptOccupation}
                    onChange={(e) => setApptOccupation(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="">-- পেশা সিলেক্ট করুন --</option>
                    {apptOccupation && !BANGLADESH_OCCUPATIONS.includes(apptOccupation) && (
                      <option value={apptOccupation}>{apptOccupation}</option>
                    )}
                    {BANGLADESH_OCCUPATIONS.map((occ) => (
                      <option key={occ} value={occ}>
                        {occ}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label htmlFor="appt-bp-input" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    বিপি / BP (mmHg)
                  </label>
                  <input
                    id="appt-bp-input"
                    type="text"
                    placeholder="e.g. 120/80"
                    value={apptBp}
                    onChange={(e) => setApptBp(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>

                {/* Vitals for this visit */}
                <div className="sm:col-span-3">
                  <label htmlFor="appt-wt" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Weight (Kg)
                  </label>
                  <input
                    id="appt-wt"
                    type="number"
                    step="0.1"
                    placeholder="e.g. 65"
                    value={apptWeight}
                    onChange={(e) => handleApptWeightChange(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor="appt-ht" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Height (cm)
                  </label>
                  <input
                    id="appt-ht"
                    type="number"
                    step="0.5"
                    placeholder="e.g. 170"
                    value={apptHeight}
                    onChange={(e) => handleApptHeightChange(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor="appt-bmi-preview" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    BMI
                  </label>
                  <input
                    id="appt-bmi-preview"
                    type="text"
                    readOnly
                    placeholder="0 (Unwt)"
                    value={apptBmi}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-3 py-2 text-sm font-mono font-semibold"
                  />
                </div>

                <div className="sm:col-span-12">
                  <label htmlFor="appt-complaint" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    মুল সমস্যা (Chief Complaint)
                  </label>
                  <input
                    id="appt-complaint"
                    type="text"
                    placeholder="e.g. Right knee pain / Trauma follow-up"
                    value={apptComplaint}
                    onChange={(e) => setApptComplaint(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label htmlFor="appt-inv-result" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Investigation Result
                  </label>
                  <input
                    id="appt-inv-result"
                    type="text"
                    placeholder="e.g. X-Ray normal"
                    value={apptInvestigationResult}
                    onChange={(e) => setApptInvestigationResult(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label htmlFor="appt-advice-input" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Advice
                  </label>
                  <input
                    id="appt-advice-input"
                    type="text"
                    placeholder="e.g. Rest &amp; Physiotherapy"
                    value={apptAdvice}
                    onChange={(e) => setApptAdvice(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label htmlFor="appt-other-problems" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    অন্যান্য সমস্যা
                  </label>
                  <input
                    id="appt-other-problems"
                    type="text"
                    placeholder="e.g. Gastric / Allergy"
                    value={apptOtherProblems}
                    onChange={(e) => setApptOtherProblems(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              {/* Checklist review for appointment */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  স্বাস্থ্য চেকলিস্ট (Checklist for Token &amp; Prescription)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <ChecklistItemToggle
                    label="প্রেশার"
                    value={apptChecklist.pressure ?? 'নাই'}
                    onChange={(val) => setApptChecklist({ ...apptChecklist, pressure: val })}
                  />
                  <ChecklistItemToggle
                    label="ডায়াবেটিস"
                    value={apptChecklist.diabetes ?? 'নাই'}
                    onChange={(val) => setApptChecklist({ ...apptChecklist, diabetes: val })}
                  />
                  <ChecklistItemToggle
                    label="হার্ট"
                    value={apptChecklist.heart ?? 'নাই'}
                    onChange={(val) => setApptChecklist({ ...apptChecklist, heart: val })}
                  />
                  <ChecklistItemToggle
                    label="হাঁপানী"
                    value={apptChecklist.asthma ?? 'নাই'}
                    onChange={(val) => setApptChecklist({ ...apptChecklist, asthma: val })}
                  />
                  <ChecklistItemToggle
                    label="গলাবুক জ্বলা"
                    value={apptChecklist.acidity ?? 'নাই'}
                    onChange={(val) => setApptChecklist({ ...apptChecklist, acidity: val })}
                  />
                  <ChecklistItemToggle
                    label="পূর্বে সার্জারি"
                    value={apptChecklist.pastSurgery ?? 'নাই'}
                    onChange={(val) => setApptChecklist({ ...apptChecklist, pastSurgery: val })}
                  />
                  <div className="col-span-2">
                    <ChecklistItemToggle
                      label="ধুমপান করেন"
                      value={apptChecklist.smoking ?? 'না'}
                      yesLabel="হ্যাঁ"
                      noLabel="না"
                      onChange={(val) => setApptChecklist({ ...apptChecklist, smoking: val })}
                    />
                  </div>
                </div>
              </div>

              {/* Serial Confirmation / Duplicate Signal */}
              {confirmedSerialConflict ? (
                <div
                  role="alert"
                  className="p-2.5 rounded-lg border border-red-300 dark:border-red-800 bg-red-50/80 dark:bg-red-950/30 text-xs font-medium text-red-800 dark:text-red-300 flex items-start gap-2"
                >
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>একটি সিরিয়াল একবারই কনফার্ম হবে:</strong> এই ডাক্তারের জন্য সিরিয়াল{' '}
                    <span className="font-mono font-bold">#{effectivePreviewSerial}</span> ইতিমধ্যেই{' '}
                    <strong>{confirmedSerialConflict.patientName}</strong> ({confirmedSerialConflict.patientId})-এর নামে কনফার্ম করা হয়েছে
                    {confirmedSerialConflict.confirmedAt
                      ? ` (${formatRegDateTime(confirmedSerialConflict.confirmedAt)})`
                      : ''}
                    ।
                  </div>
                </div>
              ) : activeSerialAppt &&
                selectedPatient &&
                activeSerialAppt.patientId === selectedPatient.patientId &&
                activeSerialAppt.status === 'Pending' ? (
                <div
                  role="status"
                  className="p-2.5 rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/30 text-xs font-medium text-sky-900 dark:text-sky-200 flex items-start gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                  <div>
                    সিরিয়াল <span className="font-mono font-bold">#{activeSerialAppt.serialNo}</span> এই রোগীর নামে Pending অবস্থায় আছে — নিচের বাটনে ক্লিক করলেই সরাসরি কনফার্ম হবে।
                  </div>
                </div>
              ) : activeSerialAppt ? (
                <div
                  role="alert"
                  className="p-2.5 rounded-lg border border-red-300 dark:border-red-800 bg-red-50/80 dark:bg-red-950/30 text-xs font-medium text-red-800 dark:text-red-300 flex items-start gap-2"
                >
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    সিরিয়াল <span className="font-mono font-bold">#{effectivePreviewSerial}</span> ইতিমধ্যেই{' '}
                    <strong>{activeSerialAppt.patientName}</strong> ({activeSerialAppt.patientId})-এর জন্য নেওয়া হয়েছে।
                  </div>
                </div>
              ) : apptOtherRegConflict ? (
                <div
                  role="alert"
                  className="p-2.5 rounded-lg border border-red-300 dark:border-red-800 bg-red-50/80 dark:bg-red-950/30 text-xs font-medium text-red-800 dark:text-red-300 flex items-start gap-2"
                >
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    এই ম্যানুয়াল সিরিয়াল <span className="font-mono font-bold">#{effectivePreviewSerial}</span> ইতিমধ্যেই আউটডোরে{' '}
                    <strong>{apptOtherRegConflict.name}</strong> ({apptOtherRegConflict.patientId})-কে দেওয়া হয়েছে।
                  </div>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={apptConfirmNow}
                    disabled={!canReceiveFeeAndConfirm}
                    onChange={(e) => setApptConfirmNow(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700"
                  />
                  Confirm Doctor visit &amp; collect visit fee immediately (টাকা গ্রহণকারী: {activeOperatorName})
                </label>

                <button
                  type="submit"
                  disabled={
                    Boolean(confirmedSerialConflict) ||
                    Boolean(
                      activeSerialAppt &&
                        (!selectedPatient || activeSerialAppt.patientId !== selectedPatient.patientId)
                    ) ||
                    Boolean(apptOtherRegConflict)
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white transition-colors ${
                    confirmedSerialConflict ||
                    (activeSerialAppt &&
                      (!selectedPatient || activeSerialAppt.patientId !== selectedPatient.patientId)) ||
                    apptOtherRegConflict
                      ? 'bg-slate-400 cursor-not-allowed'
                      : apptConfirmNow
                      ? canReceiveFeeAndConfirm
                        ? 'bg-emerald-700 hover:bg-emerald-600'
                        : 'bg-slate-400 cursor-not-allowed'
                      : 'bg-sky-700 hover:bg-sky-600'
                  }`}
                >
                  <CalendarCheck className="w-4 h-4" />
                  {confirmedSerialConflict
                    ? `SL #${effectivePreviewSerial} Already Confirmed`
                    : activeSerialAppt &&
                      selectedPatient &&
                      activeSerialAppt.patientId === selectedPatient.patientId &&
                      activeSerialAppt.status === 'Pending'
                    ? `Confirm Existing Pending SL #${activeSerialAppt.serialNo} (${formatTk(Number(apptPaidFee || apptVisitFee || 0))})`
                    : apptConfirmNow
                    ? `Book & Confirm Visit (${formatTk(Number(apptPaidFee || apptVisitFee || 0))})`
                    : 'Book Pending Visit'}
                </button>
              </div>

              {apptError && (
                <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                  {apptError}
                </p>
              )}
              {apptFeedback && (
                <p role="status" className="text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {apptFeedback}
                </p>
              )}
            </form>
          </div>
  );

  const patientTimelineCard = selectedPatient && timeline ? (
            <div className="rounded-xl border border-sky-200 dark:border-sky-900 bg-sky-50/50 dark:bg-sky-950/20 p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-sky-100 text-sky-900 dark:bg-sky-900 dark:text-sky-200">
                      {selectedPatient.patientId}
                    </span>
                    <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                      {selectedPatient.name}
                    </h3>
                    {selectedPatient.doctorName && (
                      <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-300">
                        <Stethoscope className="w-3 h-3" />
                        {selectedPatient.doctorName}
                        {selectedPatient.doctorSerialNo ? ` · মূল SL #${selectedPatient.doctorSerialNo}` : ''}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                    {formatPatientAgeDisplay(selectedPatient)}
                    {selectedPatient.sex ? ` · ${selectedPatient.sex}` : ''}
                    {selectedPatient.visitType ? ` · ${selectedPatient.visitType === 'Old' ? 'পুরাতন (Old)' : 'নতুন (New)'}` : ''}
                    {selectedPatient.occupation ? ` · পেশা: ${selectedPatient.occupation}` : ''}
                    {selectedPatient.mobile ? ` · ${selectedPatient.mobile}` : ''}
                    {selectedPatient.address ? ` · ${selectedPatient.address}` : ''}
                  </p>
                  {(selectedPatient.weight || selectedPatient.bp) && (
                    <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                      Vitals: {selectedPatient.weight ? `Wt: ${selectedPatient.weight}kg` : ''}
                      {selectedPatient.height ? ` · Ht: ${selectedPatient.height}cm` : ''}
                      {selectedPatient.bmi ? ` · BMI: ${selectedPatient.bmi}` : ''}
                      {selectedPatient.bp ? ` · BP: ${selectedPatient.bp}` : ''}
                    </p>
                  )}
                </div>

                <div className="text-xs text-slate-600 dark:text-slate-300 font-mono">
                  Visits: {timeline.appointments.length} · Rx: {timeline.prescriptions.length} · Memos:{' '}
                  {timeline.memos.length} · Pharmacy: {timeline.pharmacySales.length} · Discharge:{' '}
                  {timeline.discharges.length}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {viewMode === 'registration' && onSwitchToAppointments && (
                  <button
                    type="button"
                    onClick={() => onSwitchToAppointments(selectedPatient.patientId)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <CalendarCheck className="w-3.5 h-3.5" />
                    Doctor Appointment &amp; Visit
                  </button>
                )}
                {canAccessDept('doctors') && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenPatientInDepartment(selectedPatient.patientId, 'doctors', {
                        doctorId:
                          timeline.appointments[0]?.doctorId || selectedPatient.doctorId || selectedDoctor?.id,
                        appointmentId: timeline.appointments[0]?.id,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Stethoscope className="w-3.5 h-3.5 text-sky-600" />
                    Write Doctor Rx
                  </button>
                )}
                {canAccessDept('diagnostic') && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenPatientInDepartment(selectedPatient.patientId, 'diagnostic', {
                        doctorId:
                          timeline.appointments[0]?.doctorId || selectedPatient.doctorId || selectedDoctor?.id,
                        memoType: 'Diagnostic',
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <FilePlus2 className="w-3.5 h-3.5 text-amber-600" />
                    Diagnostic Memo
                  </button>
                )}
                {canAccessDept('hospital') && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenPatientInDepartment(selectedPatient.patientId, 'hospital', {
                        doctorId:
                          timeline.appointments[0]?.doctorId || selectedPatient.doctorId || selectedDoctor?.id,
                        memoType: 'Hospital',
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <ClipboardList className="w-3.5 h-3.5 text-indigo-600" />
                    Hospital Memo
                  </button>
                )}
                {canAccessDept('pharmacy') && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenPatientInDepartment(selectedPatient.patientId, 'pharmacy', {
                        doctorId:
                          timeline.appointments[0]?.doctorId || selectedPatient.doctorId || selectedDoctor?.id,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Pill className="w-3.5 h-3.5 text-emerald-600" />
                    Pharmacy Sale
                  </button>
                )}
                {canAccessDept('hospital') && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenPatientInDepartment(selectedPatient.patientId, 'hospital', {
                        doctorId:
                          timeline.appointments[0]?.doctorId || selectedPatient.doctorId || selectedDoctor?.id,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Discharge Certificate
                  </button>
                )}
              </div>
            </div>
  ) : null;

  const appointmentQueueSection = (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Doctor Appointment Queue ({filteredAppointments.length})
              </h3>
              <p className="text-[11px] text-slate-500">
                Live queue with fee collection, Cashier ID tracking &amp; printable tokens
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-52">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  id="queue-search"
                  type="search"
                  aria-label="Search appointment queue"
                  placeholder="নাম, সিরিয়াল, ID, মোবাইল..."
                  value={queueSearch}
                  onChange={(e) => setQueueSearch(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-2.5 py-1 text-xs"
                />
              </div>
              <label htmlFor="queue-date-filter" className="text-xs text-slate-500">
                Date:
              </label>
              <input
                id="queue-date-filter"
                type="date"
                value={visitDateFilter}
                onChange={(e) => setVisitDateFilter(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 text-xs font-mono"
              />
              {visitDateFilter && (
                <button
                  type="button"
                  onClick={() => setVisitDateFilter('')}
                  className="text-xs text-sky-700 dark:text-sky-400 hover:underline"
                >
                  All Dates
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 font-semibold text-slate-600 dark:text-slate-400">
                  <th className="py-2 px-2.5">SL</th>
                  <th className="py-2 px-2.5">Patient ID &amp; Name</th>
                  <th className="py-2 px-2.5">Doctor &amp; Room</th>
                  <th className="py-2 px-2.5 text-right">Fee (Paid/Total)</th>
                  <th className="py-2 px-2.5">টাকা গ্রহণকারী (Cashier)</th>
                  <th className="py-2 px-2.5 whitespace-nowrap">Confirm Time</th>
                  <th className="py-2 px-2.5">Status</th>
                  <th className="py-2 px-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredAppointments.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-slate-500">
                      No Doctor visits booked for this filter.
                    </td>
                  </tr>
                ) : (
                  filteredAppointments.map((appt) => {
                    const serialAlreadyConfirmed =
                      appt.status === 'Pending' &&
                      Boolean(
                        findConfirmedAppointmentForSerial(
                          appointments,
                          appt.doctorId,
                          appt.date,
                          appt.serialNo,
                          appt.id
                        )
                      );
                    return (
                    <tr key={appt.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2 px-2.5 font-mono font-bold text-slate-900 dark:text-slate-100">
                        #{appt.serialNo}
                      </td>
                      <td className="py-2 px-2.5">
                        <button
                          type="button"
                          onClick={() => setSelectedPatientId(appt.patientId)}
                          className="text-left hover:underline"
                        >
                          <div className="font-mono font-semibold text-sky-700 dark:text-sky-400">
                            {appt.patientId}
                          </div>
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {appt.patientName}
                          </div>
                          {appt.patientMobile && (
                            <div className="font-mono text-[10px] text-slate-500">
                              {appt.patientMobile}
                            </div>
                          )}
                        </button>
                      </td>
                      <td className="py-2 px-2.5">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {appt.doctorName}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {formatDisplayDate(appt.date)} · Room {appt.room || '—'} · {appt.patientType === 'Old' ? 'পুরাতন' : 'নতুন'}
                        </div>
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                        {formatNumber(appt.paidFee)}/{formatNumber(appt.visitFee)} Tk
                      </td>
                      <td className="py-2 px-2.5">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {appt.collectedBy || appt.confirmedBy || (appt.status === 'Confirmed' ? 'Confirmed' : 'Pending')}
                        </span>
                      </td>
                      <td className="py-2 px-2.5 whitespace-nowrap">
                        {appt.confirmedAt ? (
                          <div>
                            <div className="font-mono text-[11px] font-medium text-slate-800 dark:text-slate-200">
                              {formatRegDateTime(appt.confirmedAt)}
                            </div>
                            {appt.confirmedBy && (
                              <div className="text-[10px] text-slate-500">
                                By: {appt.confirmedBy}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-amber-700 dark:text-amber-400">
                            Pending
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-2.5">
                        <span
                          className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                            appt.status === 'Confirmed' || appt.status === 'Completed'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                          }`}
                        >
                          {appt.status}
                        </span>
                      </td>
                      <td className="py-2 px-2.5 text-right space-x-1 whitespace-nowrap">
                        {appt.status === 'Pending' && (
                          <button
                            type="button"
                            disabled={!canReceiveFeeAndConfirm || serialAlreadyConfirmed}
                            onClick={() => {
                              if (!canReceiveFeeAndConfirm) {
                                alert(`শুধুমাত্র ক্যাশিয়ার বা রিসেপশন পারমিশনপ্রাপ্ত অপারেটর টাকা গ্রহণ ও ভিজিট কনফার্ম করতে পারবে। Signed in: ${activeOperatorName}`);
                                return;
                              }
                              if (serialAlreadyConfirmed) return;
                              onConfirmVisit(appt.id);
                            }}
                            className={`rounded px-2 py-1 text-[11px] font-semibold text-white ${
                              canReceiveFeeAndConfirm && !serialAlreadyConfirmed
                                ? 'bg-emerald-700 hover:bg-emerald-600'
                                : 'bg-slate-400 cursor-not-allowed opacity-60'
                            }`}
                            title={
                              serialAlreadyConfirmed
                                ? `সিরিয়াল #${appt.serialNo} ইতিমধ্যেই কনফার্ম করা হয়েছে`
                                : canReceiveFeeAndConfirm
                                ? `Collect fee as ${activeOperatorName}`
                                : 'Receptionist / Cashier permission required'
                            }
                          >
                            {serialAlreadyConfirmed ? 'সিরিয়াল কনফার্মড' : 'টাকা নিন ও কনফার্ম'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setPrintingAppt(appt)}
                          className="rounded bg-sky-600 hover:bg-sky-500 px-2 py-1 text-[11px] font-semibold text-white inline-flex items-center gap-1"
                        >
                          <Printer className="w-3 h-3" />
                          Print Slip
                        </button>
                        {canAccessDept('doctors') && (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPatientInDepartment(appt.patientId, 'doctors', {
                                doctorId: appt.doctorId,
                                appointmentId: appt.id,
                              })
                            }
                            className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            Open Rx
                          </button>
                        )}
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
  );

  const registeredPatientsSection = (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Registered Patients ({patients.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Serial number, registered date &amp; time, full info &amp; barcode slip print
              </p>
            </div>
            <div className="relative w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                aria-label="Search registered patients"
                placeholder="Search SL, ID, name, mobile"
                value={patientSearch}
                onChange={(e) => setPatientSearch(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-2.5 py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="max-h-[540px] overflow-auto border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10">
                <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 font-semibold text-slate-600 dark:text-slate-400">
                  <th className="py-2 px-2.5 whitespace-nowrap">SL</th>
                  <th className="py-2 px-2.5">Patient ID &amp; Details</th>
                  <th className="py-2 px-2.5 whitespace-nowrap">Registered Time</th>
                  <th className="py-2 px-2.5 text-right whitespace-nowrap">Slip / Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredPatients.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-5 text-center text-slate-500">
                      No patients registered yet.
                    </td>
                  </tr>
                ) : (
                  filteredPatients.map((pat) => {
                    const isSelected = pat.patientId === selectedPatientId;
                    return (
                      <tr
                        key={pat.id}
                        className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                          isSelected ? 'bg-sky-50/70 dark:bg-sky-950/30' : ''
                        }`}
                      >
                        <td className="py-2.5 px-2.5 font-mono whitespace-nowrap align-top space-y-1">
                          <div className="font-bold text-slate-900 dark:text-slate-100">
                            #{pat.serialNo}
                          </div>
                          {pat.doctorSerialNo && (
                            <div className="inline-block rounded bg-emerald-100 text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-300 px-1.5 py-0.5 text-[10px] font-bold">
                              মূল SL #{pat.doctorSerialNo}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-2.5 align-top">
                          <button
                            type="button"
                            onClick={() => setSelectedPatientId(pat.patientId)}
                            className="text-left group"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-xs font-bold text-sky-700 dark:text-sky-400 group-hover:underline">
                                {pat.patientId}
                              </span>
                              <span className="font-semibold text-slate-900 dark:text-slate-100">
                                {pat.name}
                              </span>
                              {pat.bloodGroup && (
                                <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                                  {pat.bloodGroup}
                                </span>
                              )}
                              {pat.visitType && (
                                <span
                                  className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                                    pat.visitType === 'Old'
                                      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                                      : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  }`}
                                >
                                  {pat.visitType === 'Old' ? 'পুরাতন' : 'নতুন'}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {[
                                formatPatientAgeDisplay(pat) !== '—' ? formatPatientAgeDisplay(pat) : '',
                                pat.sex,
                                pat.occupation ? `পেশা: ${pat.occupation}` : '',
                                pat.mobile,
                                pat.address,
                              ]
                                .filter(Boolean)
                                .join(' · ') || '—'}
                            </div>
                            {pat.previousPrescriptionDate && (
                              <div className="text-[10px] text-amber-700 dark:text-amber-400 mt-0.5 font-mono">
                                Prev Rx: {formatDisplayDate(pat.previousPrescriptionDate)}
                              </div>
                            )}
                            {pat.doctorName && (
                              <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5 flex items-center gap-1">
                                <Stethoscope className="w-3 h-3 shrink-0" />
                                <span>{pat.doctorName}</span>
                              </div>
                            )}
                            {(pat.bp || pat.weight || pat.chiefComplaint) && (
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {[
                                  pat.bp ? `BP: ${pat.bp}` : '',
                                  pat.weight ? `Wt: ${pat.weight}kg` : '',
                                  pat.chiefComplaint ? `C/C: ${pat.chiefComplaint}` : '',
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </div>
                            )}
                          </button>
                        </td>
                        <td className="py-2.5 px-2.5 align-top whitespace-nowrap">
                          <div className="font-mono text-[11px] font-medium text-slate-800 dark:text-slate-200">
                            {formatRegDateTime(pat.registeredAt)}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            By: {pat.registeredBy || activeOperatorName}
                          </div>
                        </td>
                        <td className="py-2.5 px-2.5 align-top text-right whitespace-nowrap space-x-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPatientId(pat.patientId);
                              setPrintingPatient(pat);
                            }}
                            className="inline-flex items-center gap-1 rounded bg-sky-600 hover:bg-sky-500 px-2.5 py-1 text-[11px] font-semibold text-white"
                          >
                            <Printer className="w-3 h-3" />
                            Print Slip
                          </button>
                          {isDefaultAdmin && (
                            <button
                              type="button"
                              onClick={() => startEditPatient(pat)}
                              aria-label={`Edit patient ${pat.name}`}
                              className="inline-flex items-center p-1.5 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 align-middle"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
  );

  return (
    <div className="space-y-6">
      <div className={printingAppt || printingPatient ? 'no-print space-y-6' : 'space-y-6'}>
      {viewMode === 'registration' ? (
        <div className="space-y-5">
          {/* Two Out-Door Categories Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Out-Door Categories:
            </div>
            <div className="inline-flex flex-wrap rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-1 gap-1">
              <button
                type="button"
                onClick={() => setRegCategory('both')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  regCategory === 'both'
                    ? 'bg-slate-900 text-white dark:bg-sky-600'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Both Categories
              </button>
              <button
                type="button"
                onClick={() => setRegCategory('register')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  regCategory === 'register'
                    ? 'bg-slate-900 text-white dark:bg-sky-600'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Out-Door Patient Registration
              </button>
              <button
                type="button"
                onClick={() => setRegCategory('list')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  regCategory === 'list'
                    ? 'bg-slate-900 text-white dark:bg-sky-600'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Registered Patients ({patients.length})
              </button>
            </div>
          </div>

          {regCategory === 'both' ? (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div className="xl:col-span-5">{patientRegistrationSection}</div>
              <div className="xl:col-span-7 space-y-5">
                {registeredPatientsSection}
                {patientTimelineCard}
              </div>
            </div>
          ) : regCategory === 'register' ? (
            <div className="max-w-3xl">{patientRegistrationSection}</div>
          ) : (
            <div className="space-y-5">
              {registeredPatientsSection}
              {patientTimelineCard}
            </div>
          )}
        </div>
      ) : viewMode === 'appointments' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-5">{appointmentFormCard}</div>
          <div className="xl:col-span-7 space-y-5">
            {appointmentQueueSection}
            {patientTimelineCard}
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-5">{patientRegistrationSection}</div>
            <div className="xl:col-span-7 space-y-5">
              {appointmentFormCard}
              {patientTimelineCard}
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-7">{appointmentQueueSection}</div>
            <div className="xl:col-span-5">{registeredPatientsSection}</div>
          </div>
        </>
      )}
      </div>

      {/* Out-Door Printable Slip / Token Modal matching user's exact specification */}
      {printingAppt && (() => {
        const pat = patients.find((p) => p.patientId === printingAppt.patientId);
        const doc = doctors.find((d) => d.id === printingAppt.doctorId);
        const chk = printingAppt.checklist ?? pat?.checklist ?? {
          pressure: 'নাই',
          diabetes: 'নাই',
          heart: 'নাই',
          asthma: 'নাই',
          acidity: 'নাই',
          pastSurgery: 'নাই',
          smoking: 'না',
        };

        const occupation = printingAppt.occupation || pat?.occupation || '';
        const weight = printingAppt.weight || pat?.weight || '';
        const height = printingAppt.height || pat?.height || '';
        const bmi = printingAppt.bmi || pat?.bmi || '';
        const bp = printingAppt.bp || pat?.bp || '';
        const chiefComplaint = printingAppt.chiefComplaint || pat?.chiefComplaint || '';
        const investigationResult = printingAppt.investigationResult || pat?.investigationResult || '';
        const advice = printingAppt.advice || pat?.advice || '';
        const otherProblems = printingAppt.otherProblems || pat?.otherProblems || '';
        const printedBy = printingAppt.collectedBy || printingAppt.confirmedBy || activeOperatorName;
        const printingTime = formatSlipPrintTime();

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 overflow-y-auto print:static print:inset-auto print:bg-white print:p-0 print:block print:overflow-visible">
            <div className="bg-white text-slate-900 rounded-xl max-w-2xl w-full p-6 shadow-2xl space-y-4 print:shadow-none print:p-0 print:max-w-none">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 no-print">
                <div className="flex items-center gap-2">
                  <Printer className="w-4 h-4 text-sky-600" />
                  <h3 className="font-display font-bold text-slate-900">
                    Out-Door Patient Registration &amp; Visit Token
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print / PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintingAppt(null)}
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Printable Slip Content */}
              <div className="p-5 border-2 border-slate-900 rounded-lg space-y-3 font-sans text-xs bg-white text-slate-900 print:border-none print:p-0">
                {/* Header */}
                <div className="flex items-start justify-between border-b-2 border-slate-900 pb-3">
                  <div>
                    <h1 className="text-lg font-bold text-slate-900 tracking-tight">
                      {settings.clinicName}
                    </h1>
                    <p className="text-[11px] text-slate-700">
                      {settings.subtitle} · {settings.address}
                    </p>
                    <p className="text-[10px] text-slate-600">Mobile: {settings.phone}</p>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-base font-extrabold bg-slate-900 text-white px-3 py-1 rounded">
                      SL : {printingAppt.serialNo}
                    </div>
                    <div className="font-mono text-[11px] font-semibold text-slate-700 mt-1">
                      Recipet No - {printingAppt.appointmentNo}
                    </div>
                  </div>
                </div>

                {/* Barcode */}
                <BarcodeSvg value={printingAppt.appointmentNo || printingAppt.patientId} />

                {/* Patient Info Block */}
                <div className="bg-slate-50 border border-slate-200 rounded p-2.5 space-y-1.5 text-xs">
                  <div className="font-bold text-slate-900 flex items-center justify-between border-b border-slate-200 pb-1">
                    <span>P ID: <span className="font-mono text-sky-800">{printingAppt.patientId}</span> Patient Info</span>
                    <span className="font-mono text-[11px] text-slate-600">Date : {formatSlipDate(printingAppt.date)}</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1 pt-0.5">
                    <div>
                      <span className="font-semibold text-slate-700">Patient:</span>{' '}
                      <span className="font-bold text-slate-900">{printingAppt.patientName}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700">Sex :</span>{' '}
                      <span>{pat?.sex || '—'}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700">Age:</span>{' '}
                      <span className="font-mono">{pat ? formatPatientAgeDisplay(pat) : '—'}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700">Address :</span>{' '}
                      <span>{pat?.address || '—'}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700">Mobile :</span>{' '}
                      <span className="font-mono">{printingAppt.patientMobile || pat?.mobile || '—'}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700">Occupation :</span>{' '}
                      <span>{occupation || '—'}</span>
                    </div>
                  </div>

                  {/* Vitals row */}
                  <div className="pt-1 border-t border-slate-200 font-mono text-[11px] text-slate-800 flex flex-wrap items-center gap-x-4">
                    <span>Weight : <strong>{weight || '0'} Kg</strong></span>
                    <span>Height : <strong>{height || '—'} cm</strong></span>
                    <span>BMI : <strong>{bmi || '0 (Normal)'}</strong></span>
                    <span>বিপিঃ <strong>{bp || '—'}</strong></span>
                  </div>
                </div>

                {/* Attending Doctor */}
                <div className="border border-slate-300 rounded p-2.5 flex items-center justify-between bg-white">
                  <div>
                    <div className="font-bold text-sm text-slate-900">
                      {printingAppt.doctorName}
                    </div>
                    <div className="text-[11px] text-slate-600">
                      {doc?.qualification || 'MBBS, BCS (HEALTH), MPH, Specialist'} · {doc?.specialty || 'General'} (Room {printingAppt.room})
                    </div>
                  </div>
                  <div className="px-3 py-1 rounded bg-slate-900 text-white font-bold text-xs uppercase tracking-wider">
                    {printingAppt.patientType === 'Old' ? 'পুরাতন (Old)' : 'নতুন (New)'}
                  </div>
                </div>

                {/* Clinical Findings */}
                <div className="space-y-1.5 text-xs text-slate-900 pt-1">
                  <div className="border-b border-slate-200 pb-1">
                    <span className="font-bold">মুল সমস্যা :</span>{' '}
                    <span>{chiefComplaint || '____________________________________________________'}</span>
                  </div>
                  <div className="border-b border-slate-200 pb-1">
                    <span className="font-bold">Investigation Result :</span>{' '}
                    <span>{investigationResult || '____________________________________________________'}</span>
                  </div>
                  <div className="border-b border-slate-200 pb-1">
                    <span className="font-bold">Advice :</span>{' '}
                    <span>{advice || '____________________________________________________'}</span>
                  </div>
                  <div className="border-b border-slate-200 pb-1 flex flex-wrap items-center justify-between">
                    <div>
                      <span className="font-bold">বিপিঃ</span> <span>{bp || '_______________'}</span>
                    </div>
                    <div>
                      <span className="font-bold">অন্যান্য সমস্যা :</span>{' '}
                      <span>{otherProblems || '_____________________'}</span>
                    </div>
                  </div>

                  {/* Checklist Bengali string matching user's exact specification */}
                  <div className="p-2 bg-slate-50 border border-slate-200 rounded text-[11px] leading-relaxed text-slate-800">
                    <div className="font-bold text-[11px] text-slate-900 mb-0.5">স্বাস্থ্য হিস্ট্রি চেকলিস্ট:</div>
                    <div>
                      প্রেশার : <strong>{chk.pressure ?? 'নাই'}</strong>। ডায়াবেটিস : <strong>{chk.diabetes ?? 'নাই'}</strong>। হার্টের সমস্যাঃ <strong>{chk.heart ?? 'নাই'}</strong>। হাঁপানীঃ <strong>{chk.asthma ?? 'নাই'}</strong>। গলাবুক জ্বলাঃ <strong>{chk.acidity ?? 'নাই'}</strong>। পূর্বে কোন অপারেশন আছে কিনাঃ <strong>{chk.pastSurgery ?? 'নাই'}</strong>। ধুমপান করেনঃ <strong>{chk.smoking ?? 'না'}</strong>।
                    </div>
                  </div>
                </div>

                {/* Payment & Cashier Details */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-700 pt-2 border-t border-slate-300">
                  <div>
                    Visit Fee: <strong>{formatTk(printingAppt.visitFee)}</strong> · Paid: <strong>{formatTk(printingAppt.paidFee)}</strong>
                  </div>
                  <div className="font-semibold text-emerald-800">
                    টাকা গ্রহণকারী (Cashier): {printedBy}
                  </div>
                </div>

                {/* Footer */}
                <div className="pt-3 border-t-2 border-slate-900 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-600 font-mono">
                  <span>Printed By: {printedBy}</span>
                  <span>
                    Confirm Time:{' '}
                    {printingAppt.confirmedAt ? formatRegDateTime(printingAppt.confirmedAt) : 'Pending'}
                  </span>
                  <span>Printing Time: {printingTime}</span>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Registered Patient Slip Modal (All Info + Barcode) */}
      {printingPatient && (() => {
        const pat = printingPatient;
        const chk = pat.checklist ?? {
          pressure: 'নাই',
          diabetes: 'নাই',
          heart: 'নাই',
          asthma: 'নাই',
          acidity: 'নাই',
          pastSurgery: 'নাই',
          smoking: 'না',
        };
        const patSerial =
          pat.serialNo ??
          patientsWithSerial.find((item) => item.patientId === pat.patientId)?.serialNo ??
          1;
        const regTime = formatRegDateTime(pat.registeredAt);
        const printingTime = formatSlipPrintTime();

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 overflow-y-auto print:static print:inset-auto print:bg-white print:p-0 print:block print:overflow-visible">
            <div className="bg-white text-slate-900 rounded-xl max-w-2xl w-full p-6 shadow-2xl space-y-4 print:shadow-none print:p-0 print:max-w-none">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 no-print">
                <div className="flex items-center gap-2">
                  <Printer className="w-4 h-4 text-sky-600" />
                  <h3 className="font-display font-bold text-slate-900">
                    Out-Door Patient Registration Slip (With Barcode)
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print / PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintingPatient(null)}
                    aria-label="Close registration slip"
                    className="p-1 rounded-lg text-slate-400 hover:text-slate-700 transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Printable Registration Slip Content */}
              <div className="p-5 border-2 border-slate-900 rounded-lg space-y-3 font-sans text-xs bg-white text-slate-900 print:border-none print:p-0">
                {/* Clinic & Serial Header */}
                <div className="flex items-start justify-between border-b-2 border-slate-900 pb-3">
                  <div>
                    <h1 className="text-lg font-bold text-slate-900 tracking-tight">
                      {settings.clinicName}
                    </h1>
                    <p className="text-[11px] text-slate-700">
                      {settings.subtitle} · {settings.address}
                    </p>
                    <p className="text-[10px] text-slate-600">Mobile: {settings.phone}</p>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-base font-extrabold bg-slate-900 text-white px-3 py-1 rounded">
                      {pat.doctorSerialNo ? `মূল SL : ${pat.doctorSerialNo}` : `SL : ${patSerial}`}
                    </div>
                    <div className="font-mono text-[11px] font-bold text-sky-900 mt-1">
                      P ID : {pat.patientId}
                    </div>
                    {pat.doctorSerialNo && (
                      <div className="font-mono text-[10px] text-slate-600">
                        List SL : #{patSerial}
                      </div>
                    )}
                  </div>
                </div>

                {/* Barcode */}
                <BarcodeSvg value={pat.patientId} />

                {/* Registration Metadata */}
                <div className="bg-slate-50 border border-slate-200 rounded p-2.5 space-y-1.5 text-xs">
                  <div className="font-bold text-slate-900 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-1">
                    <span>
                      Out-Door Registration · List SL #{patSerial}
                      {pat.doctorSerialNo ? ` · মূল সিরিয়াল #${pat.doctorSerialNo}` : ''} ·{' '}
                      <span className="font-mono text-sky-800">{pat.patientId}</span>
                    </span>
                    <span className="font-mono text-[11px] text-slate-700">
                      Registered: {regTime}
                    </span>
                  </div>

                  {/* Personal Information */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1.5 pt-1">
                    <div>
                      <span className="font-semibold text-slate-700">Patient:</span>{' '}
                      <span className="font-bold text-slate-900">{pat.name}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700">Sex :</span>{' '}
                      <span>{pat.sex || '—'}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700">Age :</span>{' '}
                      <span className="font-mono">
                        {formatPatientAgeDisplay(pat)}
                      </span>
                      {pat.dateOfBirth && (
                        <span className="ml-1 font-mono text-[10px] text-slate-500">
                          (DOB: {pat.dateOfBirth})
                        </span>
                      )}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700">Blood Group :</span>{' '}
                      <span className="font-mono font-semibold">{pat.bloodGroup || '—'}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700">Occupation :</span>{' '}
                      <span>{pat.occupation || '—'}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700">Visit Status :</span>{' '}
                      <span className="font-semibold">
                        {pat.visitType === 'Old' ? 'পুরাতন (Old)' : 'নতুন (New)'}
                      </span>
                      {pat.previousPrescriptionDate && (
                        <span className="ml-1 font-mono text-[10px] text-slate-500">
                          (Rx: {pat.previousPrescriptionDate})
                        </span>
                      )}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700">Guardian :</span>{' '}
                      <span>{pat.guardianName || '—'}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-700">Mobile :</span>{' '}
                      <span className="font-mono">{pat.mobile || '—'}</span>
                    </div>
                    <div className="col-span-2 sm:col-span-3">
                      <span className="font-semibold text-slate-700">Address :</span>{' '}
                      <span>{pat.address || '—'}</span>
                    </div>
                  </div>

                  {/* Vitals Row */}
                  <div className="pt-1.5 border-t border-slate-200 font-mono text-[11px] text-slate-800 flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span>
                      Weight : <strong>{pat.weight ? `${pat.weight} Kg` : '—'}</strong>
                    </span>
                    <span>
                      Height : <strong>{pat.height ? `${pat.height} cm` : '—'}</strong>
                    </span>
                    <span>
                      BMI : <strong>{pat.bmi || '—'}</strong>
                    </span>
                    <span>
                      বিপিঃ <strong>{pat.bp || '—'}</strong>
                    </span>
                  </div>
                </div>

                {/* Selected Attending Doctor */}
                {(pat.doctorName || pat.doctorId) && (() => {
                  const slipDoc = doctors.find((d) => d.id === pat.doctorId);
                  return (
                    <div className="border border-slate-300 rounded p-2.5 flex items-center justify-between gap-2 bg-white">
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                          কোন ডাক্তার দেখাবেন (Attending Doctor)
                        </div>
                        <div className="font-bold text-sm text-slate-900">
                          {pat.doctorName || slipDoc?.name}
                        </div>
                        {slipDoc && (
                          <div className="text-[11px] text-slate-600">
                            {slipDoc.qualification} · {slipDoc.specialty} (Room {slipDoc.room})
                          </div>
                        )}
                      </div>
                      {pat.doctorSerialNo && (
                        <div className="px-3 py-1 rounded bg-slate-900 text-white font-mono font-bold text-xs whitespace-nowrap">
                          মূল SL : #{pat.doctorSerialNo}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Clinical Findings */}
                <div className="space-y-1.5 text-xs text-slate-900 pt-1">
                  <div className="border-b border-slate-200 pb-1">
                    <span className="font-bold">মুল সমস্যা (Chief Complaint) :</span>{' '}
                    <span>{pat.chiefComplaint || '—'}</span>
                  </div>
                  <div className="border-b border-slate-200 pb-1">
                    <span className="font-bold">Investigation Result :</span>{' '}
                    <span>{pat.investigationResult || '—'}</span>
                  </div>
                  <div className="border-b border-slate-200 pb-1">
                    <span className="font-bold">Advice :</span>{' '}
                    <span>{pat.advice || '—'}</span>
                  </div>
                  <div className="border-b border-slate-200 pb-1">
                    <span className="font-bold">অন্যান্য সমস্যা (Other Problems) :</span>{' '}
                    <span>{pat.otherProblems || '—'}</span>
                  </div>
                  {pat.notes && (
                    <div className="border-b border-slate-200 pb-1">
                      <span className="font-bold">Notes :</span>{' '}
                      <span>{pat.notes}</span>
                    </div>
                  )}

                  {/* Health Checklist */}
                  <div className="p-2 bg-slate-50 border border-slate-200 rounded text-[11px] leading-relaxed text-slate-800">
                    <div className="font-bold text-[11px] text-slate-900 mb-0.5">
                      স্বাস্থ্য হিস্ট্রি চেকলিস্ট:
                    </div>
                    <div>
                      প্রেশার : <strong>{chk.pressure ?? 'নাই'}</strong>। ডায়াবেটিস :{' '}
                      <strong>{chk.diabetes ?? 'নাই'}</strong>। হার্টের সমস্যাঃ{' '}
                      <strong>{chk.heart ?? 'নাই'}</strong>। হাঁপানীঃ{' '}
                      <strong>{chk.asthma ?? 'নাই'}</strong>। গলাবুক জ্বলাঃ{' '}
                      <strong>{chk.acidity ?? 'নাই'}</strong>। পূর্বে কোন অপারেশন আছে কিনাঃ{' '}
                      <strong>{chk.pastSurgery ?? 'নাই'}</strong>। ধুমপান করেনঃ{' '}
                      <strong>{chk.smoking ?? 'না'}</strong>।
                    </div>
                  </div>
                </div>

                {/* Footer */}
                <div className="pt-3 border-t-2 border-slate-900 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-600 font-mono">
                  <span>Registered By: {pat.registeredBy || activeOperatorName}</span>
                  <span>Printed By: {activeOperatorName}</span>
                  <span>Printing Time: {printingTime}</span>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

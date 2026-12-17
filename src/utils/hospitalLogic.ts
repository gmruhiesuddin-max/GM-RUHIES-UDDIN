import type {
  AgeUnit,
  ClinicSettings,
  DepartmentKey,
  DoctorAppointment,
  DischargeCertificateRecord,
  MemoRecord,
  OperatorProfile,
  PatientProfile,
  PharmacyItem,
  PharmacySaleLine,
  PharmacySaleRecord,
  PrescriptionRecord,
  VaultState,
} from '../types/memo';
import { buildInitialDoctors, buildInitialPharmacyItems } from '../data/hospitalSeed';
import { calculateMemoTotals } from './memoMath';
import { isProtectedDefaultOperator } from './operatorAuth';

export const ALL_DEPARTMENTS: DepartmentKey[] = [
  'reception',
  'doctors',
  'diagnostic',
  'hospital',
  'pharmacy',
  'services',
  'reports',
  'settings',
];

export const DEPARTMENT_META: Record<
  DepartmentKey,
  { label: string; shortLabel: string; description: string }
> = {
  reception: {
    label: 'Out-Door Reception',
    shortLabel: 'Out-Door',
    description: 'Patient registration, unique Patient ID creation, Doctor appointments & visit confirmation',
  },
  doctors: {
    label: 'Doctors & Prescription',
    shortLabel: 'Doctors & Rx',
    description: 'Doctor profiles, consultation queue, digital Rx prescriptions & advised tests',
  },
  diagnostic: {
    label: 'Diagnostic Memo',
    shortLabel: 'Diagnostic Memo',
    description: 'Pathology, X-Ray, USG & ECG billing linked to Patient ID & Doctor',
  },
  hospital: {
    label: 'Hospital Memo & Discharge',
    shortLabel: 'Hospital & Discharge',
    description: 'Cabin/OT/Hospital memos, returns & patient Discharge Certificates',
  },
  pharmacy: {
    label: 'Hospital Pharmacy',
    shortLabel: 'Pharmacy',
    description: 'Medicine sales against Patient ID / Doctor Rx, stock & returns',
  },
  services: {
    label: 'Service List',
    shortLabel: 'Services',
    description: 'Diagnostic & hospital tariff catalog',
  },
  reports: {
    label: 'A4 Reports',
    shortLabel: 'Reports (A4)',
    description: 'Section-wise A4 printable & PDF reports for every department',
  },
  settings: {
    label: 'Vault & Accounts',
    shortLabel: 'Vault & IDs',
    description: 'Clinic branding, operator IDs, department permissions & browser login link',
  },
};

export function hasDepartmentAccess(
  operator: Pick<OperatorProfile, 'id' | 'username' | 'permissions' | 'active'> | null | undefined,
  dept: DepartmentKey
): boolean {
  if (!operator || !operator.active) return false;
  if (isProtectedDefaultOperator(operator)) return true;
  const perms = operator.permissions;
  if (!perms || perms.length === 0) {
    // Backwards-compatible default staff desk permissions if created before permissions existed
    return ['diagnostic', 'services', 'hospital'].includes(dept);
  }
  return perms.includes(dept);
}

export function formatYearSeq(prefix: string, seq: number): string {
  const year = new Date().getFullYear();
  return `${prefix}-${year}-${String(Math.max(1, seq)).padStart(4, '0')}`;
}

export function generatePatientId(seq: number): string {
  return formatYearSeq('PT', seq);
}

export function generatePrescriptionNo(seq: number): string {
  return formatYearSeq('RX', seq);
}

export function generatePharmacySaleNo(seq: number): string {
  return formatYearSeq('PH', seq);
}

export function generateDischargeNo(seq: number): string {
  return formatYearSeq('DC', seq);
}

export function getNextDoctorSerial(
  appointments: DoctorAppointment[],
  doctorId: string,
  date: string
): number {
  const sameDayDoc = appointments.filter((a) => a.doctorId === doctorId && a.date === date);
  return sameDayDoc.reduce((max, a) => Math.max(max, a.serialNo), 0) + 1;
}

export function resolveAppointmentSerial(
  manualSerial: number | string | undefined,
  appointments: DoctorAppointment[],
  doctorId: string,
  date: string
): number {
  const parsed = Number(manualSerial);
  if (Number.isFinite(parsed) && parsed > 0) {
    return Math.floor(parsed);
  }
  return getNextDoctorSerial(appointments, doctorId, date);
}

export function getNextRegistrationDoctorSerial(
  appointments: DoctorAppointment[],
  patients: PatientProfile[],
  doctorId: string,
  date: string
): number {
  if (!doctorId) return 1;
  const apptMax = appointments
    .filter((a) => a.doctorId === doctorId && a.date === date && a.status !== 'Cancelled')
    .reduce((max, a) => Math.max(max, a.serialNo || 0), 0);
  const patientMax = patients
    .filter((p) => {
      if (p.doctorId !== doctorId || !p.doctorSerialNo) return false;
      const regDate = p.registeredAt ? p.registeredAt.slice(0, 10) : date;
      return regDate === date;
    })
    .reduce((max, p) => Math.max(max, p.doctorSerialNo || 0), 0);
  return Math.max(apptMax, patientMax) + 1;
}

export interface SerialConflictInfo {
  source: 'patient' | 'appointment';
  patientId: string;
  patientName: string;
  serialNo: number;
}

export function findDuplicateDoctorSerialInRegistration(params: {
  doctorId?: string;
  serialNo?: number;
  date: string;
  patients: PatientProfile[];
  appointments: DoctorAppointment[];
  excludePatientRecordId?: string | null;
  excludePatientId?: string;
}): SerialConflictInfo | null {
  const {
    doctorId,
    serialNo,
    date,
    patients,
    appointments,
    excludePatientRecordId,
    excludePatientId,
  } = params;
  if (!doctorId || !serialNo || !Number.isFinite(serialNo) || serialNo <= 0) return null;
  const targetSerial = Math.floor(serialNo);

  const dupPatient = patients.find((p) => {
    if (excludePatientRecordId && p.id === excludePatientRecordId) return false;
    if (excludePatientId && p.patientId === excludePatientId) return false;
    if (p.doctorId !== doctorId || p.doctorSerialNo !== targetSerial) return false;
    const regDate = p.registeredAt ? p.registeredAt.slice(0, 10) : date;
    return regDate === date;
  });
  if (dupPatient) {
    return {
      source: 'patient',
      patientId: dupPatient.patientId,
      patientName: dupPatient.name,
      serialNo: targetSerial,
    };
  }

  const dupAppt = appointments.find((a) => {
    if (excludePatientId && a.patientId === excludePatientId) return false;
    return (
      a.doctorId === doctorId &&
      a.date === date &&
      a.status !== 'Cancelled' &&
      a.serialNo === targetSerial
    );
  });
  if (dupAppt) {
    return {
      source: 'appointment',
      patientId: dupAppt.patientId,
      patientName: dupAppt.patientName,
      serialNo: targetSerial,
    };
  }

  return null;
}

export function findConfirmedAppointmentForSerial(
  appointments: DoctorAppointment[],
  doctorId: string,
  date: string,
  serialNo: number,
  excludeAppointmentId?: string
): DoctorAppointment | null {
  if (!doctorId || !date || !serialNo || !Number.isFinite(serialNo) || serialNo <= 0) return null;
  const targetSerial = Math.floor(serialNo);
  return (
    appointments.find(
      (a) =>
        a.id !== excludeAppointmentId &&
        a.doctorId === doctorId &&
        a.date === date &&
        a.serialNo === targetSerial &&
        (a.status === 'Confirmed' || a.status === 'Completed')
    ) ?? null
  );
}

export function findActiveAppointmentForSerial(
  appointments: DoctorAppointment[],
  doctorId: string,
  date: string,
  serialNo: number,
  excludeAppointmentId?: string
): DoctorAppointment | null {
  if (!doctorId || !date || !serialNo || !Number.isFinite(serialNo) || serialNo <= 0) return null;
  const targetSerial = Math.floor(serialNo);
  return (
    appointments.find(
      (a) =>
        a.id !== excludeAppointmentId &&
        a.doctorId === doctorId &&
        a.date === date &&
        a.serialNo === targetSerial &&
        a.status !== 'Cancelled'
    ) ?? null
  );
}

export function confirmDoctorVisitRecord(
  appointment: DoctorAppointment,
  confirmedBy: string
): DoctorAppointment {
  const now = new Date().toISOString();
  return {
    ...appointment,
    status: 'Confirmed',
    confirmedAt: now,
    confirmedBy: confirmedBy.trim() || 'Reception',
    collectedBy: confirmedBy.trim() || 'Reception',
    paidFee: appointment.paidFee > 0 ? appointment.paidFee : appointment.visitFee,
    updatedAt: now,
  };
}

export function calculatePharmacySaleTotals(sale: Pick<PharmacySaleRecord, 'items' | 'discount' | 'paid'>) {
  const gross = sale.items.reduce((sum, l) => sum + Math.max(0, l.quantity) * Math.max(0, l.unitPrice), 0);
  const returned = sale.items.reduce(
    (sum, l) => sum + Math.min(l.quantity, Math.max(0, l.returnedQty)) * Math.max(0, l.unitPrice),
    0
  );
  const net = Math.max(0, gross - returned);
  const discount = Math.min(net, Math.max(0, sale.discount || 0));
  const payable = Math.max(0, net - discount);
  const paid = Math.max(0, sale.paid || 0);
  const due = Math.max(0, payable - paid);
  const refundDue = Math.max(0, paid - payable);
  return { gross, returned, net, discount, payable, paid, due, refundDue };
}

export function deductPharmacyStock(
  inventory: PharmacyItem[],
  soldLines: PharmacySaleLine[]
): PharmacyItem[] {
  const qtyByItem = new Map<string, number>();
  for (const line of soldLines) {
    const activeQty = Math.max(0, line.quantity - line.returnedQty);
    qtyByItem.set(line.pharmacyItemId, (qtyByItem.get(line.pharmacyItemId) ?? 0) + activeQty);
  }
  return inventory.map((item) => {
    const deduct = qtyByItem.get(item.id);
    if (!deduct) return item;
    return {
      ...item,
      stock: Math.max(0, item.stock - deduct),
    };
  });
}

export function restorePharmacyStock(
  inventory: PharmacyItem[],
  returnedMap: Record<string, number>,
  saleLines: PharmacySaleLine[]
): PharmacyItem[] {
  const restoreByItem = new Map<string, number>();
  for (const line of saleLines) {
    const req = Math.max(0, Math.floor(returnedMap[line.lineId] ?? 0));
    const maxRet = Math.max(0, line.quantity - line.returnedQty);
    const actual = Math.min(req, maxRet);
    if (actual > 0) {
      restoreByItem.set(
        line.pharmacyItemId,
        (restoreByItem.get(line.pharmacyItemId) ?? 0) + actual
      );
    }
  }
  return inventory.map((item) => {
    const add = restoreByItem.get(item.id) ?? 0;
    return add > 0 ? { ...item, stock: item.stock + add } : item;
  });
}

export type ReportSectionKey =
  | 'reception'
  | 'doctors'
  | 'diagnostic'
  | 'hospital'
  | 'pharmacy'
  | 'discharge';

export interface DepartmentReportFilter {
  section: ReportSectionKey;
  fromDate: string; // YYYY-MM-DD or ''
  toDate: string; // YYYY-MM-DD or ''
  doctorId: string; // 'ALL' or doctor.id
}

function inDateRange(date: string, fromDate: string, toDate: string): boolean {
  if (fromDate && date < fromDate) return false;
  if (toDate && date > toDate) return false;
  return true;
}

export function buildDepartmentReportData(
  vault: VaultState,
  filter: DepartmentReportFilter
) {
  const doctors = vault.doctors ?? [];
  const selectedDoc = doctors.find((d) => d.id === filter.doctorId);

  const matchDoctor = (doctorId?: string, doctorName?: string): boolean => {
    if (!filter.doctorId || filter.doctorId === 'ALL') return true;
    if (doctorId && doctorId === filter.doctorId) return true;
    if (selectedDoc && doctorName && doctorName.toLowerCase().includes(selectedDoc.name.toLowerCase())) {
      return true;
    }
    return false;
  };

  const appointments = (vault.appointments ?? []).filter(
    (a) => inDateRange(a.date, filter.fromDate, filter.toDate) && matchDoctor(a.doctorId, a.doctorName)
  );
  const prescriptions = (vault.prescriptions ?? []).filter(
    (p) => inDateRange(p.date, filter.fromDate, filter.toDate) && matchDoctor(p.doctorId, p.doctorName)
  );
  const allMemos = vault.memos.filter(
    (m) => inDateRange(m.date, filter.fromDate, filter.toDate) && matchDoctor(m.doctorId, m.requestedBy)
  );
  const diagnosticMemos = allMemos.filter((m) => (m.memoType ?? 'Diagnostic') === 'Diagnostic');
  const hospitalMemos = allMemos.filter((m) => m.memoType === 'Hospital');
  const pharmacySales = (vault.pharmacySales ?? []).filter(
    (s) => inDateRange(s.date, filter.fromDate, filter.toDate) && matchDoctor(s.doctorId, s.doctorName)
  );
  const discharges = (vault.discharges ?? []).filter(
    (d) => inDateRange(d.date, filter.fromDate, filter.toDate) && matchDoctor(d.doctorId, d.doctorName)
  );

  const sumMemos = (list: MemoRecord[]) => {
    let gross = 0;
    let net = 0;
    let paid = 0;
    let due = 0;
    let returned = 0;
    for (const m of list) {
      const t = calculateMemoTotals(m);
      gross += t.grossTotal;
      net += t.netTotal;
      paid += m.advance + m.paid - t.totalCashRefunded;
      due += t.dueAmount;
      returned += t.returnedTotal;
    }
    return { count: list.length, gross, net, paid, due, returned };
  };

  const pharmTotals = pharmacySales.reduce(
    (acc, s) => {
      const t = calculatePharmacySaleTotals(s);
      acc.count += 1;
      acc.net += t.payable;
      acc.paid += t.paid;
      acc.due += t.due;
      acc.returned += t.returned;
      return acc;
    },
    { count: 0, net: 0, paid: 0, due: 0, returned: 0 }
  );

  const receptionTotals = appointments.reduce(
    (acc, a) => {
      acc.total += 1;
      if (a.status === 'Confirmed' || a.status === 'Completed') acc.confirmed += 1;
      else if (a.status === 'Pending') acc.pending += 1;
      acc.feeBilled += a.visitFee;
      acc.feeCollected += a.paidFee;
      return acc;
    },
    { total: 0, confirmed: 0, pending: 0, feeBilled: 0, feeCollected: 0 }
  );

  return {
    appointments,
    prescriptions,
    diagnosticMemos,
    hospitalMemos,
    pharmacySales,
    discharges,
    diagnosticTotals: sumMemos(diagnosticMemos),
    hospitalTotals: sumMemos(hospitalMemos),
    pharmacyTotals: pharmTotals,
    receptionTotals,
  };
}

export function ensureHospitalVault(vault: VaultState): VaultState {
  const doctors = (Array.isArray(vault.doctors) && vault.doctors.length > 0
    ? vault.doctors
    : buildInitialDoctors()
  ).map((d) => {
    const nFee = d.newVisitFee ?? d.visitFee ?? 700;
    const oFee = d.oldVisitFee ?? Math.max(200, Math.round(nFee * 0.6));
    return {
      ...d,
      visitFee: nFee,
      newVisitFee: nFee,
      oldVisitFee: oFee,
    };
  });

  const pharmacyItems = Array.isArray(vault.pharmacyItems) && vault.pharmacyItems.length > 0
    ? vault.pharmacyItems
    : buildInitialPharmacyItems();

  const rawPatients: PatientProfile[] = Array.isArray(vault.patients) ? vault.patients : [];
  const patients: PatientProfile[] = rawPatients.map((p, idx) => ({
    ...p,
    serialNo: p.serialNo ?? rawPatients.length - idx,
  }));
  const appointments: DoctorAppointment[] = Array.isArray(vault.appointments) ? vault.appointments : [];
  const prescriptions: PrescriptionRecord[] = Array.isArray(vault.prescriptions) ? vault.prescriptions : [];
  const pharmacySales: PharmacySaleRecord[] = Array.isArray(vault.pharmacySales) ? vault.pharmacySales : [];
  const discharges: DischargeCertificateRecord[] = Array.isArray(vault.discharges) ? vault.discharges : [];

  const existingServices = Array.isArray(vault.services) && vault.services.length > 0 ? vault.services : [];
  const serviceNameMap = new Map(existingServices.map((s) => [s.name.toLowerCase(), s]));
  const synchronizedServices = [...existingServices];

  for (const doc of doctors) {
    const key = doc.name.toLowerCase();
    const found = serviceNameMap.get(key);
    if (!found) {
      synchronizedServices.unshift({
        uid: `svc-doc-${doc.id}`,
        servId: 900 + Math.floor(Math.random() * 90),
        category: 'Doctors',
        name: doc.name,
        description: `${doc.qualification} · Room ${doc.room}`,
        price: doc.newVisitFee,
        room: doc.room,
        status: doc.active ? 'Active' : 'Inactive',
      });
    } else {
      found.price = doc.newVisitFee;
      found.room = doc.room;
      found.category = 'Doctors';
    }
  }

  const operators = (vault.operators ?? []).map((op) => {
    if (isProtectedDefaultOperator(op)) {
      return { ...op, permissions: [...ALL_DEPARTMENTS] };
    }
    return {
      ...op,
      permissions:
        Array.isArray(op.permissions) && op.permissions.length > 0
          ? op.permissions
          : (['reception', 'diagnostic', 'hospital', 'services'] as DepartmentKey[]),
    };
  });

  return {
    ...vault,
    services: synchronizedServices,
    operators,
    doctors,
    patients,
    appointments,
    prescriptions,
    pharmacyItems,
    pharmacySales,
    discharges,
    nextPatientSeq: vault.nextPatientSeq ?? patients.length + 1,
    nextRxSeq: vault.nextRxSeq ?? prescriptions.length + 1,
    nextPharmacySeq: vault.nextPharmacySeq ?? pharmacySales.length + 1,
    nextDischargeSeq: vault.nextDischargeSeq ?? discharges.length + 1,
  };
}

export function getPatientTimeline(vault: VaultState, patientId: string) {
  const patient = (vault.patients ?? []).find((p) => p.patientId === patientId);
  const appointments = (vault.appointments ?? []).filter((a) => a.patientId === patientId);
  const prescriptions = (vault.prescriptions ?? []).filter((p) => p.patientId === patientId);
  const memos = vault.memos.filter((m) => m.patientId === patientId);
  const pharmacySales = (vault.pharmacySales ?? []).filter((s) => s.patientId === patientId);
  const discharges = (vault.discharges ?? []).filter((d) => d.patientId === patientId);
  return {
    patient,
    appointments,
    prescriptions,
    memos,
    pharmacySales,
    discharges,
  };
}

export function calculateBMI(weightKg: number | string, heightCm: number | string): string {
  const w = Number(weightKg);
  const h = Number(heightCm) / 100;
  if (!w || !h || w <= 0 || h <= 0) return '';
  const bmi = w / (h * h);
  let category = 'Normal';
  if (bmi < 18.5) category = 'Unwt';
  else if (bmi < 25) category = 'Normal';
  else if (bmi < 30) category = 'Overwt';
  else category = 'Obese';
  return `${bmi.toFixed(1)} (${category})`;
}

export function calculateAgeFromDOB(
  dobIso: string,
  referenceDateIso?: string
): { years: number; months: number; days: number; primaryAge: string; primaryUnit: AgeUnit } | null {
  if (!dobIso || !/^\d{4}-\d{2}-\d{2}$/.test(dobIso.trim())) return null;
  const refStr = referenceDateIso && /^\d{4}-\d{2}-\d{2}$/.test(referenceDateIso.trim())
    ? referenceDateIso.trim()
    : new Date().toISOString().slice(0, 10);

  const [dy, dm, dd] = dobIso.trim().split('-').map(Number);
  const [ry, rm, rd] = refStr.split('-').map(Number);

  const dobDate = new Date(Date.UTC(dy, dm - 1, dd));
  const refDate = new Date(Date.UTC(ry, rm - 1, rd));
  if (Number.isNaN(dobDate.getTime()) || Number.isNaN(refDate.getTime())) return null;
  if (dobDate > refDate) return null;

  let years = ry - dy;
  let months = rm - dm;
  let days = rd - dd;

  if (days < 0) {
    // Days in the previous month of refDate
    const prevMonthLastDay = new Date(Date.UTC(ry, rm - 1, 0)).getUTCDate();
    days += prevMonthLastDay;
    months -= 1;
  }
  if (months < 0) {
    months += 12;
    years -= 1;
  }

  let primaryAge = String(years);
  let primaryUnit: AgeUnit = 'Years';
  if (years > 0) {
    primaryAge = String(years);
    primaryUnit = 'Years';
  } else if (months > 0) {
    primaryAge = String(months);
    primaryUnit = 'Months';
  } else {
    primaryAge = String(days);
    primaryUnit = 'Days';
  }

  return { years, months, days, primaryAge, primaryUnit };
}

export function formatPatientAgeDisplay(
  patient: Pick<PatientProfile, 'age' | 'ageUnit' | 'ageYears' | 'ageMonths' | 'ageDays'>
): string {
  const y = (patient.ageYears || '').trim();
  const m = (patient.ageMonths || '').trim();
  const d = (patient.ageDays || '').trim();
  if (y || m || d) {
    const parts: string[] = [];
    if (y && Number(y) >= 0) parts.push(`${y}Y`);
    if (m && Number(m) >= 0) parts.push(`${m}M`);
    if (d && Number(d) >= 0) parts.push(`${d}D`);
    if (parts.length > 0) return parts.join(' ');
  }
  return patient.age ? `${patient.age} ${patient.ageUnit}` : '—';
}

export function evaluateVisitTypeFromPrescriptionDate(
  previousPrescriptionDate?: string,
  referenceDateIso?: string,
  canShowPrescription = true
): { visitType: 'New' | 'Old'; daysAgo?: number; reason: string } {
  if (!canShowPrescription || !previousPrescriptionDate || !/^\d{4}-\d{2}-\d{2}$/.test(previousPrescriptionDate.trim())) {
    return {
      visitType: 'New',
      reason: 'আগের প্রেসক্রিপশন নেই / দেখাতে পারেননি — নতুন (New) রোগী',
    };
  }
  const refStr = referenceDateIso && /^\d{4}-\d{2}-\d{2}$/.test(referenceDateIso.trim())
    ? referenceDateIso.trim()
    : new Date().toISOString().slice(0, 10);

  const [py, pm, pd] = previousPrescriptionDate.trim().split('-').map(Number);
  const [ry, rm, rd] = refStr.split('-').map(Number);
  const prev = new Date(Date.UTC(py, pm - 1, pd));
  const ref = new Date(Date.UTC(ry, rm - 1, rd));
  if (Number.isNaN(prev.getTime()) || Number.isNaN(ref.getTime()) || prev > ref) {
    return {
      visitType: 'New',
      reason: 'সঠিক তারিখ পাওয়া যায়নি — নতুন (New) রোগী',
    };
  }

  const diffDays = Math.floor((ref.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
  const cutoff = new Date(Date.UTC(ry, rm - 1, rd));
  cutoff.setUTCMonth(cutoff.getUTCMonth() - 3);

  if (prev >= cutoff) {
    return {
      visitType: 'Old',
      daysAgo: diffDays,
      reason: `৩ মাসের মধ্যে (${diffDays} দিন আগে) — পুরাতন (Old) রোগী`,
    };
  }
  return {
    visitType: 'New',
    daysAgo: diffDays,
    reason: `৩ মাস অতিক্রম করেছে (${diffDays} দিন আগে) — নতুন (New) রোগী`,
  };
}

export function buildBlankPatient(settings: ClinicSettings, nextSeq: number, registeredBy: string): PatientProfile {
  const now = new Date().toISOString();
  return {
    id: `pat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    serialNo: nextSeq,
    doctorId: undefined,
    doctorName: undefined,
    doctorSerialNo: undefined,
    patientId: generatePatientId(nextSeq),
    name: '',
    sex: '',
    age: '',
    ageUnit: 'Years',
    dateOfBirth: '',
    ageYears: '',
    ageMonths: '',
    ageDays: '',
    mobile: '',
    address: '',
    addressDetails: {
      division: '',
      district: '',
      upazila: '',
      union: '',
      village: '',
      ward: '',
    },
    bloodGroup: '',
    guardianName: '',
    occupation: '',
    previousPrescriptionDate: '',
    hasPreviousPrescription: false,
    visitType: 'New',
    weight: '',
    height: '',
    bmi: '',
    bp: '',
    chiefComplaint: '',
    investigationResult: '',
    advice: '',
    otherProblems: '',
    checklist: {
      pressure: 'নাই',
      diabetes: 'নাই',
      heart: 'নাই',
      asthma: 'নাই',
      acidity: 'নাই',
      pastSurgery: 'নাই',
      smoking: 'না',
    },
    notes: '',
    registeredBy: registeredBy || settings.defaultOperator,
    registeredAt: now,
    updatedAt: now,
  };
}

export function determinePatientVisitType(
  patientId: string,
  doctorId: string,
  appointments: DoctorAppointment[],
  currentDate: string,
  previousPrescriptionDate?: string,
  hasPreviousPrescription?: boolean
): { visitType: 'New' | 'Old'; lastVisitDate?: string; daysAgo?: number } {
  const patientAppts = appointments
    .filter(
      (a) =>
        a.patientId === patientId &&
        a.doctorId === doctorId &&
        a.date <= currentDate &&
        a.status !== 'Cancelled'
    )
    .sort((a, b) => b.date.localeCompare(a.date));

  if (patientAppts.length > 0) {
    const lastAppt = patientAppts[0];
    const diffTime = new Date(currentDate).getTime() - new Date(lastAppt.date).getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    if (diffDays <= 90) {
      return { visitType: 'Old', lastVisitDate: lastAppt.date, daysAgo: diffDays };
    }
  }

  if (previousPrescriptionDate && hasPreviousPrescription !== false) {
    const rxEval = evaluateVisitTypeFromPrescriptionDate(previousPrescriptionDate, currentDate, true);
    if (rxEval.visitType === 'Old') {
      return {
        visitType: 'Old',
        lastVisitDate: previousPrescriptionDate,
        daysAgo: rxEval.daysAgo,
      };
    }
  }

  if (patientAppts.length > 0) {
    const lastAppt = patientAppts[0];
    const diffTime = new Date(currentDate).getTime() - new Date(lastAppt.date).getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    return { visitType: 'New', lastVisitDate: lastAppt.date, daysAgo: diffDays };
  }

  return { visitType: 'New' };
}

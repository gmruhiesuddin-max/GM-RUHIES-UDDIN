export type ServiceStatus = 'Active' | 'Inactive';

export type DepartmentKey =
  | 'reception'
  | 'doctors'
  | 'diagnostic'
  | 'hospital'
  | 'pharmacy'
  | 'services'
  | 'reports'
  | 'settings';

export type MemoDepartmentType = 'Diagnostic' | 'Hospital';

export interface ServiceItem {
  uid: string;
  servId: number;
  category: string;
  name: string;
  description: string;
  price: number;
  room: string;
  status: ServiceStatus;
}

export interface MemoLineItem {
  uid: string;
  serviceUid: string;
  servId: number;
  serviceName: string;
  category: string;
  room: string;
  unitPrice: number;
  quantity: number;
  returnedQty: number;
  returnReason?: string;
}

export interface ReturnLineSnapshot {
  lineUid: string;
  serviceName: string;
  qtyReturned: number;
  amount: number;
}

export interface ReturnRecord {
  id: string;
  date: string;
  items: ReturnLineSnapshot[];
  totalReturned: number;
  refundIssued: number;
  reason: string;
  processedBy: string;
}

export type PaperSize = 'A4' | 'A5';
export type SexOption = 'Male' | 'Female' | 'Other' | '';
export type AgeUnit = 'Years' | 'Months' | 'Days';

export interface MemoRecord {
  id: string;
  memoNo: string;
  memoType?: MemoDepartmentType;
  patientId?: string;
  doctorId?: string;
  date: string; // YYYY-MM-DD
  patientName: string;
  sex: SexOption;
  age: string;
  ageUnit: AgeUnit;
  address: string;
  mobile: string;
  requestedBy: string;
  items: MemoLineItem[];
  advance: number;
  advanceDate: string; // YYYY-MM-DD or empty
  discount: number;
  paid: number;
  returns: ReturnRecord[];
  paperSize: PaperSize;
  notes: string;
  printedBy: string;
  createdByOperatorId?: string;
  createdByUsername?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DoctorProfile {
  id: string;
  name: string;
  qualification: string;
  specialty: string;
  room: string;
  visitFee: number;
  newVisitFee: number;
  oldVisitFee: number;
  schedule: string;
  phone: string;
  bio: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ClinicalChecklist {
  pressure?: 'আছে' | 'নাই' | '';
  diabetes?: 'আছে' | 'নাই' | '';
  heart?: 'আছে' | 'নাই' | '';
  asthma?: 'আছে' | 'নাই' | '';
  acidity?: 'আছে' | 'নাই' | '';
  pastSurgery?: 'আছে' | 'নাই' | '';
  smoking?: 'হ্যাঁ' | 'না' | '';
}

export interface PatientAddressDetails {
  division?: string;
  district?: string;
  upazila?: string;
  union?: string;
  village?: string;
  ward?: string;
}

export interface PatientProfile {
  id: string;
  serialNo?: number;
  doctorId?: string;
  doctorName?: string;
  doctorSerialNo?: number;
  patientId: string; // PT-2026-0001
  name: string;
  sex: SexOption;
  age: string;
  ageUnit: AgeUnit;
  dateOfBirth?: string;
  ageYears?: string;
  ageMonths?: string;
  ageDays?: string;
  mobile: string;
  address: string;
  addressDetails?: PatientAddressDetails;
  bloodGroup: string;
  guardianName: string;
  occupation?: string;
  previousPrescriptionDate?: string;
  hasPreviousPrescription?: boolean;
  visitType?: PatientVisitType;
  weight?: string;
  height?: string;
  bmi?: string;
  bp?: string;
  chiefComplaint?: string;
  investigationResult?: string;
  advice?: string;
  otherProblems?: string;
  checklist?: ClinicalChecklist;
  notes: string;
  registeredBy: string;
  registeredAt: string;
  updatedAt: string;
}

export type VisitStatus = 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled';
export type PatientVisitType = 'New' | 'Old';

export interface DoctorAppointment {
  id: string;
  appointmentNo: string;
  serialNo: number;
  date: string; // YYYY-MM-DD
  patientId: string;
  patientName: string;
  patientMobile: string;
  doctorId: string;
  doctorName: string;
  room: string;
  patientType: PatientVisitType;
  visitFee: number;
  paidFee: number;
  status: VisitStatus;
  confirmedAt?: string;
  confirmedBy?: string;
  collectedBy?: string;
  chiefComplaint: string;
  occupation?: string;
  weight?: string;
  height?: string;
  bmi?: string;
  bp?: string;
  investigationResult?: string;
  advice?: string;
  otherProblems?: string;
  checklist?: ClinicalChecklist;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PrescriptionMedicine {
  id: string;
  medicineName: string;
  strength: string;
  dosage: string; // e.g. 1+0+1
  duration: string; // e.g. 7 Days
  instruction: string; // e.g. After Meal
}

export interface PrescriptionRecord {
  id: string;
  rxNo: string;
  date: string;
  patientId: string;
  patientName: string;
  patientAge: string;
  patientAgeUnit: AgeUnit;
  patientSex: SexOption;
  patientMobile: string;
  doctorId: string;
  doctorName: string;
  doctorQualification: string;
  appointmentId?: string;
  vitals: string;
  complaints: string;
  diagnosis: string;
  medicines: PrescriptionMedicine[];
  advisedTests: string[];
  advice: string;
  followUpDate: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface PharmacyItem {
  id: string;
  sku: string;
  name: string;
  genericName: string;
  form: string; // Tablet, Capsule, Injection, Syrup, Gel
  strength: string;
  unitPrice: number;
  stock: number;
  batchNo: string;
  expiryDate: string;
  active: boolean;
}

export interface PharmacySaleLine {
  lineId: string;
  pharmacyItemId: string;
  medicineName: string;
  form: string;
  unitPrice: number;
  quantity: number;
  returnedQty: number;
}

export interface PharmacySaleRecord {
  id: string;
  invoiceNo: string;
  date: string;
  patientId: string;
  patientName: string;
  patientMobile: string;
  doctorId?: string;
  doctorName: string;
  items: PharmacySaleLine[];
  discount: number;
  paid: number;
  notes: string;
  printedBy: string;
  createdAt: string;
  updatedAt: string;
}

export type DischargeCondition = 'Improved' | 'Recovered' | 'Stable' | 'Referred' | 'DORB';

export interface DischargeCertificateRecord {
  id: string;
  certificateNo: string;
  date: string;
  patientId: string;
  patientName: string;
  patientAge: string;
  patientAgeUnit: AgeUnit;
  patientSex: SexOption;
  patientAddress: string;
  patientMobile: string;
  doctorId: string;
  doctorName: string;
  doctorQualification: string;
  admissionDate: string;
  dischargeDate: string;
  wardOrCabin: string;
  finalDiagnosis: string;
  clinicalSummary: string;
  treatmentGiven: string;
  conditionAtDischarge: DischargeCondition;
  dischargeMedicines: string;
  followUpAdvice: string;
  issuedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ClinicSettings {
  clinicName: string;
  experienceLabel: string;
  subtitle: string;
  address: string;
  phone: string;
  defaultOperator: string;
  defaultPaperSize: PaperSize;
}

export interface OperatorProfile {
  id: string;
  username: string; // unique login ID (lowercase normalized)
  displayName: string; // printed on memo as "Printed By"
  role: string;
  phone: string;
  details: string;
  passwordHash: string;
  passwordSalt: string;
  recoveryEmail?: string;
  recoveryPhone?: string;
  permissions?: DepartmentKey[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface VaultState {
  services: ServiceItem[];
  memos: MemoRecord[];
  settings: ClinicSettings;
  nextMemoSeq: number;
  operators?: OperatorProfile[];
  activeOperatorId?: string;
  requireOperatorLogin?: boolean;
  doctors?: DoctorProfile[];
  patients?: PatientProfile[];
  appointments?: DoctorAppointment[];
  prescriptions?: PrescriptionRecord[];
  pharmacyItems?: PharmacyItem[];
  pharmacySales?: PharmacySaleRecord[];
  discharges?: DischargeCertificateRecord[];
  nextPatientSeq?: number;
  nextRxSeq?: number;
  nextPharmacySeq?: number;
  nextDischargeSeq?: number;
}

export type MemoFinancialStatus = 'Paid' | 'Due' | 'Partial Return' | 'Returned' | 'Refund Due';

export interface MemoTotals {
  grossTotal: number;
  returnedTotal: number;
  netTotal: number;
  payableAmount: number;
  dueAmount: number;
  refundDue: number;
  totalCashRefunded: number;
  status: MemoFinancialStatus;
}

import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialVaultState } from '../data/initialServices';
import {
  ALL_DEPARTMENTS,
  buildBlankPatient,
  buildDepartmentReportData,
  calculateAgeFromDOB,
  calculateBMI,
  calculatePharmacySaleTotals,
  confirmDoctorVisitRecord,
  deductPharmacyStock,
  determinePatientVisitType,
  ensureHospitalVault,
  evaluateVisitTypeFromPrescriptionDate,
  findActiveAppointmentForSerial,
  findConfirmedAppointmentForSerial,
  findDuplicateDoctorSerialInRegistration,
  formatPatientAgeDisplay,
  generatePatientId,
  getNextDoctorSerial,
  getNextRegistrationDoctorSerial,
  getPatientTimeline,
  hasDepartmentAccess,
  resolveAppointmentSerial,
  restorePharmacyStock,
} from './hospitalLogic';
import {
  BANGLADESH_OCCUPATIONS,
  BD_DISTRICTS,
  BD_DIVISIONS,
  BLOOD_GROUPS,
  formatBangladeshAddress,
  searchBangladeshLocations,
} from '../data/bangladeshData';
import { ensureVaultOperators } from './operatorAuth';

test('enforces department RBAC permissions per operator while Default ID retains all access', () => {
  const base = ensureHospitalVault(ensureVaultOperators(createInitialVaultState()));
  const defaultAdmin = base.operators![0];
  for (const dept of ALL_DEPARTMENTS) {
    assert.equal(hasDepartmentAccess(defaultAdmin, dept), true);
  }

  const receptionStaff = {
    ...defaultAdmin,
    id: 'op-rec-1',
    username: 'rec1',
    permissions: ['reception' as const, 'diagnostic' as const],
  };
  assert.equal(hasDepartmentAccess(receptionStaff, 'reception'), true);
  assert.equal(hasDepartmentAccess(receptionStaff, 'diagnostic'), true);
  assert.equal(hasDepartmentAccess(receptionStaff, 'pharmacy'), false);
  assert.equal(hasDepartmentAccess(receptionStaff, 'reports'), false);
  assert.equal(hasDepartmentAccess(receptionStaff, 'settings'), false);
});

test('generates Patient ID, increments doctor-wise serials, and confirms Doctor visit', () => {
  const ptId = generatePatientId(1);
  assert.match(ptId, /^PT-\d{4}-0001$/);

  const appt1 = {
    id: 'apt-1',
    appointmentNo: 'APT-2026-0001',
    serialNo: getNextDoctorSerial([], 'doc-seed-1', '2026-12-16'),
    date: '2026-12-16',
    patientId: ptId,
    patientName: 'Rahim Uddin',
    patientMobile: '01711-000001',
    doctorId: 'doc-seed-1',
    doctorName: 'Professor Dr A H M Abdur Rouf',
    room: '201',
    visitFee: 1000,
    paidFee: 1000,
    patientType: 'New' as const,
    status: 'Pending' as const,
    chiefComplaint: 'Knee pain',
    createdBy: 'GM RUHIES UDDIN',
    createdAt: '2026-12-16T08:00:00.000Z',
    updatedAt: '2026-12-16T08:00:00.000Z',
  };
  assert.equal(appt1.serialNo, 1);
  assert.equal(getNextDoctorSerial([appt1], 'doc-seed-1', '2026-12-16'), 2);
  assert.equal(getNextDoctorSerial([appt1], 'doc-seed-2', '2026-12-16'), 1);

  const confirmed = confirmDoctorVisitRecord(appt1, 'GM RUHIES UDDIN');
  assert.equal(confirmed.status, 'Confirmed');
  assert.equal(confirmed.confirmedBy, 'GM RUHIES UDDIN');
  assert.ok(confirmed.confirmedAt);
});

test('computes pharmacy sale totals, deducts stock, and restores stock on returns', () => {
  const vault = ensureHospitalVault(ensureVaultOperators(createInitialVaultState()));
  const firstMed = vault.pharmacyItems![0];
  const initialStock = firstMed.stock;

  const line = {
    lineId: 'pl-1',
    pharmacyItemId: firstMed.id,
    medicineName: firstMed.name,
    form: firstMed.form,
    unitPrice: firstMed.unitPrice,
    quantity: 10,
    returnedQty: 0,
  };

  const totals = calculatePharmacySaleTotals({
    items: [line],
    discount: 5,
    paid: firstMed.unitPrice * 10 - 5,
  });
  assert.equal(totals.payable, firstMed.unitPrice * 10 - 5);
  assert.equal(totals.due, 0);

  const afterSale = deductPharmacyStock(vault.pharmacyItems!, [line]);
  assert.equal(afterSale.find((i) => i.id === firstMed.id)?.stock, initialStock - 10);

  const afterReturn = restorePharmacyStock(afterSale, { 'pl-1': 3 }, [line]);
  assert.equal(afterReturn.find((i) => i.id === firstMed.id)?.stock, initialStock - 7);
});

test('aggregates department A4 reports and links records under one Patient ID', () => {
  const vault = ensureHospitalVault(ensureVaultOperators(createInitialVaultState()));
  const patientId = 'PT-2026-0001';

  const enrichedVault = {
    ...vault,
    patients: [
      {
        id: 'pat-1',
        patientId,
        name: 'Karim Mia',
        sex: 'Male' as const,
        age: '45',
        ageUnit: 'Years' as const,
        mobile: '01722-334455',
        address: 'Jashore',
        bloodGroup: 'O+',
        guardianName: 'Salim Mia',
        notes: '',
        registeredBy: 'GM RUHIES UDDIN',
        registeredAt: '2026-12-16T08:00:00.000Z',
        updatedAt: '2026-12-16T08:00:00.000Z',
      },
    ],
    memos: vault.memos.map((m) => ({
      ...m,
      patientId,
      memoType: 'Hospital' as const,
      doctorId: 'doc-seed-1',
    })),
  };

  const timeline = getPatientTimeline(enrichedVault, patientId);
  assert.equal(timeline.patient?.name, 'Karim Mia');
  assert.equal(timeline.memos.length, 1);

  const report = buildDepartmentReportData(enrichedVault, {
    section: 'hospital',
    fromDate: '',
    toDate: '',
    doctorId: 'doc-seed-1',
  });
  assert.equal(report.hospitalTotals.count, 1);
  assert.equal(report.diagnosticTotals.count, 0);
});

test('determines New vs Old patient visit based on 3-month (90 days) rule', () => {
  const appts = [
    {
      id: 'apt-old',
      appointmentNo: 'APT-2026-0001',
      serialNo: 1,
      date: '2026-09-01',
      patientId: 'PT-2026-0001',
      patientName: 'Test Patient',
      patientMobile: '01700',
      doctorId: 'doc-1',
      doctorName: 'Dr Test',
      room: '201',
      patientType: 'New' as const,
      visitFee: 700,
      paidFee: 700,
      status: 'Confirmed' as const,
      chiefComplaint: 'Checkup',
      createdBy: 'Admin',
      createdAt: '2026-09-01T00:00:00.000Z',
      updatedAt: '2026-09-01T00:00:00.000Z',
    },
  ];

  const res1 = determinePatientVisitType('PT-2026-0001', 'doc-1', appts, '2026-11-15');
  assert.equal(res1.visitType, 'Old');

  const res2 = determinePatientVisitType('PT-2026-0001', 'doc-1', appts, '2026-12-20');
  assert.equal(res2.visitType, 'New');
});

test('calculates BMI properly and sets fee collection actor on appointment confirmation', () => {
  const bmi1 = calculateBMI('70', '175');
  assert.equal(bmi1.startsWith('22.9'), true);
  assert.equal(bmi1.includes('Normal'), true);

  const blank = buildBlankPatient(
    createInitialVaultState().settings,
    5,
    'GM RUHIES UDDIN'
  );
  assert.equal(blank.patientId, 'PT-2026-0005');
  assert.equal(blank.checklist?.pressure, 'নাই');
  assert.equal(blank.checklist?.smoking, 'না');

  const appt = {
    id: 'apt-test',
    appointmentNo: 'AP-2026-0001',
    serialNo: 1,
    date: '2026-12-16',
    patientId: 'PT-2026-0005',
    patientName: 'Mr. Naimul',
    patientMobile: '+8801621229831',
    doctorId: 'doc-seed-1',
    doctorName: 'Dr Rouf',
    room: '201',
    patientType: 'New' as const,
    visitFee: 800,
    paidFee: 0,
    status: 'Pending' as const,
    chiefComplaint: 'Knee pain',
    createdBy: 'GM RUHIES UDDIN',
    createdAt: '2026-12-16T08:00:00.000Z',
    updatedAt: '2026-12-16T08:00:00.000Z',
  };

  const confirmed = confirmDoctorVisitRecord(appt, 'Cashier User');
  assert.equal(confirmed.status, 'Confirmed');
  assert.equal(confirmed.confirmedBy, 'Cashier User');
  assert.equal(confirmed.collectedBy, 'Cashier User');
  assert.equal(confirmed.paidFee, 800);
});

test('uses manual main serial when provided and falls back to automatic doctor serial', () => {
  const existing = [
    {
      id: 'apt-1',
      appointmentNo: 'APT-2026-0001',
      serialNo: 1,
      date: '2026-12-16',
      patientId: 'PT-2026-0001',
      patientName: 'Rahim',
      patientMobile: '01711-000001',
      doctorId: 'doc-seed-1',
      doctorName: 'Dr Rouf',
      room: '201',
      patientType: 'New' as const,
      visitFee: 800,
      paidFee: 800,
      status: 'Confirmed' as const,
      chiefComplaint: 'Pain',
      createdBy: 'Admin',
      createdAt: '2026-12-16T08:00:00.000Z',
      updatedAt: '2026-12-16T08:00:00.000Z',
    },
  ];

  assert.equal(resolveAppointmentSerial(12, existing, 'doc-seed-1', '2026-12-16'), 12);
  assert.equal(resolveAppointmentSerial('15', existing, 'doc-seed-1', '2026-12-16'), 15);
  assert.equal(resolveAppointmentSerial(undefined, existing, 'doc-seed-1', '2026-12-16'), 2);
  assert.equal(resolveAppointmentSerial('', existing, 'doc-seed-1', '2026-12-16'), 2);
  assert.equal(resolveAppointmentSerial(0, existing, 'doc-seed-1', '2026-12-16'), 2);

  const registeredPatients = [
    {
      ...buildBlankPatient(createInitialVaultState().settings, 1, 'Admin'),
      doctorId: 'doc-seed-1',
      doctorName: 'Dr Rouf',
      doctorSerialNo: 4,
      registeredAt: '2026-12-16T09:00:00.000Z',
    },
    {
      ...buildBlankPatient(createInitialVaultState().settings, 2, 'Admin'),
      doctorId: 'doc-seed-2',
      doctorName: 'Dr Karim',
      doctorSerialNo: 10,
      registeredAt: '2026-12-16T09:30:00.000Z',
    },
  ];
  assert.equal(
    getNextRegistrationDoctorSerial(existing, registeredPatients, 'doc-seed-1', '2026-12-16'),
    5
  );
  assert.equal(
    getNextRegistrationDoctorSerial(existing, registeredPatients, 'doc-seed-2', '2026-12-16'),
    11
  );
});

test('detects duplicate manual doctor serial in registration and prevents confirming a serial twice', () => {
  const baseSettings = createInitialVaultState().settings;
  const p1 = {
    ...buildBlankPatient(baseSettings, 1, 'Admin'),
    id: 'pat-1',
    patientId: 'PT-2026-0001',
    name: 'Karim',
    doctorId: 'doc-seed-1',
    doctorName: 'Dr Rouf',
    doctorSerialNo: 5,
    registeredAt: '2026-12-16T09:00:00.000Z',
  };

  const appts = [
    {
      id: 'apt-1',
      appointmentNo: 'AP-2026-0001',
      serialNo: 5,
      date: '2026-12-16',
      patientId: 'PT-2026-0001',
      patientName: 'Karim',
      patientMobile: '01700',
      doctorId: 'doc-seed-1',
      doctorName: 'Dr Rouf',
      room: '201',
      patientType: 'New' as const,
      visitFee: 800,
      paidFee: 800,
      status: 'Confirmed' as const,
      confirmedAt: '2026-12-16T09:05:00.000Z',
      confirmedBy: 'Admin',
      chiefComplaint: 'Checkup',
      createdBy: 'Admin',
      createdAt: '2026-12-16T09:05:00.000Z',
      updatedAt: '2026-12-16T09:05:00.000Z',
    },
  ];

  const dup = findDuplicateDoctorSerialInRegistration({
    doctorId: 'doc-seed-1',
    serialNo: 5,
    date: '2026-12-16',
    patients: [p1],
    appointments: appts,
  });
  assert.ok(dup);
  assert.equal(dup.serialNo, 5);
  assert.equal(dup.patientId, 'PT-2026-0001');

  const noDupDiffDoc = findDuplicateDoctorSerialInRegistration({
    doctorId: 'doc-seed-2',
    serialNo: 5,
    date: '2026-12-16',
    patients: [p1],
    appointments: appts,
  });
  assert.equal(noDupDiffDoc, null);

  const editingSelf = findDuplicateDoctorSerialInRegistration({
    doctorId: 'doc-seed-1',
    serialNo: 5,
    date: '2026-12-16',
    patients: [p1],
    appointments: appts,
    excludePatientRecordId: 'pat-1',
    excludePatientId: 'PT-2026-0001',
  });
  assert.equal(editingSelf, null);

  const confirmedConflict = findConfirmedAppointmentForSerial(appts, 'doc-seed-1', '2026-12-16', 5);
  assert.ok(confirmedConflict);
  assert.equal(confirmedConflict.id, 'apt-1');

  assert.ok(findActiveAppointmentForSerial(appts, 'doc-seed-1', '2026-12-16', 5));
  assert.equal(findConfirmedAppointmentForSerial(appts, 'doc-seed-1', '2026-12-16', 6), null);
});

test('calculates exact Years/Months/Days from DOB and formats multi-unit patient age', () => {
  const ageRes = calculateAgeFromDOB('2000-03-10', '2026-12-17');
  assert.ok(ageRes);
  assert.equal(ageRes.years, 26);
  assert.equal(ageRes.months, 9);
  assert.equal(ageRes.days, 7);
  assert.equal(ageRes.primaryAge, '26');
  assert.equal(ageRes.primaryUnit, 'Years');

  const infantRes = calculateAgeFromDOB('2026-10-05', '2026-12-17');
  assert.ok(infantRes);
  assert.equal(infantRes.years, 0);
  assert.equal(infantRes.months, 2);
  assert.equal(infantRes.days, 12);
  assert.equal(infantRes.primaryAge, '2');
  assert.equal(infantRes.primaryUnit, 'Months');

  const newbornRes = calculateAgeFromDOB('2026-12-07', '2026-12-17');
  assert.ok(newbornRes);
  assert.equal(newbornRes.years, 0);
  assert.equal(newbornRes.months, 0);
  assert.equal(newbornRes.days, 10);
  assert.equal(newbornRes.primaryAge, '10');
  assert.equal(newbornRes.primaryUnit, 'Days');

  const display = formatPatientAgeDisplay({
    age: '26',
    ageUnit: 'Years',
    ageYears: '26',
    ageMonths: '9',
    ageDays: '7',
  });
  assert.equal(display, '26Y 9M 7D');
});

test('auto-selects Old vs New based on 3-month previous prescription date or missing prescription', () => {
  const within3Months = evaluateVisitTypeFromPrescriptionDate('2026-09-17', '2026-12-17', true);
  assert.equal(within3Months.visitType, 'Old');

  const recentRx = evaluateVisitTypeFromPrescriptionDate('2026-11-20', '2026-12-17', true);
  assert.equal(recentRx.visitType, 'Old');

  const expiredRx = evaluateVisitTypeFromPrescriptionDate('2026-09-16', '2026-12-17', true);
  assert.equal(expiredRx.visitType, 'New');

  const cannotShowRx = evaluateVisitTypeFromPrescriptionDate('2026-11-20', '2026-12-17', false);
  assert.equal(cannotShowRx.visitType, 'New');

  const blankRx = evaluateVisitTypeFromPrescriptionDate('', '2026-12-17', true);
  assert.equal(blankRx.visitType, 'New');

  const fromPatientRx = determinePatientVisitType(
    'PT-2026-0099',
    'doc-seed-1',
    [],
    '2026-12-17',
    '2026-10-15',
    true
  );
  assert.equal(fromPatientRx.visitType, 'Old');
});

test('provides complete Bangladesh divisions, 64 districts, blood groups, occupations, and address search', () => {
  assert.equal(BLOOD_GROUPS.length, 8);
  assert.equal(BD_DIVISIONS.length, 8);
  assert.equal(BD_DISTRICTS.length, 64);
  assert.ok(BANGLADESH_OCCUPATIONS.length >= 25);

  const bagharparaMatches = searchBangladeshLocations('বাঘারপাড়া');
  assert.ok(
    bagharparaMatches.some(
      (m) =>
        m.type === 'upazila' &&
        m.details.upazila === 'বাঘারপাড়া (Bagharpara)' &&
        m.details.district === 'যশোর (Jashore)'
    )
  );

  const wardMatches = searchBangladeshLocations('ওয়ার্ড 05');
  assert.ok(wardMatches.some((m) => m.type === 'ward' && m.details.ward?.includes('05')));

  const formatted = formatBangladeshAddress({
    village: 'জামদিয়া',
    ward: 'ওয়ার্ড ০৩ (Ward 03)',
    union: 'জামদিয়া ইউনিয়ন (Jamdia)',
    upazila: 'বাঘারপাড়া (Bagharpara)',
    district: 'যশোর (Jashore)',
    division: 'খুলনা বিভাগ (Khulna)',
  });
  assert.equal(
    formatted,
    'গ্রাম/মহল্লা: জামদিয়া, ওয়ার্ড ০৩ (Ward 03), জামদিয়া ইউনিয়ন (Jamdia), উপজেলা: বাঘারপাড়া (Bagharpara), জেলা: যশোর (Jashore), খুলনা বিভাগ (Khulna)'
  );
});



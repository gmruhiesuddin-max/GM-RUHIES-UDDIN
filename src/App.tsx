import { useEffect, useState } from 'react';
import { Download, Lock, LogIn, LogOut, Moon, Plus, Sun, Unlock } from 'lucide-react';
import {
  buildInitialServices,
  createInitialVaultState,
} from './data/initialServices';
import type {
  ClinicSettings,
  DepartmentKey,
  DischargeCertificateRecord,
  DoctorAppointment,
  DoctorProfile,
  MemoDepartmentType,
  MemoLineItem,
  MemoRecord,
  OperatorProfile,
  PaperSize,
  PatientProfile,
  PharmacyItem,
  PharmacySaleRecord,
  PrescriptionRecord,
  ServiceItem,
  VaultState,
} from './types/memo';
import {
  getActiveDeviceSecret,
  getVaultMeta,
  hasStoredVault,
  loadVaultWithPassphrase,
  saveEncryptedVault,
  saveVaultMeta,
  type VaultMeta,
} from './utils/cryptoVault';
import { formatDisplayDate, formatNumber, generateNextMemoNumber } from './utils/memoMath';
import {
  DEFAULT_ADMIN_USERNAME,
  ensureVaultOperators,
  getActivePersonalLoginOperator,
  isDefaultAdminSignedIn,
  isProtectedDefaultOperator,
  resolveActiveOperator,
} from './utils/operatorAuth';
import {
  confirmDoctorVisitRecord,
  deductPharmacyStock,
  ensureHospitalVault,
  findActiveAppointmentForSerial,
  findConfirmedAppointmentForSerial,
  hasDepartmentAccess,
  resolveAppointmentSerial,
  restorePharmacyStock,
  type DepartmentReportFilter,
} from './utils/hospitalLogic';
import { exportMemoToPdf } from './utils/pdfExport';
import { loadVaultFromFirestore, saveVaultToFirestore, subscribeVaultFromFirestore } from './firebase';
import { usePWAInstall } from './hooks/usePWAInstall';
import { MemoBuilder } from './components/MemoBuilder';
import { ServiceDashboard } from './components/ServiceDashboard';
import { MemoHistoryAndReturns } from './components/MemoHistoryAndReturns';
import { SecurityAndSettings } from './components/SecurityAndSettings';
import { PrintableMemoPreview } from './components/PrintableMemoPreview';
import { OperatorLoginOverlay } from './components/OperatorLoginOverlay';
import { PonguLogo } from './components/PonguLogo';
import { OutDoorReception } from './components/OutDoorReception';
import { DoctorsAndPrescriptions } from './components/DoctorsAndPrescriptions';
import { PharmacyDesk } from './components/PharmacyDesk';
import { DischargeDesk } from './components/DischargeDesk';
import { DepartmentReportsA4, PrintableDepartmentReportA4 } from './components/DepartmentReportsA4';

type ActiveTab =
  | 'reception'
  | 'appointments'
  | 'doctors'
  | 'memo'
  | 'pharmacy'
  | 'discharge'
  | 'services'
  | 'history'
  | 'reports'
  | 'settings';

function createBlankMemo(
  settings: ClinicSettings,
  nextSeq: number,
  operator?: OperatorProfile,
  memoType: MemoDepartmentType = 'Diagnostic'
): MemoRecord {
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: `memo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    memoNo: generateNextMemoNumber(nextSeq),
    memoType,
    patientId: '',
    date: today,
    patientName: '',
    sex: '',
    age: '',
    ageUnit: 'Years',
    address: '',
    mobile: '',
    requestedBy: '',
    items: [],
    advance: 0,
    advanceDate: '',
    discount: 0,
    paid: 0,
    returns: [],
    paperSize: settings.defaultPaperSize,
    notes: '',
    printedBy: operator?.displayName || settings.defaultOperator,
    createdByOperatorId: operator?.id,
    createdByUsername: operator?.username,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function getTabRequiredDept(tab: ActiveTab): DepartmentKey[] {
  switch (tab) {
    case 'reception':
    case 'appointments':
      return ['reception'];
    case 'doctors':
      return ['doctors'];
    case 'memo':
    case 'history':
      return ['diagnostic', 'hospital'];
    case 'pharmacy':
      return ['pharmacy'];
    case 'discharge':
      return ['hospital'];
    case 'services':
      return ['services'];
    case 'reports':
      return ['reports'];
    case 'settings':
      return ['settings'];
  }
}

function canOperatorAccessTab(op: OperatorProfile | undefined, tab: ActiveTab): boolean {
  if (!op) return false;
  return getTabRequiredDept(tab).some((dept) => hasDepartmentAccess(op, dept));
}

function resolveDefaultTabForOperator(
  op: OperatorProfile | undefined,
  requestedDept?: string | null
): ActiveTab {
  const deptMap: Record<string, ActiveTab> = {
    reception: 'reception',
    appointments: 'appointments',
    appointment: 'appointments',
    doctors: 'doctors',
    diagnostic: 'memo',
    hospital: 'memo',
    pharmacy: 'pharmacy',
    discharge: 'discharge',
    services: 'services',
    history: 'history',
    reports: 'reports',
    settings: 'settings',
    vault: 'settings',
  };
  if (requestedDept && deptMap[requestedDept]) {
    const candidate = deptMap[requestedDept];
    if (canOperatorAccessTab(op, candidate)) return candidate;
  }
  if (canOperatorAccessTab(op, 'memo')) return 'memo';
  const order: ActiveTab[] = [
    'reception',
    'appointments',
    'doctors',
    'pharmacy',
    'discharge',
    'services',
    'reports',
    'settings',
  ];
  return order.find((t) => canOperatorAccessTab(op, t)) ?? 'memo';
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('pongu_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [urlParams] = useState(() => {
    if (typeof window === 'undefined') {
      return { login: false, dept: null as string | null };
    }
    const p = new URLSearchParams(window.location.search);
    return {
      login: p.get('login') === '1',
      dept: p.get('dept'),
    };
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('memo');
  const [vault, setVault] = useState<VaultState | null>(null);
  const [vaultMeta, setVaultMeta] = useState<VaultMeta>(() => getVaultMeta());
  const [activePassphrase, setActivePassphrase] = useState<string | undefined>(undefined);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [unlockInput, setUnlockInput] = useState('');
  const [unlockError, setUnlockError] = useState('');
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const [draftMemo, setDraftMemo] = useState<MemoRecord | null>(null);
  const [editingMemoId, setEditingMemoId] = useState<string | null>(null);
  const [printTarget, setPrintTarget] = useState<{ memo: MemoRecord; size: PaperSize } | null>(null);
  const [printRxTarget, setPrintRxTarget] = useState<PrescriptionRecord | null>(null);
  const [printSaleTarget, setPrintSaleTarget] = useState<PharmacySaleRecord | null>(null);
  const [printDischargeTarget, setPrintDischargeTarget] = useState<DischargeCertificateRecord | null>(null);
  const [printReportFilter, setPrintReportFilter] = useState<DepartmentReportFilter | null>(null);
  const [activePrintSize, setActivePrintSize] = useState<PaperSize>('A5');

  const [operatorSessionAuthed, setOperatorSessionAuthed] = useState<boolean>(false);
  const [showOperatorSwitchModal, setShowOperatorSwitchModal] = useState<boolean>(false);
  const [forceLoginPrompt, setForceLoginPrompt] = useState<boolean>(urlParams.login);

  // Patient Context Handoff State across departments
  const [handoffPatientId, setHandoffPatientId] = useState<string>('');
  const [handoffDoctorId, setHandoffDoctorId] = useState<string>('');
  const [handoffAppointmentId, setHandoffAppointmentId] = useState<string>('');
  const [selectedReceptionPatientId, setSelectedReceptionPatientId] = useState<string>('');

  const { isInstallable, isInstalled, install } = usePWAInstall();

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('pongu_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('pongu_theme', 'light');
    }
  }, [darkMode]);

  useEffect(() => {
    const handleOn = () => setIsOnline(true);
    const handleOff = () => setIsOnline(false);
    window.addEventListener('online', handleOn);
    window.addEventListener('offline', handleOff);
    return () => {
      window.removeEventListener('online', handleOn);
      window.removeEventListener('offline', handleOff);
    };
  }, []);

  const hydrateLoadedVault = (loadedRaw: VaultState, secretUsed: string) => {
    const loaded = ensureHospitalVault(ensureVaultOperators(loadedRaw));
    const activeOp = resolveActiveOperator(loaded);
    const defaultMemoType: MemoDepartmentType =
      urlParams.dept === 'hospital' && hasDepartmentAccess(activeOp, 'hospital')
        ? 'Hospital'
        : hasDepartmentAccess(activeOp, 'diagnostic')
        ? 'Diagnostic'
        : 'Hospital';

    setVault(loaded);
    setActivePassphrase(secretUsed);
    setDraftMemo(createBlankMemo(loaded.settings, loaded.nextMemoSeq, activeOp, defaultMemoType));
    setActiveTab(resolveDefaultTabForOperator(activeOp, urlParams.dept));
  };

  useEffect(() => {
    const meta = getVaultMeta();
    setVaultMeta(meta);

    const secret = getActiveDeviceSecret();
    loadVaultWithPassphrase(secret)
      .then((loadedRaw) => loadVaultFromFirestore(loadedRaw))
      .catch(() => {
        const fallback = ensureHospitalVault(ensureVaultOperators(createInitialVaultState()));
        return loadVaultFromFirestore(fallback);
      })
      .then((finalLoaded) => {
        hydrateLoadedVault(finalLoaded, secret);
        void saveEncryptedVault(finalLoaded, secret, false);
      });

    const unsubscribe = subscribeVaultFromFirestore((cloudVault) => {
      if (cloudVault && typeof cloudVault === 'object') {
        const hydratedCloud = ensureHospitalVault(ensureVaultOperators(cloudVault));
        setVault(hydratedCloud);
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const persistVault = async (
    nextVault: VaultState,
    passOverride?: string,
    customFlag?: boolean
  ): Promise<void> => {
    setVault(nextVault);
    const pass = passOverride ?? activePassphrase ?? getActiveDeviceSecret();
    await saveEncryptedVault(nextVault, pass, customFlag ?? vaultMeta.hasCustomPassphrase);
    setVaultMeta(getVaultMeta());
    void saveVaultToFirestore(nextVault);
  };

  const handleUnlockVault = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockError('');
    try {
      const loadedRaw = await loadVaultWithPassphrase(unlockInput);
      hydrateLoadedVault(loadedRaw, unlockInput);
      setIsLocked(false);
      setUnlockInput('');
    } catch {
      setUnlockError('Invalid passphrase. Unable to decrypt local vault.');
    }
  };

  const triggerPrintWithSize = (size: PaperSize) => {
    setActivePrintSize(size);
    requestAnimationFrame(() => {
      setTimeout(() => {
        window.print();
      }, 60);
    });
  };

  const clearOtherPrintTargets = () => {
    setPrintTarget(null);
    setPrintRxTarget(null);
    setPrintSaleTarget(null);
    setPrintDischargeTarget(null);
    setPrintReportFilter(null);
  };

  const handlePrintMemo = (memoToPrint: MemoRecord, size: PaperSize) => {
    clearOtherPrintTargets();
    setPrintTarget({ memo: memoToPrint, size });
    triggerPrintWithSize(size);
  };

  // Service CRUD handlers (Default ID only)
  const handleAddService = (svc: Omit<ServiceItem, 'uid'>) => {
    if (!vault || !isDefaultAdminSignedIn(resolveActiveOperator(vault))) return;
    const newSvc: ServiceItem = {
      ...svc,
      uid: `svc-${svc.servId}-${Date.now()}`,
    };
    void persistVault({
      ...vault,
      services: [newSvc, ...vault.services],
    });
  };

  const handleUpdateService = (updated: ServiceItem) => {
    if (!vault || !isDefaultAdminSignedIn(resolveActiveOperator(vault))) return;
    void persistVault({
      ...vault,
      services: vault.services.map((s) => (s.uid === updated.uid ? updated : s)),
    });
  };

  const handleDeleteService = (uid: string) => {
    if (!vault || !isDefaultAdminSignedIn(resolveActiveOperator(vault))) return;
    void persistVault({
      ...vault,
      services: vault.services.filter((s) => s.uid !== uid),
    });
  };

  const handleAddServiceToDraft = (svc: ServiceItem) => {
    if (!vault || !draftMemo) return;
    const existingIdx = draftMemo.items.findIndex((i) => i.serviceUid === svc.uid);
    const nextItems =
      existingIdx >= 0
        ? draftMemo.items.map((item, idx) =>
            idx === existingIdx ? { ...item, quantity: item.quantity + 1 } : item
          )
        : [
            ...draftMemo.items,
            {
              uid: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              serviceUid: svc.uid,
              servId: svc.servId,
              serviceName: svc.name,
              category: svc.category,
              room: svc.room,
              unitPrice: svc.price,
              quantity: 1,
              returnedQty: 0,
            },
          ];
    setDraftMemo({
      ...draftMemo,
      items: nextItems,
      updatedAt: new Date().toISOString(),
    });
  };

  // Memo CRUD handlers
  const handleSaveMemo = (memoToSave: MemoRecord) => {
    if (!vault) return;
    const activeOp = resolveActiveOperator(vault);
    const requiredDept: DepartmentKey =
      memoToSave.memoType === 'Hospital' ? 'hospital' : 'diagnostic';
    if (!hasDepartmentAccess(activeOp, requiredDept)) return;

    const exists = vault.memos.some((m) => m.id === memoToSave.id);
    const nextMemos = exists
      ? vault.memos.map((m) => (m.id === memoToSave.id ? memoToSave : m))
      : [memoToSave, ...vault.memos];
    const nextSeq = exists ? vault.nextMemoSeq : vault.nextMemoSeq + 1;

    void persistVault({
      ...vault,
      memos: nextMemos,
      nextMemoSeq: nextSeq,
    });
    setEditingMemoId(memoToSave.id);
  };

  const handleUpdateSavedMemo = (updated: MemoRecord) => {
    if (!vault) return;
    const nextMemos = vault.memos.map((m) => (m.id === updated.id ? updated : m));
    void persistVault({
      ...vault,
      memos: nextMemos,
    });
    if (draftMemo && draftMemo.id === updated.id) {
      setDraftMemo(updated);
    }
  };

  const handleDeleteMemo = (id: string) => {
    if (!vault || !isDefaultAdminSignedIn(resolveActiveOperator(vault))) return;
    void persistVault({
      ...vault,
      memos: vault.memos.filter((m) => m.id !== id),
    });
    if (draftMemo && draftMemo.id === id) {
      setDraftMemo(createBlankMemo(vault.settings, vault.nextMemoSeq, resolveActiveOperator(vault)));
      setEditingMemoId(null);
    }
  };

  const handleNewMemo = () => {
    if (!vault) return;
    const activeOp = resolveActiveOperator(vault);
    const defaultType: MemoDepartmentType = hasDepartmentAccess(activeOp, 'diagnostic')
      ? 'Diagnostic'
      : 'Hospital';
    setDraftMemo(createBlankMemo(vault.settings, vault.nextMemoSeq, activeOp, defaultType));
    setEditingMemoId(null);
    setActiveTab('memo');
  };

  const handleLoadMemoIntoBuilder = (memo: MemoRecord) => {
    if (!vault || !isDefaultAdminSignedIn(resolveActiveOperator(vault))) return;
    setDraftMemo(memo);
    setEditingMemoId(memo.id);
    setActiveTab('memo');
  };

  // Out-Door Reception Handlers
  const handleSavePatient = (patient: PatientProfile, isNew: boolean) => {
    if (!vault) return;
    const activeOp = resolveActiveOperator(vault);
    if (!hasDepartmentAccess(activeOp, 'reception')) return;
    if (!isNew && !isDefaultAdminSignedIn(activeOp)) return;

    const current = vault.patients ?? [];
    const nextPatients = isNew
      ? [patient, ...current]
      : current.map((p) => (p.id === patient.id ? patient : p));
    void persistVault({
      ...vault,
      patients: nextPatients,
      nextPatientSeq: isNew ? (vault.nextPatientSeq ?? current.length + 1) + 1 : vault.nextPatientSeq,
    });
  };

  const handleCreateAppointment = (
    apptInput: Omit<DoctorAppointment, 'id' | 'appointmentNo' | 'serialNo' | 'createdAt' | 'updatedAt'> & {
      serialNo?: number;
    }
  ) => {
    if (!vault) return;
    const activeOp = resolveActiveOperator(vault);
    if (!hasDepartmentAccess(activeOp, 'reception')) return;

    const current = vault.appointments ?? [];
    const serialNo = resolveAppointmentSerial(
      apptInput.serialNo,
      current,
      apptInput.doctorId,
      apptInput.date
    );
    if (findActiveAppointmentForSerial(current, apptInput.doctorId, apptInput.date, serialNo)) {
      return;
    }
    const now = new Date().toISOString();
    const created: DoctorAppointment = {
      ...apptInput,
      id: `appt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      appointmentNo: `AP-${new Date().getFullYear()}-${String(current.length + 1).padStart(4, '0')}`,
      serialNo,
      collectedBy:
        apptInput.status === 'Confirmed'
          ? (apptInput.collectedBy || apptInput.confirmedBy || (activeOp?.displayName ?? vault.settings.defaultOperator))
          : apptInput.collectedBy,
      createdAt: now,
      updatedAt: now,
    };
    void persistVault({
      ...vault,
      appointments: [created, ...current],
    });
  };

  const handleConfirmVisit = (appointmentId: string) => {
    if (!vault) return;
    const activeOp = resolveActiveOperator(vault);
    if (!hasDepartmentAccess(activeOp, 'reception')) return;

    const current = vault.appointments ?? [];
    const target = current.find((a) => a.id === appointmentId);
    if (!target || target.status !== 'Pending') return;
    if (
      findConfirmedAppointmentForSerial(
        current,
        target.doctorId,
        target.date,
        target.serialNo,
        target.id
      )
    ) {
      return;
    }

    const actorName = activeOp?.displayName ?? vault.settings.defaultOperator;
    const nextAppts = current.map((a) =>
      a.id === appointmentId ? confirmDoctorVisitRecord(a, actorName) : a
    );
    void persistVault({
      ...vault,
      appointments: nextAppts,
    });
  };

  // Doctors & Prescriptions Handlers
  const handleSaveDoctor = (doctor: DoctorProfile, isNew: boolean) => {
    if (!vault || !isDefaultAdminSignedIn(resolveActiveOperator(vault))) return;
    const current = vault.doctors ?? [];
    const nextDoctors = isNew
      ? [doctor, ...current]
      : current.map((d) => (d.id === doctor.id ? doctor : d));
    void persistVault({ ...vault, doctors: nextDoctors });
  };

  const handleSavePrescription = (rx: PrescriptionRecord, isNew: boolean) => {
    if (!vault) return;
    const activeOp = resolveActiveOperator(vault);
    if (!hasDepartmentAccess(activeOp, 'doctors')) return;
    const current = vault.prescriptions ?? [];
    const nextRx = isNew ? [rx, ...current] : current.map((p) => (p.id === rx.id ? rx : p));
    const nextAppts = rx.appointmentId
      ? (vault.appointments ?? []).map((a) =>
          a.id === rx.appointmentId ? { ...a, status: 'Completed' as const } : a
        )
      : vault.appointments ?? [];
    void persistVault({
      ...vault,
      prescriptions: nextRx,
      appointments: nextAppts,
      nextRxSeq: isNew ? (vault.nextRxSeq ?? current.length + 1) + 1 : vault.nextRxSeq,
    });
  };

  const handleSendTestsToDiagnosticMemo = (
    patientId: string,
    doctorId: string,
    testNames: string[]
  ) => {
    if (!vault) return;
    const activeOp = resolveActiveOperator(vault);
    if (!hasDepartmentAccess(activeOp, 'diagnostic')) return;
    const patient = (vault.patients ?? []).find((p) => p.patientId === patientId);
    const doctor = (vault.doctors ?? []).find((d) => d.id === doctorId);

    const mappedLines: MemoLineItem[] = testNames.map((testName, idx) => {
      const q = testName.trim().toLowerCase();
      const matched = vault.services.find(
        (s) => s.status === 'Active' && s.name.toLowerCase().includes(q)
      );
      if (matched) {
        return {
          uid: `line-rx-${Date.now()}-${idx}`,
          serviceUid: matched.uid,
          servId: matched.servId,
          serviceName: matched.name,
          category: matched.category,
          room: matched.room,
          unitPrice: matched.price,
          quantity: 1,
          returnedQty: 0,
        };
      }
      return {
        uid: `line-rx-custom-${Date.now()}-${idx}`,
        serviceUid: 'custom',
        servId: 0,
        serviceName: testName,
        category: 'Pathology / Rx',
        room: '',
        unitPrice: 0,
        quantity: 1,
        returnedQty: 0,
      };
    });

    const freshMemo = createBlankMemo(vault.settings, vault.nextMemoSeq, activeOp, 'Diagnostic');
    setDraftMemo({
      ...freshMemo,
      patientId,
      doctorId,
      patientName: patient?.name ?? '',
      sex: patient?.sex ?? '',
      age: patient?.age ?? '',
      ageUnit: patient?.ageUnit ?? 'Years',
      mobile: patient?.mobile ?? '',
      address: patient?.address ?? '',
      requestedBy: doctor ? `${doctor.name} — ${doctor.qualification}` : '',
      items: mappedLines,
    });
    setEditingMemoId(null);
    setActiveTab('memo');
  };

  // Pharmacy Handlers
  const handleSavePharmacySale = (sale: PharmacySaleRecord) => {
    if (!vault) return;
    const activeOp = resolveActiveOperator(vault);
    if (!hasDepartmentAccess(activeOp, 'pharmacy')) return;
    const currentSales = vault.pharmacySales ?? [];
    const nextInventory = deductPharmacyStock(vault.pharmacyItems ?? [], sale.items);
    void persistVault({
      ...vault,
      pharmacySales: [sale, ...currentSales],
      pharmacyItems: nextInventory,
      nextPharmacySeq: (vault.nextPharmacySeq ?? currentSales.length + 1) + 1,
    });
  };

  const handleReturnPharmacySale = (saleId: string, returnQtyMap: Record<string, number>) => {
    if (!vault) return;
    const activeOp = resolveActiveOperator(vault);
    if (!hasDepartmentAccess(activeOp, 'pharmacy')) return;
    const target = (vault.pharmacySales ?? []).find((s) => s.id === saleId);
    if (!target) return;

    const nextInventory = restorePharmacyStock(
      vault.pharmacyItems ?? [],
      returnQtyMap,
      target.items
    );
    const nextSales = (vault.pharmacySales ?? []).map((s) => {
      if (s.id !== saleId) return s;
      return {
        ...s,
        items: s.items.map((line) => {
          const req = Math.max(0, Math.floor(returnQtyMap[line.lineId] ?? 0));
          const maxRet = Math.max(0, line.quantity - line.returnedQty);
          const actual = Math.min(req, maxRet);
          return { ...line, returnedQty: line.returnedQty + actual };
        }),
        updatedAt: new Date().toISOString(),
      };
    });

    void persistVault({
      ...vault,
      pharmacySales: nextSales,
      pharmacyItems: nextInventory,
    });
  };

  const handleSavePharmacyInventory = (item: PharmacyItem, isNew: boolean) => {
    if (!vault) return;
    const activeOp = resolveActiveOperator(vault);
    if (!hasDepartmentAccess(activeOp, 'pharmacy') && !isDefaultAdminSignedIn(activeOp)) return;
    const current = vault.pharmacyItems ?? [];
    const nextItems = isNew
      ? [item, ...current]
      : current.map((i) => (i.id === item.id ? item : i));
    void persistVault({ ...vault, pharmacyItems: nextItems });
  };

  // Discharge Handler
  const handleSaveDischarge = (cert: DischargeCertificateRecord) => {
    if (!vault) return;
    const activeOp = resolveActiveOperator(vault);
    if (!hasDepartmentAccess(activeOp, 'hospital')) return;
    const current = vault.discharges ?? [];
    void persistVault({
      ...vault,
      discharges: [cert, ...current],
      nextDischargeSeq: (vault.nextDischargeSeq ?? current.length + 1) + 1,
    });
  };

  // Cross-department Patient ID Handoff
  const handleOpenPatientInDepartment = (
    patientId: string,
    dept: DepartmentKey,
    options?: { doctorId?: string; appointmentId?: string; memoType?: MemoDepartmentType }
  ) => {
    if (!vault) return;
    const activeOp = resolveActiveOperator(vault);
    if (!hasDepartmentAccess(activeOp, dept)) return;

    setHandoffPatientId(patientId);
    if (options?.doctorId) setHandoffDoctorId(options.doctorId);
    if (options?.appointmentId) setHandoffAppointmentId(options.appointmentId);

    if (dept === 'doctors') {
      setActiveTab('doctors');
      return;
    }
    if (dept === 'pharmacy') {
      setActiveTab('pharmacy');
      return;
    }
    if (dept === 'hospital' && !options?.memoType) {
      setActiveTab('discharge');
      return;
    }
    if (dept === 'diagnostic' || (dept === 'hospital' && options?.memoType)) {
      const patient = (vault.patients ?? []).find((p) => p.patientId === patientId);
      const doctor = (vault.doctors ?? []).find((d) => d.id === options?.doctorId);
      const freshMemo = createBlankMemo(
        vault.settings,
        vault.nextMemoSeq,
        activeOp,
        options?.memoType ?? (dept === 'hospital' ? 'Hospital' : 'Diagnostic')
      );
      setDraftMemo({
        ...freshMemo,
        patientId,
        doctorId: options?.doctorId,
        patientName: patient?.name ?? '',
        sex: patient?.sex ?? '',
        age: patient?.age ?? '',
        ageUnit: patient?.ageUnit ?? 'Years',
        mobile: patient?.mobile ?? '',
        address: patient?.address ?? '',
        requestedBy: doctor ? `${doctor.name} — ${doctor.qualification}` : '',
      });
      setEditingMemoId(null);
      setActiveTab('memo');
    }
  };

  // Security & Settings handlers (Default ID only)
  const handleSaveSettings = async (nextSettings: ClinicSettings) => {
    if (!vault) return;
    const currentActive = resolveActiveOperator(vault);
    if (!isDefaultAdminSignedIn(currentActive)) return;
    const ops = vault.operators ?? [];
    const personalLoginOp = getActivePersonalLoginOperator(ops, vault.activeOperatorId);

    const effectiveSettings: ClinicSettings = personalLoginOp
      ? { ...nextSettings, defaultOperator: personalLoginOp.displayName }
      : nextSettings;

    let nextOperators = ops;
    if (
      !personalLoginOp &&
      currentActive &&
      !currentActive.passwordHash &&
      effectiveSettings.defaultOperator.trim() &&
      currentActive.displayName !== effectiveSettings.defaultOperator.trim()
    ) {
      nextOperators = ops.map((o) =>
        o.id === currentActive.id
          ? {
              ...o,
              displayName: effectiveSettings.defaultOperator.trim(),
              updatedAt: new Date().toISOString(),
            }
          : o
      );
    }

    const nextVault: VaultState = {
      ...vault,
      settings: effectiveSettings,
      operators: nextOperators,
    };
    await persistVault(nextVault);
    if (draftMemo && !editingMemoId) {
      setDraftMemo({
        ...draftMemo,
        paperSize: effectiveSettings.defaultPaperSize,
        printedBy: effectiveSettings.defaultOperator,
      });
    }
  };

  const handleSaveOperators = async (
    nextOperators: OperatorProfile[],
    nextActiveOperatorId?: string,
    nextRequireLogin?: boolean
  ) => {
    if (!vault) return;
    const actor = resolveActiveOperator(vault);
    if (!isDefaultAdminSignedIn(actor)) return;

    const protectedAdmin = (vault.operators ?? []).find((o) => isProtectedDefaultOperator(o));
    const hasProtectedAdminInNext = nextOperators.some((o) => isProtectedDefaultOperator(o));
    if (!hasProtectedAdminInNext) return;

    const sanitizedOperators = nextOperators.map((o) => {
      if (isProtectedDefaultOperator(o)) {
        return {
          ...o,
          id: protectedAdmin?.id ?? o.id,
          username: DEFAULT_ADMIN_USERNAME,
          active: true,
        };
      }
      return o;
    });

    const activeOp = resolveActiveOperator({
      operators: sanitizedOperators,
      activeOperatorId: nextActiveOperatorId ?? vault.activeOperatorId,
    });
    const resolvedActiveId = activeOp?.id;
    const nextSettings: ClinicSettings = activeOp
      ? { ...vault.settings, defaultOperator: activeOp.displayName }
      : vault.settings;

    const nextVault: VaultState = ensureHospitalVault({
      ...vault,
      settings: nextSettings,
      operators: sanitizedOperators,
      activeOperatorId: resolvedActiveId,
      requireOperatorLogin: nextRequireLogin ?? vault.requireOperatorLogin ?? false,
    });
    if (nextRequireLogin && !vault.requireOperatorLogin) {
      setOperatorSessionAuthed(true);
    }
    await persistVault(nextVault);

    if (activeOp && draftMemo && !editingMemoId) {
      setDraftMemo({
        ...draftMemo,
        printedBy: activeOp.displayName,
        createdByOperatorId: activeOp.id,
        createdByUsername: activeOp.username,
      });
    }
  };

  const handleOperatorAuthenticated = async (op: OperatorProfile) => {
    if (!vault) return;
    const nextVault: VaultState = {
      ...vault,
      activeOperatorId: op.id,
      settings: {
        ...vault.settings,
        defaultOperator: op.displayName,
      },
    };
    await persistVault(nextVault);
    setOperatorSessionAuthed(true);
    setForceLoginPrompt(false);
    setShowOperatorSwitchModal(false);

    setActiveTab((prev) =>
      urlParams.dept
        ? resolveDefaultTabForOperator(op, urlParams.dept)
        : canOperatorAccessTab(op, prev)
        ? prev
        : resolveDefaultTabForOperator(op)
    );

    if (draftMemo && !editingMemoId) {
      const nextMemoType: MemoDepartmentType =
        urlParams.dept === 'hospital' && hasDepartmentAccess(op, 'hospital')
          ? 'Hospital'
          : hasDepartmentAccess(op, 'diagnostic')
          ? 'Diagnostic'
          : 'Hospital';
      setDraftMemo({
        ...draftMemo,
        memoType: nextMemoType,
        printedBy: op.displayName,
        createdByOperatorId: op.id,
        createdByUsername: op.username,
      });
    }
  };

  const handleSetPassphrase = async (pass: string, lockOnStartup: boolean) => {
    if (!vault || !isDefaultAdminSignedIn(resolveActiveOperator(vault))) return;
    const nextMeta: VaultMeta = {
      hasCustomPassphrase: true,
      lockOnStartup,
      lastEncryptedAt: new Date().toISOString(),
    };
    saveVaultMeta(nextMeta);
    setVaultMeta(nextMeta);
    setActivePassphrase(pass);
    await saveEncryptedVault(vault, pass, true);
  };

  const handleClearPassphrase = async () => {
    if (!vault || !isDefaultAdminSignedIn(resolveActiveOperator(vault))) return;
    const deviceSecret = getActiveDeviceSecret();
    const nextMeta: VaultMeta = {
      hasCustomPassphrase: false,
      lockOnStartup: false,
      lastEncryptedAt: new Date().toISOString(),
    };
    saveVaultMeta(nextMeta);
    setVaultMeta(nextMeta);
    setActivePassphrase(deviceSecret);
    await saveEncryptedVault(vault, deviceSecret, false);
  };

  const handleExportBackup = async () => {
    if (!vault) return;
    const raw = localStorage.getItem('pongu_encrypted_vault_v1');
    if (!raw) return;
    const blob = new Blob([raw], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pongu_encrypted_vault_${new Date().toISOString().slice(0, 10)}.pongu.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = async (rawContent: string, pass?: string) => {
    if (!vault || !isDefaultAdminSignedIn(resolveActiveOperator(vault))) return;
    const { decryptPayload } = await import('./utils/cryptoVault');
    const candidatePass = pass ?? activePassphrase ?? getActiveDeviceSecret();
    const parsedRaw = await decryptPayload<VaultState>(rawContent, candidatePass);
    if (!parsedRaw || !Array.isArray(parsedRaw.services) || !Array.isArray(parsedRaw.memos)) {
      throw new Error('Invalid vault structure');
    }
    const parsed = ensureHospitalVault(ensureVaultOperators(parsedRaw));
    const activeOp = resolveActiveOperator(parsed);
    await persistVault(parsed, activePassphrase);
    setDraftMemo(createBlankMemo(parsed.settings, parsed.nextMemoSeq, activeOp));
    setEditingMemoId(null);
  };

  const handleResetDefaultServices = () => {
    if (!vault || !isDefaultAdminSignedIn(resolveActiveOperator(vault))) return;
    void persistVault({
      ...vault,
      services: buildInitialServices(),
    });
  };

  if (isLocked) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <PonguLogo heightClass="h-9" />
            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              aria-label="Toggle dark mode"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Lock className="w-5 h-5 text-slate-700 dark:text-slate-300" />
            Encrypted Offline Vault Locked
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Enter your local vault passphrase to decrypt PONGU memos and hospital records.
          </p>

          <form onSubmit={handleUnlockVault} className="mt-5 space-y-3">
            <div>
              <label htmlFor="unlock-pass" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Vault Passphrase
              </label>
              <input
                id="unlock-pass"
                type="password"
                autoFocus
                value={unlockInput}
                onChange={(e) => setUnlockInput(e.target.value)}
                placeholder="Enter passphrase"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            {unlockError && (
              <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                {unlockError}
              </p>
            )}
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 dark:bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 dark:hover:bg-sky-500"
            >
              <Unlock className="w-4 h-4" />
              Unlock Offline Vault
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (!vault || !draftMemo) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Decrypting local PONGU offline vault...
        </p>
      </div>
    );
  }

  const operators = vault.operators ?? [];
  const activeOperator = resolveActiveOperator(vault);
  const personalLoginOperator = getActivePersonalLoginOperator(operators, activeOperator?.id);
  const hasAnyPasswordedOperator = operators.some((o) => o.active && Boolean(o.passwordHash));
  const hasPasswordedOperator = Boolean(personalLoginOperator);
  const isDefaultAdmin = isDefaultAdminSignedIn(activeOperator);

  if (
    ((vault.requireOperatorLogin && hasPasswordedOperator) || forceLoginPrompt) &&
    !operatorSessionAuthed
  ) {
    return (
      <OperatorLoginOverlay
        mode="startup"
        targetDept={urlParams.dept}
        operators={operators}
        activeOperatorId={vault.activeOperatorId}
        settings={vault.settings}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
        onAuthenticated={(op) => void handleOperatorAuthenticated(op)}
        onUpdateOperators={(nextOps) => void handleSaveOperators(nextOps)}
        onEnterSetupWhenNoPassword={
          !hasAnyPasswordedOperator
            ? () => {
                setForceLoginPrompt(false);
                setOperatorSessionAuthed(true);
                setActiveTab('settings');
              }
            : undefined
        }
      />
    );
  }

  const navTabs: Array<{ id: ActiveTab; label: string; shortLabel: string }> = [
    { id: 'reception', label: 'Out-Door', shortLabel: 'Out-Door' },
    {
      id: 'appointments',
      label: 'Doctor Appointment & Visit Confirmation',
      shortLabel: 'Appointment & Visit',
    },
    { id: 'doctors', label: 'Doctors & Rx', shortLabel: 'Doctors' },
    { id: 'memo', label: 'Memo Desk', shortLabel: 'Memo' },
    { id: 'pharmacy', label: 'Pharmacy', shortLabel: 'Pharmacy' },
    { id: 'discharge', label: 'Discharge', shortLabel: 'Discharge' },
    { id: 'services', label: `Services (${vault.services.length})`, shortLabel: 'Services' },
    { id: 'history', label: `Memos (${vault.memos.length})`, shortLabel: 'Memos' },
    { id: 'reports', label: 'Reports (A4)', shortLabel: 'Reports' },
    { id: 'settings', label: 'Vault & IDs', shortLabel: 'Vault' },
  ];

  const permittedTabs = navTabs.filter((t) => canOperatorAccessTab(activeOperator, t.id));
  const effectiveActiveTab = canOperatorAccessTab(activeOperator, activeTab)
    ? activeTab
    : permittedTabs[0]?.id ?? 'memo';

  const canDiag = hasDepartmentAccess(activeOperator, 'diagnostic');
  const canHosp = hasDepartmentAccess(activeOperator, 'hospital');

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      <style>{`@media print { @page { size: ${activePrintSize} portrait; margin: ${
        activePrintSize === 'A5' ? '6mm' : '10mm'
      }; } }`}</style>

      {/* Top Navigation Bar */}
      <header className="relative md:sticky md:top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm no-print">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setActiveTab(permittedTabs[0]?.id ?? 'memo')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-left focus:outline-none"
          >
            <PonguLogo heightClass="h-7" />
            <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
              PONGU Clinic
            </span>
          </button>

          <nav
            className="hidden md:flex items-center gap-3 xl:gap-4 overflow-x-auto no-scrollbar"
            aria-label="Primary navigation"
          >
            {permittedTabs.map((tab) => {
              const active = effectiveActiveTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-2 text-[11px] xl:text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-slate-900 dark:border-sky-400 text-slate-900 dark:text-white'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            {(canDiag || canHosp) && (
              <button
                type="button"
                onClick={handleNewMemo}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                New Memo
              </button>
            )}
          </div>
        </div>

        {/* Mobile Navigation Strip */}
        <nav
          className="flex md:hidden items-center gap-2 overflow-x-auto px-4 pb-2.5 border-t border-slate-100 dark:border-slate-800/70 pt-2"
          aria-label="Mobile navigation"
        >
          {permittedTabs.map((tab) => {
            const active = effectiveActiveTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-sky-600'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {tab.shortLabel}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Workspace Utility Strip */}
      <div className="border-b border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900/60 no-print">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-400">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              {vault.settings.experienceLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span>{vault.settings.subtitle}</span>
            <span aria-hidden="true">·</span>
            <span>
              {isOnline ? 'Offline-Ready Local Vault' : 'Offline Mode Active'} · AES-256-GCM
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeOperator && (
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 text-xs">
                <span className="text-slate-500 dark:text-slate-400">Operator:</span>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {activeOperator.displayName}
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  (@{activeOperator.username})
                </span>
                <span
                  className={`text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded ${
                    isDefaultAdmin
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                  }`}
                >
                  {isDefaultAdmin ? 'Default ID' : 'Staff ID'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowOperatorSwitchModal(true)}
                  className="ml-1 inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/50 whitespace-nowrap"
                  title="Switch operator ID"
                >
                  <LogIn className="w-3 h-3" />
                  Switch User
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOperatorSessionAuthed(false);
                    setForceLoginPrompt(true);
                  }}
                  aria-label="Log out operator"
                  className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 whitespace-nowrap"
                  title="Log out and return to Staff Login screen"
                >
                  <LogOut className="w-3 h-3" />
                  Log Out
                </button>
              </div>
            )}
            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={install}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/50 px-3 py-1.5 text-xs font-semibold text-sky-800 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/60 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Install PC App
              </button>
            )}
            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {darkMode ? 'Light Mode' : 'Dark Mode'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Workspace */}
      <main
        className={`max-w-[1440px] mx-auto px-4 sm:px-6 py-6 ${
          effectiveActiveTab !== 'memo' &&
          effectiveActiveTab !== 'reception' &&
          effectiveActiveTab !== 'appointments'
            ? 'no-print'
            : ''
        }`}
      >
        {effectiveActiveTab === 'reception' && hasDepartmentAccess(activeOperator, 'reception') && (
          <OutDoorReception
            vault={vault}
            settings={vault.settings}
            activeOperatorName={activeOperator?.displayName ?? vault.settings.defaultOperator}
            isDefaultAdmin={isDefaultAdmin}
            canAccessDept={(dept) => hasDepartmentAccess(activeOperator, dept)}
            viewMode="registration"
            selectedPatientIdOverride={selectedReceptionPatientId}
            onSelectPatientId={setSelectedReceptionPatientId}
            onSwitchToAppointments={(pid) => {
              if (pid) setSelectedReceptionPatientId(pid);
              setActiveTab('appointments');
            }}
            onSavePatient={handleSavePatient}
            onCreateAppointment={handleCreateAppointment}
            onConfirmVisit={handleConfirmVisit}
            onOpenPatientInDepartment={handleOpenPatientInDepartment}
          />
        )}

        {effectiveActiveTab === 'appointments' && hasDepartmentAccess(activeOperator, 'reception') && (
          <OutDoorReception
            vault={vault}
            settings={vault.settings}
            activeOperatorName={activeOperator?.displayName ?? vault.settings.defaultOperator}
            isDefaultAdmin={isDefaultAdmin}
            canAccessDept={(dept) => hasDepartmentAccess(activeOperator, dept)}
            viewMode="appointments"
            selectedPatientIdOverride={selectedReceptionPatientId}
            onSelectPatientId={setSelectedReceptionPatientId}
            onSwitchToRegistration={() => setActiveTab('reception')}
            onSavePatient={handleSavePatient}
            onCreateAppointment={handleCreateAppointment}
            onConfirmVisit={handleConfirmVisit}
            onOpenPatientInDepartment={handleOpenPatientInDepartment}
          />
        )}

        {effectiveActiveTab === 'doctors' && hasDepartmentAccess(activeOperator, 'doctors') && (
          <DoctorsAndPrescriptions
            vault={vault}
            settings={vault.settings}
            activeOperatorName={activeOperator?.displayName ?? vault.settings.defaultOperator}
            isDefaultAdmin={isDefaultAdmin}
            preselectedPatientId={handoffPatientId}
            preselectedDoctorId={handoffDoctorId}
            preselectedAppointmentId={handoffAppointmentId}
            canSendToDiagnostic={canDiag}
            canSendToPharmacy={hasDepartmentAccess(activeOperator, 'pharmacy')}
            onSaveDoctor={handleSaveDoctor}
            onSavePrescription={handleSavePrescription}
            onSendTestsToDiagnosticMemo={handleSendTestsToDiagnosticMemo}
            onOpenPatientInDepartment={handleOpenPatientInDepartment}
            onPrintRx={(rx) => {
              clearOtherPrintTargets();
              setPrintRxTarget(rx);
              triggerPrintWithSize('A4');
            }}
          />
        )}

        {effectiveActiveTab === 'memo' && (canDiag || canHosp) && (
          <MemoBuilder
            memo={draftMemo}
            services={vault.services}
            settings={vault.settings}
            operators={operators}
            lockedOperator={personalLoginOperator}
            patients={vault.patients ?? []}
            doctors={vault.doctors ?? []}
            allowDiagnostic={canDiag}
            allowHospital={canHosp}
            isEditingExisting={Boolean(editingMemoId)}
            onChangeMemo={setDraftMemo}
            onSaveMemo={handleSaveMemo}
            onNewMemo={handleNewMemo}
            onExportPdf={(m, size) => exportMemoToPdf(m, vault.settings, size)}
            onPrint={(size) =>
              handlePrintMemo(
                !editingMemoId && personalLoginOperator
                  ? { ...draftMemo, printedBy: personalLoginOperator.displayName }
                  : draftMemo,
                size
              )
            }
            onOpenReturnModal={() => setActiveTab('history')}
          />
        )}

        {effectiveActiveTab === 'pharmacy' && hasDepartmentAccess(activeOperator, 'pharmacy') && (
          <PharmacyDesk
            vault={vault}
            settings={vault.settings}
            activeOperatorName={activeOperator?.displayName ?? vault.settings.defaultOperator}
            isDefaultAdmin={isDefaultAdmin}
            preselectedPatientId={handoffPatientId}
            preselectedDoctorId={handoffDoctorId}
            onSaveSale={handleSavePharmacySale}
            onReturnSale={handleReturnPharmacySale}
            onSaveInventoryItem={handleSavePharmacyInventory}
            onPrintSale={(sale) => {
              clearOtherPrintTargets();
              setPrintSaleTarget(sale);
              triggerPrintWithSize('A4');
            }}
          />
        )}

        {effectiveActiveTab === 'discharge' && hasDepartmentAccess(activeOperator, 'hospital') && (
          <DischargeDesk
            vault={vault}
            settings={vault.settings}
            activeOperatorName={activeOperator?.displayName ?? vault.settings.defaultOperator}
            preselectedPatientId={handoffPatientId}
            preselectedDoctorId={handoffDoctorId}
            onSaveDischarge={handleSaveDischarge}
            onPrintDischarge={(cert) => {
              clearOtherPrintTargets();
              setPrintDischargeTarget(cert);
              triggerPrintWithSize('A4');
            }}
          />
        )}

        {effectiveActiveTab === 'services' && hasDepartmentAccess(activeOperator, 'services') && (
          <ServiceDashboard
            services={vault.services}
            isDefaultAdmin={isDefaultAdmin}
            onAddService={handleAddService}
            onUpdateService={handleUpdateService}
            onDeleteService={handleDeleteService}
            onAddToActiveMemo={handleAddServiceToDraft}
          />
        )}

        {effectiveActiveTab === 'history' && (canDiag || canHosp) && (
          <MemoHistoryAndReturns
            memos={vault.memos}
            settings={vault.settings}
            activeOperatorName={activeOperator?.displayName}
            isDefaultAdmin={isDefaultAdmin}
            onLoadMemo={handleLoadMemoIntoBuilder}
            onUpdateMemo={handleUpdateSavedMemo}
            onDeleteMemo={handleDeleteMemo}
            onExportPdf={(m, size) => exportMemoToPdf(m, vault.settings, size)}
            onPrintMemo={(m, size) => handlePrintMemo(m, size)}
          />
        )}

        {effectiveActiveTab === 'reports' && hasDepartmentAccess(activeOperator, 'reports') && (
          <DepartmentReportsA4
            vault={vault}
            activeOperatorName={activeOperator?.displayName ?? vault.settings.defaultOperator}
            onPrintA4Report={(filter) => {
              clearOtherPrintTargets();
              setPrintReportFilter(filter);
              triggerPrintWithSize('A4');
            }}
          />
        )}

        {effectiveActiveTab === 'settings' && hasDepartmentAccess(activeOperator, 'settings') && (
          <SecurityAndSettings
            settings={vault.settings}
            vaultMeta={vaultMeta}
            operators={operators}
            activeOperatorId={activeOperator?.id}
            isDefaultAdmin={isDefaultAdmin}
            requireOperatorLogin={Boolean(vault.requireOperatorLogin)}
            onSaveSettings={handleSaveSettings}
            onSaveOperators={handleSaveOperators}
            onSwitchOperatorRequest={() => setShowOperatorSwitchModal(true)}
            onSetPassphrase={handleSetPassphrase}
            onClearPassphrase={handleClearPassphrase}
            onLockNow={() => setIsLocked(true)}
            onExportEncryptedBackup={handleExportBackup}
            onImportEncryptedBackup={handleImportBackup}
            onResetDefaultServices={handleResetDefaultServices}
          />
        )}
      </main>

      {showOperatorSwitchModal && (
        <OperatorLoginOverlay
          mode="modal"
          operators={operators}
          activeOperatorId={activeOperator?.id}
          settings={vault.settings}
          onAuthenticated={(op) => void handleOperatorAuthenticated(op)}
          onCancel={() => setShowOperatorSwitchModal(false)}
        />
      )}

      {/* Hidden Print Containers */}
      {effectiveActiveTab !== 'memo' && printTarget && (
        <div className="hidden print:block print-only-container">
          <PrintableMemoPreview
            memo={printTarget.memo}
            settings={vault.settings}
            paperSize={printTarget.size}
          />
        </div>
      )}

      {printReportFilter && (
        <div className="hidden print:block print-only-container">
          <PrintableDepartmentReportA4
            vault={vault}
            filter={printReportFilter}
            activeOperatorName={activeOperator?.displayName ?? vault.settings.defaultOperator}
          />
        </div>
      )}

      {printRxTarget && (
        <div className="hidden print:block print-only-container p-6 text-xs text-slate-900 bg-white">
          <h2 className="font-display text-lg font-bold">
            {vault.settings.clinicName} — Out-Door Prescription ({printRxTarget.rxNo})
          </h2>
          <p className="mt-1">
            Patient: <strong>{printRxTarget.patientName}</strong> ({printRxTarget.patientId}) ·{' '}
            Date: {formatDisplayDate(printRxTarget.date)} · Consultant: {printRxTarget.doctorName}
          </p>
          <p className="mt-1">
            Vitals: {printRxTarget.vitals} · Diagnosis: {printRxTarget.diagnosis || '—'}
          </p>
          <ol className="mt-3 list-decimal list-inside space-y-1">
            {printRxTarget.medicines.map((m) => (
              <li key={m.id}>
                <strong>{m.medicineName} {m.strength}</strong> — {m.dosage} · {m.duration} ({m.instruction})
              </li>
            ))}
          </ol>
          {printRxTarget.advisedTests.length > 0 && (
            <p className="mt-3">
              <strong>Advised Tests:</strong> {printRxTarget.advisedTests.join(', ')}
            </p>
          )}
        </div>
      )}

      {printSaleTarget && (
        <div className="hidden print:block print-only-container p-6 text-xs text-slate-900 bg-white">
          <h2 className="font-display text-lg font-bold">
            {vault.settings.clinicName} — Hospital Pharmacy Memo ({printSaleTarget.invoiceNo})
          </h2>
          <p className="mt-1">
            Patient: <strong>{printSaleTarget.patientName}</strong>{' '}
            {printSaleTarget.patientId ? `(${printSaleTarget.patientId})` : ''} · Date:{' '}
            {formatDisplayDate(printSaleTarget.date)}
          </p>
          <ul className="mt-3 space-y-1">
            {printSaleTarget.items.map((l) => (
              <li key={l.lineId}>
                {l.medicineName} × {l.quantity - l.returnedQty} = {formatNumber((l.quantity - l.returnedQty) * l.unitPrice)} Tk
              </li>
            ))}
          </ul>
          <p className="mt-3 font-bold">
            Paid: {formatNumber(printSaleTarget.paid)} Tk · Printed By: {printSaleTarget.printedBy}
          </p>
        </div>
      )}

      {printDischargeTarget && (
        <div className="hidden print:block print-only-container p-6 text-xs text-slate-900 bg-white">
          <h2 className="font-display text-lg font-bold">
            {vault.settings.clinicName} — Discharge Certificate ({printDischargeTarget.certificateNo})
          </h2>
          <p className="mt-1">
            Patient: <strong>{printDischargeTarget.patientName}</strong> ({printDischargeTarget.patientId}) ·{' '}
            Admit: {formatDisplayDate(printDischargeTarget.admissionDate)} · Disch:{' '}
            {formatDisplayDate(printDischargeTarget.dischargeDate)}
          </p>
          <p className="mt-2">
            <strong>Final Diagnosis:</strong> {printDischargeTarget.finalDiagnosis}
          </p>
          <p className="mt-1">
            <strong>Condition at Discharge:</strong> {printDischargeTarget.conditionAtDischarge} ·{' '}
            Consultant: {printDischargeTarget.doctorName}
          </p>
          {printDischargeTarget.treatmentGiven && (
            <p className="mt-1">
              <strong>Treatment / OT:</strong> {printDischargeTarget.treatmentGiven}
            </p>
          )}
          {printDischargeTarget.dischargeMedicines && (
            <p className="mt-1 whitespace-pre-line">
              <strong>Medicines:</strong> {printDischargeTarget.dischargeMedicines}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

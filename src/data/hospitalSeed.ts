import type { DoctorProfile, PharmacyItem } from '../types/memo';
import { DEFAULT_DOCTORS } from './initialServices';

export function buildInitialDoctors(): DoctorProfile[] {
  const now = '2026-12-16T08:00:00.000Z';
  const presetDetails: Record<string, { qual: string; spec: string; room: string; fee: number; schedule: string }> = {
    'Professor Dr A H M Abdur Rouf, MBBS BCS(HEALTH) MPH D.(ORTHO), (D.U)': {
      qual: 'MBBS, BCS (Health), MPH, D.(Ortho) (D.U)',
      spec: 'Orthopaedic & Trauma Surgery',
      room: '201',
      fee: 1000,
      schedule: 'Sat–Thu · 9:00 AM – 2:00 PM',
    },
    'Dr Md Abdur Rashid': {
      qual: 'MBBS, MS (Ortho)',
      spec: 'Orthopaedic & Spine',
      room: '202',
      fee: 800,
      schedule: 'Sat–Thu · 10:00 AM – 3:00 PM',
    },
    'Dr AR Shimul': {
      qual: 'MBBS, D-Ortho',
      spec: 'Orthopaedic & Joint Care',
      room: '203',
      fee: 700,
      schedule: 'Sun–Thu · 4:00 PM – 8:00 PM',
    },
    'Dr Shajedur Reja Faruki': {
      qual: 'MBBS, FCPS (Surgery)',
      spec: 'General & Trauma Surgery',
      room: '204',
      fee: 800,
      schedule: 'Sat–Wed · 5:00 PM – 9:00 PM',
    },
  };

  return DEFAULT_DOCTORS.map((rawName, idx) => {
    const meta = presetDetails[rawName];
    const parts = rawName.split(',');
    const cleanName = parts[0].trim();
    const fallbackQual = parts.slice(1).join(',').trim() || 'MBBS';
    const baseFee = meta?.fee ?? 700;
    return {
      id: `doc-seed-${idx + 1}`,
      name: cleanName,
      qualification: meta?.qual ?? fallbackQual,
      specialty: meta?.spec ?? 'Consultant Specialist',
      room: meta?.room ?? String(201 + (idx % 8)),
      visitFee: baseFee,
      newVisitFee: baseFee,
      oldVisitFee: Math.max(200, Math.round(baseFee * 0.6)),
      schedule: meta?.schedule ?? 'Daily · 10:00 AM – 2:00 PM',
      phone: '',
      bio: 'Senior Out-Door & Hospital Consultant',
      active: true,
      createdAt: now,
      updatedAt: now,
    };
  });
}

export function buildInitialPharmacyItems(): PharmacyItem[] {
  const rows: Array<[string, string, string, string, string, number, number]> = [
    ['MED-101', 'Napa Extend 665mg', 'Paracetamol', 'Tablet', '665mg', 2, 500],
    ['MED-102', 'Sergel 20mg', 'Esomeprazole', 'Capsule', '20mg', 7, 400],
    ['MED-103', 'Tory 90mg', 'Etoricoxib', 'Tablet', '90mg', 14, 300],
    ['MED-104', 'Cef-3 200mg', 'Cefixime', 'Capsule', '200mg', 35, 240],
    ['MED-105', 'Amdocal 5mg', 'Amlodipine', 'Tablet', '5mg', 5, 320],
    ['MED-106', 'Coralcal-D', 'Calcium + Vit D3', 'Tablet', '500mg+200IU', 12, 350],
    ['MED-107', 'Neuro-B', 'Vitamin B1+B6+B12', 'Tablet', '100+200+200', 10, 280],
    ['MED-108', 'Ceftriaxone 1g Inj', 'Ceftriaxone IV/IM', 'Injection', '1gm Vial', 190, 90],
    ['MED-109', 'Ketorolac 30mg Inj', 'Ketorolac Tromethamine', 'Injection', '30mg/ml', 45, 120],
    ['MED-110', 'Voltalin Gel 50g', 'Diclofenac Diethylamine', 'Gel', '50gm Tube', 110, 85],
    ['MED-111', 'Ciprocin 500mg', 'Ciprofloxacin', 'Tablet', '500mg', 15, 250],
    ['MED-112', 'Azith 500mg', 'Azithromycin', 'Tablet', '500mg', 35, 200],
    ['MED-113', 'Fexo 120mg', 'Fexofenadine', 'Tablet', '120mg', 9, 300],
    ['MED-114', 'Normal Saline 0.9%', 'Sodium Chloride IV', 'IV Fluid', '500ml Bag', 95, 100],
  ];

  return rows.map(([sku, name, genericName, form, strength, unitPrice, stock], idx) => ({
    id: `pharm-seed-${idx + 1}`,
    sku,
    name,
    genericName,
    form,
    strength,
    unitPrice,
    stock,
    batchNo: `B26-${101 + idx}`,
    expiryDate: '2028-12-31',
    active: true,
  }));
}

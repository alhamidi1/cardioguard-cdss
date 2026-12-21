import { PRESET_PATIENTS, PatientFacts } from '../engine/cdss';

export type VisitStatus = 'Waiting' | 'In Consult' | 'Completed';

export interface ClinicVisit {
  facts: PatientFacts;
  displayName: string;
  queueNumber: string;
  arrivalTime: string;
  chiefComplaint: string;
  bpjsNo: string;
  visitStatus: VisitStatus;
  signedBy?: string;
  signedAt?: string;
  checkedActions: string[];
}

const STORAGE_KEY = 'cardioguard_visits_v2';

const PRESET_META: Record<
  string,
  Pick<ClinicVisit, 'displayName' | 'queueNumber' | 'arrivalTime' | 'chiefComplaint' | 'bpjsNo' | 'visitStatus'>
> = {
  'PKM-YOG-2026-042': {
    displayName: 'Tn. Budi Santoso',
    queueNumber: 'A-01',
    arrivalTime: '07:42',
    chiefComplaint: 'Chest tightness when walking uphill; BP follow-up',
    bpjsNo: '0002-1845-9201',
    visitStatus: 'In Consult',
  },
  'PKM-YOG-2026-019': {
    displayName: 'Ny. Siti Rahmawati',
    queueNumber: 'A-02',
    arrivalTime: '08:05',
    chiefComplaint: 'Routine BP & cholesterol check; mild fatigue',
    bpjsNo: '0001-7392-4418',
    visitStatus: 'Waiting',
  },
  'PKM-YOG-2026-007': {
    displayName: 'Sdr. Andi Pratama',
    queueNumber: 'A-03',
    arrivalTime: '08:18',
    chiefComplaint: 'Annual adult health screening (ILP Klaster 3)',
    bpjsNo: '0003-5521-0934',
    visitStatus: 'Completed',
  },
  'PKM-YOG-2026-088': {
    displayName: 'Ny. Kartini Wijaya',
    queueNumber: 'A-04',
    arrivalTime: '08:27',
    chiefComplaint: 'Severe headache & dizziness; BP recheck',
    bpjsNo: '0001-9043-6612',
    visitStatus: 'Waiting',
  },
};

export function createSeedVisits(): ClinicVisit[] {
  return PRESET_PATIENTS.map((p, idx) => {
    const meta = PRESET_META[p.patient_id];
    const displayName = meta?.displayName ?? p.name.replace(/\s*\([^)]*\)\s*/g, '').trim();
    return {
      facts: { ...p, name: displayName },
      displayName,
      queueNumber: meta?.queueNumber ?? `A-0${idx + 1}`,
      arrivalTime: meta?.arrivalTime ?? '08:30',
      chiefComplaint: meta?.chiefComplaint ?? 'General cardiovascular screening',
      bpjsNo: meta?.bpjsNo ?? `0004-0000-00${idx + 1}`,
      visitStatus: meta?.visitStatus ?? 'Waiting',
      signedBy: meta?.visitStatus === 'Completed' ? 'dr. Ahmad Fauzi' : undefined,
      signedAt: meta?.visitStatus === 'Completed' ? '08:31 WIB' : undefined,
      checkedActions: [],
    };
  });
}

export function loadVisits(): ClinicVisit[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedVisits();
    const parsed = JSON.parse(raw) as ClinicVisit[];
    if (!Array.isArray(parsed) || parsed.length === 0) return createSeedVisits();
    return parsed;
  } catch {
    return createSeedVisits();
  }
}

export function saveVisits(visits: ClinicVisit[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(visits));
  } catch {
    // Ignore storage quota errors in restricted browsers
  }
}

export function resetVisits(): ClinicVisit[] {
  const seed = createSeedVisits();
  saveVisits(seed);
  return seed;
}

export function createNewVisit(
  existingCount: number,
  input: {
    name: string;
    age: number;
    sex: 'M' | 'F';
    sbp: number;
    dbp: number;
    chiefComplaint: string;
    bpjsNo?: string;
  }
): ClinicVisit {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const seq = String(100 + existingCount + 1);
  const id = `PKM-YOG-2026-${seq}`;
  const qNum = `A-${String(existingCount + 1).padStart(2, '0')}`;
  const cleanName = input.name.trim() || 'New Patient';

  return {
    facts: {
      patient_id: id,
      name: cleanName,
      age: Math.max(20, Math.min(85, input.age || 45)),
      sex: input.sex,
      sbp: Math.max(80, Math.min(240, input.sbp || 120)),
      dbp: Math.max(50, Math.min(150, input.dbp || 80)),
      on_bp_meds: false,
      total_chol: 200,
      hdl_chol: 50,
      bmi: 24.0,
      fasting_glucose: 96,
      diabetes: false,
      smoker: false,
      chest_pain_type: 0,
      exang: false,
      oldpeak: 0,
      slope: 1,
      restecg: 0,
      thalach: null,
      ca: null,
      thal: null,
      atrial_risk_flag: false,
    },
    displayName: cleanName,
    queueNumber: qNum,
    arrivalTime: `${hh}:${mm}`,
    chiefComplaint: input.chiefComplaint.trim() || 'Cardiovascular risk screening',
    bpjsNo: input.bpjsNo?.trim() || `0004-2026-${seq}0`,
    visitStatus: 'Waiting',
    checkedActions: [],
  };
}

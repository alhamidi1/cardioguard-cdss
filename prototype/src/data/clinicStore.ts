import { PRESET_PATIENTS, PatientFacts } from '../engine/cdss';

export type VisitStatus = 'Waiting' | 'Ready for GP' | 'In Consult' | 'Completed';
export type PharmacyStatus = 'None' | 'Pending Dispense' | 'Dispensed';
export type ReferralStatus = 'None' | 'Referred' | 'Accepted';

export type CareTeamStepId = 'nurse' | 'doctor' | 'pharmacy' | 'specialist' | 'satusehat';

export interface CareTeamStepMeta {
  id: CareTeamStepId;
  stepNumber: number;
  label: string;
  clinician: string;
}

export const CARE_TEAM_STEPS: CareTeamStepMeta[] = [
  { id: 'nurse', stepNumber: 1, label: '1. Nurse Intake', clinician: 'Ns. Ratna Dewi' },
  { id: 'doctor', stepNumber: 2, label: '2. Doctor Plan', clinician: 'dr. Ahmad Fauzi' },
  { id: 'pharmacy', stepNumber: 3, label: '3. Pharmacy Rx', clinician: 'apt. Dini Kusuma' },
  { id: 'specialist', stepNumber: 4, label: '4. Heart Specialist', clinician: 'dr. Hendra Gunawan, Sp.JP' },
  { id: 'satusehat', stepNumber: 5, label: '5. SATUSEHAT Sync', clinician: 'Rizky Pratama, RMIK' },
];

export interface ClinicVisit {
  facts: PatientFacts;
  displayName: string;
  queueNumber: string;
  arrivalTime: string;
  chiefComplaint: string;
  bpjsNo: string;
  visitStatus: VisitStatus;
  pharmacyStatus: PharmacyStatus;
  referralStatus: ReferralStatus;
  fhirSynced: boolean;
  triagedAt?: string;
  signedBy?: string;
  signedAt?: string;
  dispensedAt?: string;
  referralAcceptedAt?: string;
  fhirSyncedAt?: string;
  checkedActions: string[];
}

const STORAGE_KEY = 'cardioguard_visits_v4';

const PRESET_META: Record<
  string,
  Pick<
    ClinicVisit,
    | 'displayName'
    | 'queueNumber'
    | 'arrivalTime'
    | 'chiefComplaint'
    | 'bpjsNo'
    | 'visitStatus'
    | 'pharmacyStatus'
    | 'referralStatus'
    | 'fhirSynced'
    | 'triagedAt'
    | 'signedBy'
    | 'signedAt'
    | 'fhirSyncedAt'
  >
> = {
  'PKM-YOG-2026-042': {
    displayName: 'Tn. Budi Santoso',
    queueNumber: 'A-01',
    arrivalTime: '07:42',
    chiefComplaint: 'Chest tightness when walking uphill; BP follow-up',
    bpjsNo: '0002-1845-9201',
    visitStatus: 'Ready for GP',
    pharmacyStatus: 'None',
    referralStatus: 'None',
    fhirSynced: false,
    triagedAt: '07:49 WIB',
  },
  'PKM-YOG-2026-019': {
    displayName: 'Ny. Siti Rahmawati',
    queueNumber: 'A-02',
    arrivalTime: '08:05',
    chiefComplaint: 'Routine BP & cholesterol check; mild fatigue',
    bpjsNo: '0001-7392-4418',
    visitStatus: 'Waiting',
    pharmacyStatus: 'None',
    referralStatus: 'None',
    fhirSynced: false,
  },
  'PKM-YOG-2026-007': {
    displayName: 'Sdr. Andi Pratama',
    queueNumber: 'A-03',
    arrivalTime: '08:18',
    chiefComplaint: 'Annual adult health screening (ILP Klaster 3)',
    bpjsNo: '0003-5521-0934',
    visitStatus: 'Completed',
    pharmacyStatus: 'None',
    referralStatus: 'None',
    fhirSynced: true,
    triagedAt: '08:22 WIB',
    signedBy: 'dr. Ahmad Fauzi',
    signedAt: '08:31 WIB',
    fhirSyncedAt: '08:34 WIB',
  },
  'PKM-YOG-2026-088': {
    displayName: 'Ny. Kartini Wijaya',
    queueNumber: 'A-04',
    arrivalTime: '08:27',
    chiefComplaint: 'Severe headache & dizziness; BP recheck',
    bpjsNo: '0001-9043-6612',
    visitStatus: 'Completed',
    pharmacyStatus: 'Pending Dispense',
    referralStatus: 'Referred',
    fhirSynced: false,
    triagedAt: '08:30 WIB',
    signedBy: 'dr. Ahmad Fauzi',
    signedAt: '08:41 WIB',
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
      pharmacyStatus: meta?.pharmacyStatus ?? 'None',
      referralStatus: meta?.referralStatus ?? 'None',
      fhirSynced: meta?.fhirSynced ?? false,
      triagedAt: meta?.triagedAt,
      signedBy: meta?.signedBy,
      signedAt: meta?.signedAt,
      fhirSyncedAt: meta?.fhirSyncedAt,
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

export function createNewVisit(
  existingCount: number,
  input: {
    name: string;
    age: number;
    sex: 'M' | 'F';
    sbp: number;
    dbp: number;
    chiefComplaint: string;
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
    chiefComplaint: input.chiefComplaint.trim() || 'Heart risk checkup',
    bpjsNo: `0004-2026-${seq}0`,
    visitStatus: 'Waiting',
    pharmacyStatus: 'None',
    referralStatus: 'None',
    fhirSynced: false,
    checkedActions: [],
  };
}

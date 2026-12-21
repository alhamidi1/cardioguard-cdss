import { PRESET_PATIENTS, PatientFacts } from '../engine/cdss';

export type ClinicianRole = 'doctor' | 'nurse' | 'pharmacist' | 'cardiologist' | 'admin';

export interface ClinicianProfile {
  id: ClinicianRole;
  name: string;
  shortRole: string;
  unit: string;
  initials: string;
}

export const CLINICIANS: Record<ClinicianRole, ClinicianProfile> = {
  doctor: {
    id: 'doctor',
    name: 'dr. Ahmad Fauzi',
    shortRole: 'GP',
    unit: 'General Practitioner • Klaster 3',
    initials: 'AF',
  },
  nurse: {
    id: 'nurse',
    name: 'Ns. Ratna Dewi, S.Kep',
    shortRole: 'Nurse',
    unit: 'Puskesmas Nurse • Triage',
    initials: 'RD',
  },
  pharmacist: {
    id: 'pharmacist',
    name: 'apt. Dini Kusuma, S.Farm',
    shortRole: 'Pharm',
    unit: 'Clinical Pharmacist • Pharmacy',
    initials: 'DK',
  },
  cardiologist: {
    id: 'cardiologist',
    name: 'dr. Hendra Gunawan, Sp.JP',
    shortRole: 'Sp.JP',
    unit: 'Cardiologist • Referral Hospital',
    initials: 'HG',
  },
  admin: {
    id: 'admin',
    name: 'Rizky Pratama, A.Md.RMIK',
    shortRole: 'RMIK',
    unit: 'Medical Records & SATUSEHAT',
    initials: 'RP',
  },
};

export type VisitStatus = 'Waiting' | 'Ready for GP' | 'In Consult' | 'Completed';
export type PharmacyStatus = 'None' | 'Pending Dispense' | 'Dispensed';
export type ReferralStatus = 'None' | 'Referred' | 'Accepted';

export interface SoapNote {
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
}

export interface CustomMedOrder {
  id: string;
  drug: string;
  dosage: string;
  frequency: string;
  indication: string;
  status: 'Ordered' | 'Dispensed';
  orderedBy: string;
  orderedAt: string;
}

export interface TimelineEvent {
  id: string;
  time: string;
  actor: string;
  role: string;
  title: string;
  detail: string;
  type: 'triage' | 'consult' | 'rx' | 'referral' | 'fhir' | 'vitals';
}

export interface PriorVitalRecord {
  date: string;
  sbp: number;
  dbp: number;
  total_chol: number | null;
  hdl_chol: number | null;
  bmi: number;
  fasting_glucose: number | null;
}

export interface ClinicVisit {
  facts: PatientFacts;
  displayName: string;
  dob: string;
  allergies: string[];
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
  soapNote: SoapNote;
  customMedOrders: CustomMedOrder[];
  timeline: TimelineEvent[];
  priorVitals: PriorVitalRecord[];
}

const STORAGE_KEY = 'cardioguard_ehr_visits_v5';
const CLINICIAN_STORAGE_KEY = 'cardioguard_active_clinician_v5';

export function getPatientInitials(name: string): string {
  const cleaned = name.replace(/^(Tn\.|Ny\.|Sdr\.|dr\.|Ns\.|apt\.)\s*/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PT';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function formatTimeWib(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} WIB`;
}

export function makeTimelineEvent(
  actor: ClinicianProfile,
  title: string,
  detail: string,
  type: TimelineEvent['type'],
  timeOverride?: string
): TimelineEvent {
  return {
    id: `tl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    time: timeOverride ?? formatTimeWib(),
    actor: actor.name,
    role: actor.shortRole,
    title,
    detail,
    type,
  };
}

const PRESET_META: Record<
  string,
  Omit<ClinicVisit, 'facts' | 'checkedActions' | 'soapNote' | 'customMedOrders'>
> = {
  'PKM-YOG-2026-042': {
    displayName: 'Tn. Budi Santoso',
    dob: '12-Apr-1968',
    allergies: ['No Known Drug Allergies'],
    queueNumber: 'A-01',
    arrivalTime: '07:42',
    chiefComplaint: 'Chest tightness when walking uphill; BP follow-up',
    bpjsNo: '0002-1845-9201',
    visitStatus: 'Ready for GP',
    pharmacyStatus: 'Pending Dispense',
    referralStatus: 'None',
    fhirSynced: false,
    triagedAt: '07:49 WIB',
    priorVitals: [
      { date: '18-Sep-2026', sbp: 158, dbp: 94, total_chol: 254, hdl_chol: 38, bmi: 28.1, fasting_glucose: 128 },
      { date: '12-Jun-2026', sbp: 152, dbp: 92, total_chol: 248, hdl_chol: 39, bmi: 27.8, fasting_glucose: 124 },
    ],
    timeline: [
      {
        id: 'tl-budi-2',
        time: '07:49 WIB',
        actor: 'Ns. Ratna Dewi, S.Kep',
        role: 'Nurse',
        title: 'Triage completed & routed to GP',
        detail: 'BP 164/98 mmHg, TC 262 / HDL 36 mg/dL, FBG 134 mg/dL, BMI 28.4. Exercise chest tightness flagged.',
        type: 'triage',
      },
      {
        id: 'tl-budi-1',
        time: '07:42 WIB',
        actor: 'Registration Desk',
        role: 'Intake',
        title: 'Checked in to Klaster 3 queue',
        detail: 'Queue A-01 • BPJS 0002-1845-9201 • Adult & Elderly Screening Clinic.',
        type: 'vitals',
      },
    ],
  },
  'PKM-YOG-2026-019': {
    displayName: 'Ny. Siti Rahmawati',
    dob: '24-Aug-1974',
    allergies: ['Penicillin (mild rash)'],
    queueNumber: 'A-02',
    arrivalTime: '08:05',
    chiefComplaint: 'Routine BP & cholesterol check; mild fatigue',
    bpjsNo: '0001-7392-4418',
    visitStatus: 'Waiting',
    pharmacyStatus: 'None',
    referralStatus: 'None',
    fhirSynced: false,
    priorVitals: [
      { date: '05-Aug-2026', sbp: 142, dbp: 88, total_chol: 238, hdl_chol: 47, bmi: 26.5, fasting_glucose: 109 },
    ],
    timeline: [
      {
        id: 'tl-siti-1',
        time: '08:05 WIB',
        actor: 'Registration Desk',
        role: 'Intake',
        title: 'Checked in to Klaster 3 queue',
        detail: 'Queue A-02 • Allergy alert: Penicillin (mild rash). Awaiting triage nurse review.',
        type: 'vitals',
      },
    ],
  },
  'PKM-YOG-2026-007': {
    displayName: 'Sdr. Andi Pratama',
    dob: '03-Nov-1992',
    allergies: ['No Known Drug Allergies'],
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
    priorVitals: [
      { date: '10-Dec-2025', sbp: 114, dbp: 72, total_chol: 174, hdl_chol: 56, bmi: 22.0, fasting_glucose: 88 },
    ],
    timeline: [
      {
        id: 'tl-andi-3',
        time: '08:34 WIB',
        actor: 'Rizky Pratama, A.Md.RMIK',
        role: 'RMIK',
        title: 'SATUSEHAT FHIR R4 synced',
        detail: 'Encounter, Observations, Conditions, and RiskAssessment transmitted.',
        type: 'fhir',
      },
      {
        id: 'tl-andi-2',
        time: '08:31 WIB',
        actor: 'dr. Ahmad Fauzi',
        role: 'GP',
        title: 'Encounter signed & completed',
        detail: 'Low 10-year CVD risk (<10%). Continue healthy habits & annual screening.',
        type: 'consult',
      },
      {
        id: 'tl-andi-1',
        time: '08:22 WIB',
        actor: 'Ns. Ratna Dewi, S.Kep',
        role: 'Nurse',
        title: 'Triage completed',
        detail: 'BP 116/74 mmHg, BMI 22.3, FBG 90 mg/dL — all within normal range.',
        type: 'triage',
      },
    ],
  },
  'PKM-YOG-2026-088': {
    displayName: 'Ny. Kartini Wijaya',
    dob: '19-Jan-1962',
    allergies: ['Sulfonamides (hives)'],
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
    priorVitals: [
      { date: '02-Nov-2026', sbp: 172, dbp: 106, total_chol: 226, hdl_chol: 43, bmi: 27.2, fasting_glucose: 126 },
      { date: '15-Aug-2026', sbp: 166, dbp: 102, total_chol: 222, hdl_chol: 44, bmi: 27.0, fasting_glucose: 122 },
    ],
    timeline: [
      {
        id: 'tl-kartini-3',
        time: '08:41 WIB',
        actor: 'dr. Ahmad Fauzi',
        role: 'GP',
        title: 'Urgent Sp.JP referral & Rx routed',
        detail: 'Hypertensive crisis (188/116 mmHg). Routed to RSUD Cardiology & Outpatient Pharmacy.',
        type: 'referral',
      },
      {
        id: 'tl-kartini-2',
        time: '08:30 WIB',
        actor: 'Ns. Ratna Dewi, S.Kep',
        role: 'Nurse',
        title: 'Urgent triage alert raised',
        detail: 'BP 188/116 mmHg with headache/dizziness. Prioritized for immediate GP review.',
        type: 'triage',
      },
      {
        id: 'tl-kartini-1',
        time: '08:27 WIB',
        actor: 'Registration Desk',
        role: 'Intake',
        title: 'Checked in to Klaster 3 queue',
        detail: 'Queue A-04 • Allergy alert: Sulfonamides (hives).',
        type: 'vitals',
      },
    ],
  },
};

export function createSeedVisits(): ClinicVisit[] {
  return PRESET_PATIENTS.map((p, idx) => {
    const meta = PRESET_META[p.patient_id];
    const displayName = meta?.displayName ?? p.name.replace(/\s*\([^)]*\)\s*/g, '').trim();
    return {
      facts: { ...p, name: displayName },
      displayName,
      dob: meta?.dob ?? `01-Jan-${2026 - p.age}`,
      allergies: meta?.allergies ?? ['No Known Drug Allergies'],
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
      dispensedAt: meta?.dispensedAt,
      referralAcceptedAt: meta?.referralAcceptedAt,
      fhirSyncedAt: meta?.fhirSyncedAt,
      checkedActions: [],
      soapNote: { subjective: '', objective: '', assessment: '', plan: '' },
      customMedOrders: [],
      timeline: meta?.timeline ?? [],
      priorVitals: meta?.priorVitals ?? [],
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

export function loadActiveClinician(): ClinicianRole {
  try {
    const val = window.localStorage.getItem(CLINICIAN_STORAGE_KEY) as ClinicianRole | null;
    if (val && val in CLINICIANS) return val;
  } catch {
    // Ignore storage errors
  }
  return 'doctor';
}

export function saveActiveClinician(role: ClinicianRole): void {
  try {
    window.localStorage.setItem(CLINICIAN_STORAGE_KEY, role);
  } catch {
    // Ignore storage errors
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
    allergies?: string;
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
  const clampedAge = Math.max(20, Math.min(85, input.age || 45));
  const birthYear = 2026 - clampedAge;
  const allergyList = input.allergies?.trim()
    ? input.allergies.split(',').map((s) => s.trim()).filter(Boolean)
    : ['No Known Drug Allergies'];

  return {
    facts: {
      patient_id: id,
      name: cleanName,
      age: clampedAge,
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
    dob: `15-Jun-${birthYear}`,
    allergies: allergyList,
    queueNumber: qNum,
    arrivalTime: `${hh}:${mm}`,
    chiefComplaint: input.chiefComplaint.trim() || 'Cardiovascular risk screening',
    bpjsNo: input.bpjsNo?.trim() || `0004-2026-${seq}0`,
    visitStatus: 'Waiting',
    pharmacyStatus: 'None',
    referralStatus: 'None',
    fhirSynced: false,
    checkedActions: [],
    soapNote: { subjective: '', objective: '', assessment: '', plan: '' },
    customMedOrders: [],
    priorVitals: [],
    timeline: [
      {
        id: `tl-new-${Date.now()}`,
        time: `${hh}:${mm} WIB`,
        actor: 'Registration Desk',
        role: 'Intake',
        title: `Checked in to Klaster 3 queue (${qNum})`,
        detail: `Initial BP ${input.sbp}/${input.dbp} mmHg • ${input.chiefComplaint.trim() || 'Routine CVD screening'}.`,
        type: 'vitals',
      },
    ],
  };
}

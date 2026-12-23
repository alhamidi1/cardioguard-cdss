import { PRESET_PATIENTS, PatientFacts } from '../engine/cdss';
import { calculateAgeFromDob, formatDobDisplay, normalizeDobToIso } from '../utils/dob';

export type ClinicianRole = 'doctor' | 'nurse' | 'pharmacist' | 'cardiologist' | 'admin';

export interface RolePermissions {
  homeRoute: '/' | '/pharmacy' | '/referrals' | '/satusehat';
  canRegister: boolean;
  canEditVitals: boolean;
  canTriage: boolean;
  canSignSoap: boolean;
  canOrderMeds: boolean;
  canRouteReferral: boolean;
  canDispense: boolean;
  canAcceptReferral: boolean;
  canSyncFhir: boolean;
}

export interface ClinicianProfile {
  id: ClinicianRole;
  name: string;
  title: string;
  shortRole: string;
  unit: string;
  initials: string;
  accentFrom: string;
  accentTo: string;
  badgeClass: string;
  permissionSummary: string[];
  permissions: RolePermissions;
}

export const CLINICIANS: Record<ClinicianRole, ClinicianProfile> = {
  nurse: {
    id: 'nurse',
    name: 'Ns. Ratna Dewi, S.Kep',
    title: 'Puskesmas Nurse',
    shortRole: 'Nurse',
    unit: 'Triage Desk • Klaster 3',
    initials: 'RD',
    accentFrom: 'from-sky-500',
    accentTo: 'to-blue-600',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    permissionSummary: ['Register patients', 'Edit vitals & labs', 'Route to GP'],
    permissions: {
      homeRoute: '/',
      canRegister: true,
      canEditVitals: true,
      canTriage: true,
      canSignSoap: false,
      canOrderMeds: false,
      canRouteReferral: false,
      canDispense: false,
      canAcceptReferral: false,
      canSyncFhir: false,
    },
  },
  doctor: {
    id: 'doctor',
    name: 'dr. Ahmad Fauzi',
    title: 'General Practitioner',
    shortRole: 'GP',
    unit: 'Outpatient Clinic • Klaster 3',
    initials: 'AF',
    accentFrom: 'from-teal-500',
    accentTo: 'to-emerald-600',
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
    permissionSummary: ['Edit vitals & ECG', 'Sign SOAP & prescribe', 'Route Sp.JP referral'],
    permissions: {
      homeRoute: '/',
      canRegister: true,
      canEditVitals: true,
      canTriage: false,
      canSignSoap: true,
      canOrderMeds: true,
      canRouteReferral: true,
      canDispense: false,
      canAcceptReferral: false,
      canSyncFhir: false,
    },
  },
  pharmacist: {
    id: 'pharmacist',
    name: 'apt. Dini Kusuma, S.Farm',
    title: 'Clinical Pharmacist',
    shortRole: 'Pharm',
    unit: 'Outpatient Pharmacy Unit',
    initials: 'DK',
    accentFrom: 'from-amber-500',
    accentTo: 'to-orange-600',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    permissionSummary: ['Read-only charts & labs', 'Allergy check', 'Verify & dispense Rx'],
    permissions: {
      homeRoute: '/pharmacy',
      canRegister: false,
      canEditVitals: false,
      canTriage: false,
      canSignSoap: false,
      canOrderMeds: false,
      canRouteReferral: false,
      canDispense: true,
      canAcceptReferral: false,
      canSyncFhir: false,
    },
  },
  cardiologist: {
    id: 'cardiologist',
    name: 'dr. Hendra Gunawan, Sp.JP',
    title: 'Cardiologist (Sp.JP)',
    shortRole: 'Sp.JP',
    unit: 'RSUD Cardiology Clinic',
    initials: 'HG',
    accentFrom: 'from-rose-500',
    accentTo: 'to-red-600',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    permissionSummary: ['Review ECG & risk CF', 'View referral letter', 'Accept Sp.JP referral'],
    permissions: {
      homeRoute: '/referrals',
      canRegister: false,
      canEditVitals: false,
      canTriage: false,
      canSignSoap: false,
      canOrderMeds: false,
      canRouteReferral: false,
      canDispense: false,
      canAcceptReferral: true,
      canSyncFhir: false,
    },
  },
  admin: {
    id: 'admin',
    name: 'Rizky Pratama, A.Md.RMIK',
    title: 'Medical Records & QA',
    shortRole: 'RMIK',
    unit: 'Coding & SATUSEHAT Unit',
    initials: 'RP',
    accentFrom: 'from-indigo-500',
    accentTo: 'to-violet-600',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    permissionSummary: ['Audit ICD-10 codes', 'Export FHIR R4 JSON', 'Sync to SATUSEHAT'],
    permissions: {
      homeRoute: '/satusehat',
      canRegister: false,
      canEditVitals: false,
      canTriage: false,
      canSignSoap: false,
      canOrderMeds: false,
      canRouteReferral: false,
      canDispense: false,
      canAcceptReferral: false,
      canSyncFhir: true,
    },
  },
};

export const CLINICIAN_ORDER: ClinicianRole[] = ['nurse', 'doctor', 'pharmacist', 'cardiologist', 'admin'];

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

const STORAGE_KEY = 'cardioguard_ehr_visits_v6';
const SESSION_ROLE_KEY = 'cardioguard_session_role_v6';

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
    dob: '1968-04-12',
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
      { date: '08-Mar-2026', sbp: 148, dbp: 89, total_chol: 241, hdl_chol: 41, bmi: 27.4, fasting_glucose: 119 },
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
    dob: '1974-08-24',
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
      { date: '14-May-2026', sbp: 138, dbp: 86, total_chol: 232, hdl_chol: 48, bmi: 26.1, fasting_glucose: 106 },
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
    dob: '1992-11-03',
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
    dob: '1962-01-19',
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
      { date: '01-May-2026', sbp: 160, dbp: 98, total_chol: 218, hdl_chol: 45, bmi: 26.8, fasting_glucose: 120 },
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
    const dob = normalizeDobToIso(meta?.dob ?? p.dob, p.age);
    const computedAge = calculateAgeFromDob(dob);
    return {
      facts: { ...p, name: displayName, dob, age: computedAge },
      displayName,
      dob,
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
    return parsed.map((v) => {
      const dob = normalizeDobToIso(v.dob ?? v.facts?.dob, v.facts?.age);
      const age = calculateAgeFromDob(dob);
      return {
        ...v,
        dob,
        facts: { ...v.facts, dob, age },
      };
    });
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

export function loadSignedInRole(): ClinicianRole | null {
  try {
    const hashQuery = window.location.hash.includes('?') ? window.location.hash.split('?')[1] : '';
    const params = new URLSearchParams(hashQuery);
    const qRole = params.get('role') as ClinicianRole | null;
    if (qRole && qRole in CLINICIANS) {
      window.sessionStorage.setItem(SESSION_ROLE_KEY, qRole);
      return qRole;
    }
    const stored = window.sessionStorage.getItem(SESSION_ROLE_KEY) as ClinicianRole | null;
    if (stored && stored in CLINICIANS) return stored;
  } catch {
    // Ignore storage errors
  }
  return null;
}

export function saveSignedInRole(role: ClinicianRole | null): void {
  try {
    if (!role) window.sessionStorage.removeItem(SESSION_ROLE_KEY);
    else window.sessionStorage.setItem(SESSION_ROLE_KEY, role);
  } catch {
    // Ignore storage errors
  }
}

export function createNewVisit(
  existingCount: number,
  input: {
    name: string;
    dob: string;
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
  const dob = normalizeDobToIso(input.dob, 45, now);
  const calculatedAge = calculateAgeFromDob(dob, now);
  const allergyList = input.allergies?.trim()
    ? input.allergies.split(',').map((s) => s.trim()).filter(Boolean)
    : ['No Known Drug Allergies'];

  return {
    facts: {
      patient_id: id,
      name: cleanName,
      dob,
      age: calculatedAge,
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
    dob,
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
        detail: `DOB ${formatDobDisplay(dob)} (${calculatedAge}y) • Initial BP ${input.sbp}/${input.dbp} mmHg • ${input.chiefComplaint.trim() || 'Routine CVD screening'}.`,
        type: 'vitals',
      },
    ],
  };
}

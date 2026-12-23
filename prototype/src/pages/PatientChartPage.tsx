import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  CloudUpload,
  Copy,
  Download,
  FileJson,
  FileText,
  Pill,
  Plus,
  Printer,
  RotateCcw,
  Send,
  ShieldCheck,
  Stethoscope,
  X,
  XCircle,
} from 'lucide-react';
import {
  CLINICAL_RULES,
  GOAL_LABELS,
  HypothesisId,
  PatientFacts,
  RiskTier,
  generateFhirBundle,
  runBackwardChaining,
  runForwardChaining,
} from '../engine/cdss';
import {
  ClinicVisit,
  ClinicianProfile,
  ClinicianRole,
  CustomMedOrder,
  SoapNote,
  formatTimeWib,
  getPatientInitials,
} from '../data/clinicStore';
import {
  ACTION_GROUP_LABELS,
  ActionGroupKey,
  VitalFlag,
  buildDefaultSoapDraft,
  buildGroupedActions,
  deriveRecommendedMedications,
  getBmiFlag,
  getBpFlag,
  getCholFlag,
  getGlucoseFlag,
  getHdlFlag,
} from '../utils/clinicalActions';
import { formatDobDisplay, getTodayIso } from '../utils/dob';
import {
  CircularRiskGauge,
  RiskFactorBars,
  RoleLockNotice,
  TrendSparkline,
} from '../components/ClinicalVisuals';

export type ChartTab = 'summary' | 'vitals' | 'soap' | 'meds' | 'referral' | 'rules';

interface PatientChartPageProps {
  visit: ClinicVisit;
  activeTab: ChartTab;
  activeClinician: ClinicianProfile;
  onChangeTab: (tab: ChartTab) => void;
  onSwitchRole: (role: ClinicianRole) => void;
  onUpdateFacts: (facts: PatientFacts) => void;
  onUpdateDob: (dobIso: string) => void;
  onSaveVitalsToTimeline: (summary: string) => void;
  onToggleAction: (actionId: string) => void;
  onSaveSoapNote: (note: SoapNote, finalize: boolean) => void;
  onAddCustomMed: (order: Omit<CustomMedOrder, 'id' | 'status' | 'orderedBy' | 'orderedAt'>) => void;
  onMarkReadyForGp: () => void;
  onDispenseMeds: () => void;
  onRouteReferral: () => void;
  onAcceptReferral: () => void;
  onSyncSatusehat: () => void;
}

const RISK_PILL: Record<RiskTier, string> = {
  Low: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Moderate: 'bg-amber-50 text-amber-800 border-amber-200',
  High: 'bg-rose-50 text-rose-800 border-rose-200',
};

const FlagBadge: React.FC<{ flag: VitalFlag | null }> = ({ flag }) => {
  if (!flag || flag.tone === 'normal') return null;
  return (
    <span
      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
        flag.tone === 'critical'
          ? 'border-rose-200 bg-rose-50 text-rose-700'
          : 'border-amber-200 bg-amber-50 text-amber-800'
      }`}
    >
      {flag.label}
    </span>
  );
};

export const PatientChartPage: React.FC<PatientChartPageProps> = ({
  visit,
  activeTab,
  activeClinician,
  onChangeTab,
  onSwitchRole,
  onUpdateFacts,
  onUpdateDob,
  onSaveVitalsToTimeline,
  onToggleAction,
  onSaveSoapNote,
  onAddCustomMed,
  onMarkReadyForGp,
  onDispenseMeds,
  onRouteReferral,
  onAcceptReferral,
  onSyncSatusehat,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerEcgOpen, setDrawerEcgOpen] = useState(false);
  const [goal, setGoal] = useState<HypothesisId>('H_URGENT_REFERRAL');
  const [showAllRules, setShowAllRules] = useState(false);
  const [copiedFhir, setCopiedFhir] = useState(false);
  const [soapSavedToast, setSoapSavedToast] = useState<string | null>(null);
  const [allergyChecked, setAllergyChecked] = useState(false);
  const [doseChecked, setDoseChecked] = useState(false);

  const [newDrug, setNewDrug] = useState('');
  const [newDosage, setNewDosage] = useState('1 tablet');
  const [newFreq, setNewFreq] = useState('Oral once daily');
  const [newIndication, setNewIndication] = useState('');

  const perms = activeClinician.permissions;
  const patient = visit.facts;
  const fc = useMemo(() => runForwardChaining(patient), [patient]);
  const bc = useMemo(() => runBackwardChaining(patient, goal), [patient, goal]);
  const groupedActions = useMemo(() => buildGroupedActions(fc), [fc]);
  const recMeds = useMemo(() => deriveRecommendedMedications(fc), [fc]);
  const fhirBundle = useMemo(() => generateFhirBundle(patient, fc), [patient, fc]);
  const fhirJson = useMemo(() => JSON.stringify(fhirBundle, null, 2), [fhirBundle]);
  const fhirEntries = useMemo(
    () => (Array.isArray(fhirBundle.entry) ? fhirBundle.entry : []),
    [fhirBundle]
  );

  const defaultSoap = useMemo(() => buildDefaultSoapDraft(visit, fc), [visit, fc]);
  const [soapDraft, setSoapDraft] = useState<SoapNote>(() =>
    visit.soapNote.subjective || visit.soapNote.objective || visit.soapNote.assessment || visit.soapNote.plan
      ? visit.soapNote
      : defaultSoap
  );

  useEffect(() => {
    const hasSaved =
      visit.soapNote.subjective ||
      visit.soapNote.objective ||
      visit.soapNote.assessment ||
      visit.soapNote.plan;
    setSoapDraft(hasSaved ? visit.soapNote : buildDefaultSoapDraft(visit, runForwardChaining(visit.facts)));
    setAllergyChecked(false);
    setDoseChecked(false);
  }, [visit.facts.patient_id]);

  const useLipids = patient.total_chol !== null && patient.hdl_chol !== null;
  const urgentProven = fc.fired_rules.some((r) => r.rule_id === 'R01' || r.rule_id === 'R26');
  const hasAllergy = !visit.allergies.every((a) => a.toLowerCase().includes('no known'));

  const bpFlag = getBpFlag(patient.sbp, patient.dbp);
  const cholFlag = getCholFlag(patient.total_chol);
  const hdlFlag = getHdlFlag(patient.hdl_chol, patient.sex);
  const fbgFlag = getGlucoseFlag(patient.fasting_glucose, patient.diabetes);
  const bmiFlag = getBmiFlag(patient.bmi);

  // Longitudinal sparkline arrays (oldest → today)
  const bpSeries = useMemo(() => {
    const hist = [...visit.priorVitals].reverse().map((v) => v.sbp);
    return [...hist, patient.sbp];
  }, [visit.priorVitals, patient.sbp]);

  const cholSeries = useMemo(() => {
    const hist = [...visit.priorVitals]
      .reverse()
      .map((v) => v.total_chol)
      .filter((n): n is number => n !== null);
    if (patient.total_chol !== null) return [...hist, patient.total_chol];
    return hist.length > 0 ? hist : [0];
  }, [visit.priorVitals, patient.total_chol]);

  const update = <K extends keyof PatientFacts>(key: K, value: PatientFacts[K]) => {
    if (!perms.canEditVitals) return;
    onUpdateFacts({ ...patient, [key]: value });
  };

  const handleCopyFhir = async () => {
    try {
      await navigator.clipboard.writeText(fhirJson);
      setCopiedFhir(true);
      window.setTimeout(() => setCopiedFhir(false), 1800);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  const handleDownloadFhir = () => {
    const blob = new Blob([fhirJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${patient.patient_id}_satusehat_fhir_r4.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveSoap = (finalize: boolean) => {
    if (!perms.canSignSoap) return;
    onSaveSoapNote(soapDraft, finalize);
    setSoapSavedToast(finalize ? `Signed & finalized at ${formatTimeWib()}` : `Draft saved at ${formatTimeWib()}`);
    window.setTimeout(() => setSoapSavedToast(null), 2600);
  };

  const handleAddMedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!perms.canOrderMeds || !newDrug.trim()) return;
    onAddCustomMed({
      drug: newDrug.trim(),
      dosage: newDosage.trim() || '1 tablet',
      frequency: newFreq.trim() || 'Oral once daily',
      indication: newIndication.trim() || 'Physician prescribed',
    });
    setNewDrug('');
    setNewIndication('');
  };

  const fhirResourceCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    fhirEntries.forEach((entry: { resource?: { resourceType?: string } }) => {
      const rt = entry?.resource?.resourceType ?? 'Resource';
      counts[rt] = (counts[rt] ?? 0) + 1;
    });
    return Object.entries(counts);
  }, [fhirEntries]);

  const cellHighlight = (tone?: VitalFlag['tone']) => {
    if (tone === 'critical') return 'bg-rose-50/90 text-rose-900 font-semibold';
    if (tone === 'warn') return 'bg-amber-50/80 text-amber-900 font-medium';
    return 'text-slate-800';
  };

  const groupOrder: ActionGroupKey[] = ['referral', 'medications', 'lifestyle', 'monitoring'];

  const careTasks: {
    id: string;
    label: string;
    owner: string;
    roleReq: ClinicianRole;
    done: boolean;
    allowed: boolean;
    meta: string;
    actionLabel: string;
    onClick: () => void;
  }[] = [
    {
      id: 'nurse',
      label: 'Nurse Triage & Vitals',
      owner: 'Ns. Ratna Dewi, S.Kep',
      roleReq: 'nurse',
      done: visit.visitStatus !== 'Waiting',
      allowed: perms.canTriage,
      meta: visit.triagedAt ?? 'Pending',
      actionLabel: visit.visitStatus !== 'Waiting' ? 'Completed' : 'Mark Ready',
      onClick: onMarkReadyForGp,
    },
    {
      id: 'doctor',
      label: 'GP Consultation & SOAP',
      owner: 'dr. Ahmad Fauzi',
      roleReq: 'doctor',
      done: visit.visitStatus === 'Completed',
      allowed: perms.canSignSoap,
      meta: visit.signedAt ?? 'Pending',
      actionLabel: visit.visitStatus === 'Completed' ? 'Signed' : 'Open SOAP',
      onClick: () => onChangeTab('soap'),
    },
    {
      id: 'pharmacy',
      label: 'Pharmacy Dispense',
      owner: 'apt. Dini Kusuma, S.Farm',
      roleReq: 'pharmacist',
      done: visit.pharmacyStatus === 'Dispensed',
      allowed: perms.canDispense,
      meta: visit.dispensedAt ?? (recMeds.length > 0 ? 'Pending Rx' : 'No Rx needed'),
      actionLabel: visit.pharmacyStatus === 'Dispensed' ? 'Dispensed' : 'Dispense',
      onClick: onDispenseMeds,
    },
    {
      id: 'specialist',
      label: 'Cardiology Referral (Sp.JP)',
      owner: 'dr. Hendra Gunawan, Sp.JP',
      roleReq: visit.referralStatus === 'None' ? 'doctor' : 'cardiologist',
      done: visit.referralStatus === 'Accepted',
      allowed: visit.referralStatus === 'None' ? perms.canRouteReferral : perms.canAcceptReferral,
      meta:
        visit.referralAcceptedAt ??
        (visit.referralStatus === 'Referred' ? 'Referred' : urgentProven ? 'Recommended' : 'Not required'),
      actionLabel:
        visit.referralStatus === 'Accepted'
          ? 'Accepted'
          : visit.referralStatus === 'Referred'
          ? 'Accept'
          : 'Route',
      onClick: () => (visit.referralStatus === 'None' ? onRouteReferral() : onAcceptReferral()),
    },
    {
      id: 'fhir',
      label: 'SATUSEHAT FHIR R4 Sync',
      owner: 'Rizky Pratama, A.Md.RMIK',
      roleReq: 'admin',
      done: visit.fhirSynced,
      allowed: perms.canSyncFhir,
      meta: visit.fhirSyncedAt ?? 'Not synced',
      actionLabel: visit.fhirSynced ? 'Synced' : 'Sync Now',
      onClick: onSyncSatusehat,
    },
  ];

  const completedTasksCount = careTasks.filter((t) => t.done).length;

  return (
    <div className="space-y-5">
      {/* ELEVATED HERO PATIENT BANNER */}
      <section className="bento-card p-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-start gap-4 min-w-0">
            <div
              className={`flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl text-base font-bold text-white shadow-md ${
                fc.overall_risk_tier === 'High'
                  ? 'bg-gradient-to-br from-rose-500 to-red-600 shadow-rose-900/20'
                  : fc.overall_risk_tier === 'Moderate'
                  ? 'bg-gradient-to-br from-amber-500 to-orange-500 shadow-amber-900/20'
                  : 'bg-gradient-to-br from-teal-500 to-emerald-600 shadow-teal-900/20'
              }`}
            >
              {getPatientInitials(visit.displayName)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-slate-900">{visit.displayName}</h1>
                <span className="text-xs font-medium text-slate-500">
                  {patient.sex === 'M' ? 'Male' : 'Female'} &bull; {patient.age} yrs
                </span>
                <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${RISK_PILL[fc.overall_risk_tier]}`}>
                  {fc.overall_risk_tier} CVD Risk
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                    hasAllergy
                      ? 'border-rose-300 bg-rose-600 text-white shadow-2xs'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  {hasAllergy ? `Allergy: ${visit.allergies[0]}` : 'NKDA'}
                </span>
                <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700">
                  {visit.visitStatus}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
                <span>DOB: <span className="font-clinical-mono text-slate-700">{formatDobDisplay(visit.dob)}</span></span>
                <span>&bull;</span>
                <span>RM: <span className="font-clinical-mono font-semibold text-slate-800">{patient.patient_id}</span></span>
                <span>&bull;</span>
                <span>BPJS: <span className="font-clinical-mono text-slate-700">{visit.bpjsNo}</span></span>
                <span className="hidden sm:inline">&bull;</span>
                <span className="w-full sm:w-auto truncate max-w-md text-slate-600">{visit.chiefComplaint}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
            {perms.canEditVitals ? (
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-teal-900/15 hover:from-teal-700 hover:to-emerald-700 transition-all cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Record Vitals
              </button>
            ) : (
              <RoleLockNotice requiredRole="nurse" onSwitchRole={onSwitchRole} compact />
            )}
            <button
              type="button"
              onClick={() => onChangeTab('soap')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-2xs hover:bg-slate-50 cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5 text-teal-600" /> Clinical Note
            </button>
            <button
              type="button"
              onClick={() => onChangeTab('referral')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-2xs hover:bg-slate-50 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5 text-slate-500" /> Export / Print
            </button>
          </div>
        </div>
      </section>

      {/* SECTION 1: ELEVATED CLINICAL BENTO SUMMARY */}
      {activeTab === 'summary' && (
        <div className="space-y-5">
          {/* ROW 1: Hero Risk Gauge + Risk Factor Contribution & Priority Actions */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Dark Hero Risk Card with SVG Circular Gauge */}
            <section className="hero-risk-card relative overflow-hidden p-6 text-white lg:col-span-5">
              <div
                className={`pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full blur-3xl ${
                  fc.overall_risk_tier === 'High'
                    ? 'bg-rose-500/25'
                    : fc.overall_risk_tier === 'Moderate'
                    ? 'bg-amber-500/20'
                    : 'bg-teal-500/25'
                }`}
                aria-hidden="true"
              />
              <div className="relative z-10 flex items-center justify-between mb-3">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-widest text-teal-300">
                    CDSS Risk Engine
                  </div>
                  <div className="text-sm font-bold text-white">Framingham 2008 Assessment</div>
                </div>
                {urgentProven && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/25 border border-rose-400/40 px-2.5 py-1 text-[10px] font-bold text-rose-200">
                    <AlertTriangle className="h-3 w-3" /> Sp.JP Alert
                  </span>
                )}
              </div>

              <div className="relative z-10">
                <CircularRiskGauge
                  percent={fc.framingham_primary_pct}
                  tier={fc.overall_risk_tier}
                  lipidsPct={fc.framingham_lipids.risk_pct}
                  bmiPct={fc.framingham_bmi.risk_pct}
                  cf={fc.composite_cvd_cf}
                  firedCount={fc.fired_rules_count}
                  useLipids={useLipids}
                />
              </div>

              <button
                type="button"
                onClick={() => onChangeTab('rules')}
                className="relative z-10 mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20 transition-colors cursor-pointer"
              >
                Inspect {fc.fired_rules_count}/28 Rules &amp; Proof
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </section>

            {/* Right Bento: Risk Factor Contribution + Top Recommended Actions */}
            <section className="bento-card flex flex-col justify-between p-6 lg:col-span-7">
              <div>
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">What Drives This Patient&apos;s Risk</h2>
                    <p className="text-xs text-slate-500">Live contribution breakdown from recorded vitals &amp; labs</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onChangeTab('vitals')}
                    className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                  >
                    Edit vitals →
                  </button>
                </div>

                <RiskFactorBars patient={patient} />
              </div>

              <div className="mt-6 border-t border-slate-100 pt-5">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Top Recommended Actions
                  </h3>
                  <button
                    type="button"
                    onClick={() => onChangeTab('soap')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                  >
                    Open SOAP Note <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {groupedActions.slice(0, 3).map((act) => (
                    <div
                      key={act.id}
                      className={`rounded-xl border p-3 text-xs shadow-2xs ${
                        act.priority === 'urgent'
                          ? 'border-rose-200 bg-gradient-to-br from-rose-50 to-white'
                          : 'border-slate-200/80 bg-gradient-to-br from-slate-50 to-white'
                      }`}
                    >
                      <div className="font-bold text-slate-900 leading-snug">{act.title}</div>
                      <div className="font-clinical-mono mt-1 text-[10px] text-slate-500">
                        {ACTION_GROUP_LABELS[act.group].short} &bull; {act.sourceRules.join(', ')}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>

          {/* ROW 2: 4 Elevated Vitals Trend Bento Tiles */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="bento-card bento-card-hover p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Blood Pressure
                </span>
                <FlagBadge flag={bpFlag} />
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-clinical-mono text-2xl font-bold text-slate-900">
                  {patient.sbp}/{patient.dbp}
                </span>
                <span className="text-[11px] text-slate-400">mmHg</span>
              </div>
              <div className="mt-2">
                <TrendSparkline
                  values={bpSeries}
                  color={bpFlag.tone === 'critical' ? '#e11d48' : bpFlag.tone === 'warn' ? '#d97706' : '#0d9488'}
                  gradientId="bpSparkGrad"
                />
              </div>
              <div className="mt-1 text-[10px] text-slate-400">
                {visit.priorVitals.length > 0 ? `Trend over ${bpSeries.length} visits` : 'Current baseline'}
              </div>
            </div>

            <div className="bento-card bento-card-hover p-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Total Cholesterol
                </span>
                <FlagBadge flag={cholFlag} />
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-clinical-mono text-2xl font-bold text-slate-900">
                  {patient.total_chol ?? 'BMI'}
                </span>
                <span className="text-[11px] text-slate-400">
                  {useLipids ? `HDL ${patient.hdl_chol} mg/dL` : 'No lab mode'}
                </span>
              </div>
              <div className="mt-2">
                <TrendSparkline
                  values={cholSeries}
                  color={cholFlag?.tone === 'critical' || cholFlag?.tone === 'warn' ? '#d97706' : '#0d9488'}
                  gradientId="cholSparkGrad"
                />
              </div>
              <div className="mt-1 text-[10px] text-slate-400">
                {useLipids ? `HDL: ${hdlFlag?.label ?? '—'}` : 'Using BMI backup model'}
              </div>
            </div>

            <div className="bento-card bento-card-hover flex flex-col justify-between p-4">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Glucose &amp; BMI
                  </span>
                  <FlagBadge flag={fbgFlag} />
                </div>
                <div className="mt-2 space-y-2">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs text-slate-500">Fasting Sugar</span>
                    <span className="font-clinical-mono text-lg font-bold text-slate-900">
                      {patient.fasting_glucose ?? '—'} <span className="text-[10px] font-normal text-slate-400">mg/dL</span>
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between border-t border-slate-100 pt-2">
                    <span className="text-xs text-slate-500">BMI</span>
                    <span className="font-clinical-mono text-lg font-bold text-slate-900">
                      {patient.bmi.toFixed(1)} <span className="text-[10px] font-normal text-slate-400">kg/m²</span>
                    </span>
                  </div>
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
                <span>{patient.smoker ? 'Active smoker' : 'Non-smoker'}</span>
                <span>{patient.on_bp_meds ? 'On BP meds' : 'No BP meds'}</span>
              </div>
            </div>

            <div className="bento-card bento-card-hover flex flex-col justify-between p-4">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Care Team Progress
                  </span>
                  <span className="font-clinical-mono text-[11px] font-bold text-teal-700">
                    {completedTasksCount}/5
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-1.5">
                  {careTasks.map((t) => (
                    <div
                      key={t.id}
                      title={t.label}
                      className={`h-2.5 flex-1 rounded-full ${
                        t.done ? 'bg-gradient-to-r from-teal-500 to-emerald-500' : 'bg-slate-200'
                      }`}
                    />
                  ))}
                </div>
                <div className="mt-3 space-y-1 text-[11px] text-slate-600">
                  <div>
                    Stage: <strong className="text-slate-900">{visit.visitStatus}</strong>
                  </div>
                  <div>
                    Pharmacy: <strong className="text-slate-900">{visit.pharmacyStatus}</strong>
                  </div>
                  <div>
                    Sp.JP: <strong className="text-slate-900">{visit.referralStatus}</strong>
                  </div>
                </div>
              </div>
              <div className="mt-2 text-[10px] text-slate-400">
                FHIR: {visit.fhirSynced ? `Synced (${visit.fhirSyncedAt ?? 'done'})` : 'Pending RMIK sync'}
              </div>
            </div>
          </div>

          {/* ROW 3: Conditions + Medications (Left) & Care Team RBAC + Timeline (Right) */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-7">
              {/* Active Conditions & ICD-10 */}
              <section className="bento-card overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Active Conditions &amp; ICD-10 ({fc.icd10_codes.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => onChangeTab('referral')}
                    className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                  >
                    FHIR Sync →
                  </button>
                </div>
                <table className="min-w-full divide-y divide-slate-100 text-xs">
                  <thead>
                    <tr className="bg-slate-50/70 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 pl-5 pr-3 text-left">ICD-10</th>
                      <th className="px-3 py-2.5 text-left">Diagnosis / Condition</th>
                      <th className="py-2.5 pl-3 pr-5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {fc.icd10_codes.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-5 py-5 text-slate-500">
                          No active cardiovascular diagnoses mapped.
                        </td>
                      </tr>
                    ) : (
                      fc.icd10_codes.map((c) => (
                        <tr key={c.code} className="hover:bg-slate-50/60">
                          <td className="font-clinical-mono py-2.5 pl-5 pr-3 font-bold text-indigo-700 whitespace-nowrap">
                            {c.code}
                          </td>
                          <td className="px-3 py-2.5 text-slate-800">{c.description}</td>
                          <td className="py-2.5 pl-3 pr-5 text-right">
                            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                              Active
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </section>

              {/* Active & Recommended Medications */}
              <section className="bento-card overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Medications ({recMeds.length + visit.customMedOrders.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => onChangeTab('meds')}
                    className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                  >
                    Manage orders →
                  </button>
                </div>
                <div className="divide-y divide-slate-100">
                  {recMeds.length === 0 && visit.customMedOrders.length === 0 ? (
                    <div className="px-5 py-5 text-xs text-slate-500">
                      No cardiovascular medications triggered for this patient.
                    </div>
                  ) : (
                    <>
                      {recMeds.map((m) => (
                        <div key={m.id} className="flex items-start justify-between gap-3 px-5 py-3.5 text-xs">
                          <div className="flex items-start gap-2.5">
                            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 border border-amber-100">
                              <Pill className="h-3.5 w-3.5" />
                            </span>
                            <div>
                              <div className="font-bold text-slate-900">{m.drug}</div>
                              <div className="mt-0.5 text-[11px] text-slate-600">
                                {m.dosage} &bull; {m.frequency} &bull; {m.indication}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                              visit.pharmacyStatus === 'Dispensed'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : visit.pharmacyStatus === 'Pending Dispense'
                                ? 'border-amber-200 bg-amber-50 text-amber-800'
                                : 'border-slate-200 bg-slate-50 text-slate-600'
                            }`}
                          >
                            {visit.pharmacyStatus === 'Dispensed'
                              ? 'Dispensed'
                              : visit.pharmacyStatus === 'Pending Dispense'
                              ? 'Ordered'
                              : 'Recommended'}
                          </span>
                        </div>
                      ))}
                      {visit.customMedOrders.map((cm) => (
                        <div key={cm.id} className="flex items-start justify-between gap-3 px-5 py-3.5 text-xs">
                          <div>
                            <div className="font-bold text-slate-900">{cm.drug}</div>
                            <div className="mt-0.5 text-[11px] text-slate-600">
                              {cm.dosage} &bull; {cm.frequency} &bull; {cm.indication}
                            </div>
                          </div>
                          <span className="shrink-0 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[10px] font-semibold text-teal-800">
                            {cm.status}
                          </span>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </section>
            </div>

            <div className="space-y-5 lg:col-span-5">
              {/* Care Team Tasks & RBAC Workflow */}
              <section className="bento-card overflow-hidden">
                <div className="border-b border-slate-100 px-5 py-3.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Care Team Tasks (RBAC-Enforced)
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Signed in as <strong>{activeClinician.title}</strong>
                  </p>
                </div>
                <div className="divide-y divide-slate-100">
                  {careTasks.map((task) => (
                    <div key={task.id} className="flex items-center justify-between gap-3 px-5 py-3 text-xs">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                            task.done
                              ? 'border-emerald-500 bg-emerald-500 text-white shadow-xs'
                              : 'border-slate-300 bg-white text-transparent'
                          }`}
                        >
                          <Check className="h-3 w-3" />
                        </span>
                        <div className="min-w-0">
                          <div className="truncate font-bold text-slate-900">{task.label}</div>
                          <div className="truncate text-[10px] text-slate-500">
                            {task.owner} &bull; <span className="font-clinical-mono">{task.meta}</span>
                          </div>
                        </div>
                      </div>
                      {task.done || task.allowed ? (
                        <button
                          type="button"
                          onClick={task.onClick}
                          className={`shrink-0 rounded-lg border px-2.5 py-1 text-[10px] font-semibold cursor-pointer ${
                            task.done
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                              : 'border-teal-600 bg-teal-600 text-white shadow-2xs hover:bg-teal-700'
                          }`}
                        >
                          {task.actionLabel}
                        </button>
                      ) : (
                        <RoleLockNotice requiredRole={task.roleReq} onSwitchRole={onSwitchRole} compact />
                      )}
                    </div>
                  ))}
                </div>
              </section>

              {/* Encounter Timeline */}
              <section className="bento-card overflow-hidden">
                <div className="border-b border-slate-100 px-5 py-3.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Encounter &amp; Activity Timeline
                  </h3>
                </div>
                <div className="p-5">
                  <div className="relative space-y-4 border-l-2 border-slate-200 pl-4">
                    {visit.timeline.map((ev) => (
                      <div key={ev.id} className="relative text-xs">
                        <span
                          className={`absolute -left-[22px] top-1 h-3 w-3 rounded-full border-2 border-white shadow-xs ${
                            ev.type === 'referral'
                              ? 'bg-rose-500'
                              : ev.type === 'rx'
                              ? 'bg-amber-500'
                              : ev.type === 'fhir'
                              ? 'bg-indigo-500'
                              : 'bg-teal-500'
                          }`}
                        />
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">{ev.title}</span>
                          <span className="font-clinical-mono shrink-0 text-[10px] text-slate-400">
                            {ev.time}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] leading-relaxed text-slate-600">{ev.detail}</div>
                        <div className="mt-0.5 text-[10px] font-medium text-slate-400">
                          {ev.actor} ({ev.role})
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: VITALS, LABS & ECG */}
      {activeTab === 'vitals' && (
        <div className="space-y-5">
          {!perms.canEditVitals && (
            <RoleLockNotice
              requiredRole="nurse"
              actionLabel="Editing vitals, lab values, and ECG findings"
              onSwitchRole={onSwitchRole}
            />
          )}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <section className="bento-card lg:col-span-6 overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-3.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Triage Vitals &amp; Patient Profile
                </h2>
              </div>
              <div className="space-y-4 p-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block text-xs font-medium text-slate-700">
                    <span className="flex min-h-[22px] items-center justify-between gap-1">
                      <span>Date of Birth</span>
                      <span className="rounded-full bg-teal-50 border border-teal-200 px-1.5 py-0.5 text-[10px] font-semibold text-teal-700">
                        {patient.age} yrs (auto)
                      </span>
                    </span>
                    <input
                      type="date"
                      disabled={!perms.canEditVitals}
                      min="1920-01-01"
                      max={getTodayIso()}
                      value={visit.dob}
                      onChange={(e) => e.target.value && onUpdateDob(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-clinical-mono disabled:bg-slate-50 disabled:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/15"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-700">
                    <span className="flex min-h-[22px] items-center">Sex</span>
                    <select
                      disabled={!perms.canEditVitals}
                      value={patient.sex}
                      onChange={(e) => update('sex', e.target.value as 'M' | 'F')}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm disabled:bg-slate-50 disabled:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/15"
                    >
                      <option value="M">Male</option>
                      <option value="F">Female</option>
                    </select>
                  </label>
                  <label className="block text-xs font-medium text-slate-700">
                    <span className="flex min-h-[22px] items-center justify-between">
                      <span>BMI (kg/m²)</span>
                      <FlagBadge flag={bmiFlag} />
                    </span>
                    <input
                      type="number"
                      disabled={!perms.canEditVitals}
                      step="0.1"
                      min={14}
                      max={50}
                      value={patient.bmi}
                      onChange={(e) => update('bmi', Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-clinical-mono disabled:bg-slate-50 disabled:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/15"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-medium text-slate-700">
                    <span className="flex min-h-[22px] items-center justify-between">
                      <span>Systolic BP (mmHg)</span>
                      <FlagBadge flag={bpFlag} />
                    </span>
                    <input
                      type="number"
                      disabled={!perms.canEditVitals}
                      min={80}
                      max={240}
                      value={patient.sbp}
                      onChange={(e) => update('sbp', Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-clinical-mono disabled:bg-slate-50 disabled:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/15"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-700">
                    <span className="flex min-h-[22px] items-center">Diastolic BP (mmHg)</span>
                    <input
                      type="number"
                      disabled={!perms.canEditVitals}
                      min={50}
                      max={150}
                      value={patient.dbp}
                      onChange={(e) => update('dbp', Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-clinical-mono disabled:bg-slate-50 disabled:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/15"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-slate-100 pt-3 text-xs text-slate-700">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!perms.canEditVitals}
                      checked={patient.on_bp_meds}
                      onChange={(e) => update('on_bp_meds', e.target.checked)}
                      className="h-4 w-4 rounded accent-teal-600"
                    />
                    Taking BP medicine
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!perms.canEditVitals}
                      checked={patient.diabetes}
                      onChange={(e) => update('diabetes', e.target.checked)}
                      className="h-4 w-4 rounded accent-teal-600"
                    />
                    Type 2 diabetes
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!perms.canEditVitals}
                      checked={patient.smoker}
                      onChange={(e) => update('smoker', e.target.checked)}
                      className="h-4 w-4 rounded accent-teal-600"
                    />
                    Active smoker
                  </label>
                </div>
              </div>
            </section>

            <section className="bento-card lg:col-span-6 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">Laboratory Panel</h2>
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!perms.canEditVitals}
                    checked={!useLipids}
                    onChange={(e) => {
                      if (!perms.canEditVitals) return;
                      if (e.target.checked) onUpdateFacts({ ...patient, total_chol: null, hdl_chol: null });
                      else onUpdateFacts({ ...patient, total_chol: 220, hdl_chol: 45 });
                    }}
                    className="h-3.5 w-3.5 rounded accent-teal-600"
                  />
                  No lab test (use BMI backup)
                </label>
              </div>
              <div className="space-y-4 p-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block text-xs font-medium text-slate-700">
                    <span className="flex min-h-[22px] items-center justify-between">
                      <span>Total Chol</span>
                      <FlagBadge flag={cholFlag} />
                    </span>
                    <input
                      type="number"
                      disabled={!perms.canEditVitals || !useLipids}
                      value={patient.total_chol ?? ''}
                      placeholder="No lab"
                      onChange={(e) => update('total_chol', e.target.value === '' ? null : Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-clinical-mono disabled:bg-slate-50 disabled:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/15"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-700">
                    <span className="flex min-h-[22px] items-center justify-between">
                      <span>HDL Chol</span>
                      <FlagBadge flag={hdlFlag} />
                    </span>
                    <input
                      type="number"
                      disabled={!perms.canEditVitals || !useLipids}
                      value={patient.hdl_chol ?? ''}
                      placeholder="No lab"
                      onChange={(e) => update('hdl_chol', e.target.value === '' ? null : Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-clinical-mono disabled:bg-slate-50 disabled:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/15"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-700">
                    <span className="flex min-h-[22px] items-center justify-between">
                      <span>Fasting Sugar</span>
                      <FlagBadge flag={fbgFlag} />
                    </span>
                    <input
                      type="number"
                      disabled={!perms.canEditVitals}
                      value={patient.fasting_glucose ?? ''}
                      placeholder="Optional"
                      onChange={(e) => update('fasting_glucose', e.target.value === '' ? null : Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-clinical-mono disabled:bg-slate-50 disabled:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/15"
                    />
                  </label>
                </div>

                <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Active Model: <strong className="text-slate-900">{useLipids ? 'Framingham 2008 Lipids' : 'Framingham 2008 BMI Backup'}</strong>
                  </span>
                  <span className="font-clinical-mono font-bold text-slate-900">
                    Lipids {fc.framingham_lipids.risk_pct.toFixed(1)}% &bull; BMI {fc.framingham_bmi.risk_pct.toFixed(1)}%
                  </span>
                </div>
              </div>
            </section>
          </div>

          <section className="bento-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Symptoms, 12-Lead ECG &amp; Exercise Stress Test
              </h2>
              {perms.canEditVitals && (
                <button
                  type="button"
                  onClick={() =>
                    onSaveVitalsToTimeline(
                      `Updated vitals/ECG: BP ${patient.sbp}/${patient.dbp}, TC ${patient.total_chol ?? '—'}, Oldpeak ${patient.oldpeak} mm, Risk ${fc.framingham_primary_pct.toFixed(1)}%.`
                    )
                  }
                  className="rounded-xl bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-teal-700 cursor-pointer"
                >
                  Save &amp; Log Snapshot
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block text-xs font-medium text-slate-700">
                Chest Pain Type
                <select
                  disabled={!perms.canEditVitals}
                  value={patient.chest_pain_type}
                  onChange={(e) => update('chest_pain_type', Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm disabled:bg-slate-50"
                >
                  <option value={0}>None reported</option>
                  <option value={1}>Typical angina</option>
                  <option value={2}>Atypical chest pain</option>
                  <option value={3}>Non-anginal pain</option>
                  <option value={4}>Silent / asymptomatic</option>
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-700">
                ECG ST Drop / Oldpeak (mm)
                <input
                  type="number"
                  disabled={!perms.canEditVitals}
                  step="0.1"
                  min={0}
                  max={6.5}
                  value={patient.oldpeak}
                  onChange={(e) => update('oldpeak', Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-clinical-mono disabled:bg-slate-50"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                ECG ST Slope
                <select
                  disabled={!perms.canEditVitals}
                  value={patient.slope}
                  onChange={(e) => update('slope', Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm disabled:bg-slate-50"
                >
                  <option value={1}>Upsloping (normal)</option>
                  <option value={2}>Flat (warning)</option>
                  <option value={3}>Downsloping (high concern)</option>
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Max Heart Rate (bpm)
                <input
                  type="number"
                  disabled={!perms.canEditVitals}
                  min={60}
                  max={220}
                  value={patient.thalach ?? ''}
                  placeholder={`~${220 - patient.age} expected`}
                  onChange={(e) => update('thalach', e.target.value === '' ? null : Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-clinical-mono disabled:bg-slate-50"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-slate-100 px-5 py-3 text-xs text-slate-700">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!perms.canEditVitals}
                  checked={patient.exang}
                  onChange={(e) => update('exang', e.target.checked)}
                  className="h-4 w-4 rounded accent-teal-600"
                />
                Exercise-induced chest pain (angina)
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!perms.canEditVitals}
                  checked={patient.atrial_risk_flag}
                  onChange={(e) => update('atrial_risk_flag', e.target.checked)}
                  className="h-4 w-4 rounded accent-teal-600"
                />
                Irregular heartbeat / palpitation risk flag
              </label>
            </div>
          </section>

          <section className="bento-card overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-3.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Longitudinal Vitals &amp; Labs Flowsheet
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100 text-xs">
                <thead>
                  <tr className="bg-slate-50/80 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 pl-5 pr-3 text-left">Visit Date</th>
                    <th className="px-3 py-2.5 text-left">BP (&lt;120/80)</th>
                    <th className="px-3 py-2.5 text-left">Total Chol (&lt;200)</th>
                    <th className="px-3 py-2.5 text-left">HDL (≥40/50)</th>
                    <th className="px-3 py-2.5 text-left">BMI (18.5–24.9)</th>
                    <th className="py-2.5 pl-3 pr-5 text-left">Fasting Sugar (&lt;100)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-clinical-mono">
                  <tr>
                    <td className="py-3 pl-5 pr-3 font-sans font-bold text-slate-900">Today (Active)</td>
                    <td className={`px-3 py-3 ${cellHighlight(bpFlag.tone)}`}>{patient.sbp}/{patient.dbp} mmHg</td>
                    <td className={`px-3 py-3 ${cellHighlight(cholFlag?.tone)}`}>{patient.total_chol ?? '—'} mg/dL</td>
                    <td className={`px-3 py-3 ${cellHighlight(hdlFlag?.tone)}`}>{patient.hdl_chol ?? '—'} mg/dL</td>
                    <td className={`px-3 py-3 ${cellHighlight(bmiFlag.tone)}`}>{patient.bmi.toFixed(1)} kg/m²</td>
                    <td className={`py-3 pl-3 pr-5 ${cellHighlight(fbgFlag?.tone)}`}>{patient.fasting_glucose ?? '—'} mg/dL</td>
                  </tr>
                  {visit.priorVitals.map((pv) => (
                    <tr key={pv.date} className="text-slate-600">
                      <td className="py-3 pl-5 pr-3 font-sans">{pv.date}</td>
                      <td className="px-3 py-3">{pv.sbp}/{pv.dbp} mmHg</td>
                      <td className="px-3 py-3">{pv.total_chol ?? '—'} mg/dL</td>
                      <td className="px-3 py-3">{pv.hdl_chol ?? '—'} mg/dL</td>
                      <td className="px-3 py-3">{pv.bmi.toFixed(1)} kg/m²</td>
                      <td className="py-3 pl-3 pr-5">{pv.fasting_glucose ?? '—'} mg/dL</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* SECTION 3: CLINICAL NOTE (SOAP) */}
      {activeTab === 'soap' && (
        <div className="space-y-4">
          {!perms.canSignSoap && (
            <RoleLockNotice
              requiredRole="doctor"
              actionLabel="Editing and signing SOAP encounter notes"
              onSwitchRole={onSwitchRole}
            />
          )}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <section className="bento-card overflow-hidden lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Clinical Encounter Note (SOAP)</h2>
                  <p className="text-[11px] text-slate-500">
                    Author: {activeClinician.name} ({activeClinician.shortRole})
                    {visit.signedAt && ` • Last signed ${visit.signedAt} by ${visit.signedBy}`}
                  </p>
                </div>
                {perms.canSignSoap && (
                  <button
                    type="button"
                    onClick={() => setSoapDraft(buildDefaultSoapDraft(visit, fc))}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Reset Draft
                  </button>
                )}
              </div>

              <div className="space-y-4 p-5">
                {([
                  ['subjective', 'S — Subjective (Chief Complaint & History)', 3],
                  ['objective', 'O — Objective (Vitals, Labs, ECG & Framingham)', 3],
                  ['assessment', 'A — Assessment (ICD-10 Diagnoses)', 4],
                  ['plan', 'P — Plan (Therapy, Referrals & Follow-Up)', 5],
                ] as const).map(([key, label, rows]) => (
                  <label key={key} className="block text-xs font-semibold text-slate-800">
                    {label}
                    <textarea
                      rows={rows}
                      disabled={!perms.canSignSoap}
                      value={soapDraft[key]}
                      onChange={(e) => setSoapDraft((prev) => ({ ...prev, [key]: e.target.value }))}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-normal leading-relaxed text-slate-900 disabled:bg-slate-50 disabled:text-slate-500 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/15"
                    />
                  </label>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5">
                <div className="text-xs font-semibold text-emerald-700">{soapSavedToast ?? ''}</div>
                {perms.canSignSoap ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSaveSoap(false)}
                      className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
                    >
                      Save Draft
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveSoap(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:from-teal-700 hover:to-emerald-700 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Sign &amp; Finalize Encounter
                    </button>
                  </div>
                ) : (
                  <RoleLockNotice requiredRole="doctor" onSwitchRole={onSwitchRole} compact />
                )}
              </div>
            </section>

            <section className="bento-card self-start overflow-hidden lg:col-span-4">
              <div className="border-b border-slate-100 px-4 py-3.5">
                <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700">
                  <ClipboardList className="h-3.5 w-3.5 text-teal-600" />
                  CDSS Care Plan Checklist
                </h3>
              </div>
              <div className="max-h-[600px] divide-y divide-slate-100 overflow-y-auto">
                {groupOrder.map((gKey) => {
                  const list = groupedActions.filter((a) => a.group === gKey);
                  if (list.length === 0) return null;
                  return (
                    <div key={gKey} className="space-y-2 p-4">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        {ACTION_GROUP_LABELS[gKey].label}
                      </div>
                      {list.map((act) => {
                        const checked = visit.checkedActions.includes(act.id);
                        return (
                          <label
                            key={act.id}
                            className={`flex items-start gap-2 rounded-xl border p-2.5 text-xs cursor-pointer ${
                              checked
                                ? 'border-emerald-200 bg-emerald-50/50'
                                : act.priority === 'urgent'
                                ? 'border-rose-200 bg-rose-50/40'
                                : 'border-slate-200 bg-white hover:bg-slate-50'
                            }`}
                          >
                            <input
                              type="checkbox"
                              disabled={!perms.canSignSoap}
                              checked={checked}
                              onChange={() => onToggleAction(act.id)}
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-teal-600"
                            />
                            <div>
                              <div className={`font-semibold ${checked ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                                {act.title}
                              </div>
                              <div className="mt-0.5 text-[11px] text-slate-600">{act.detail}</div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* SECTION 4: MEDICATIONS & ORDERS */}
      {activeTab === 'meds' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-8">
            <section className="bento-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                <h2 className="text-sm font-bold text-slate-900">Active &amp; CDSS-Recommended Orders</h2>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                    visit.pharmacyStatus === 'Dispensed'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : visit.pharmacyStatus === 'Pending Dispense'
                      ? 'border-amber-200 bg-amber-50 text-amber-800'
                      : 'border-slate-200 bg-slate-100 text-slate-600'
                  }`}
                >
                  Pharmacy: {visit.pharmacyStatus}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-100 text-xs">
                  <thead>
                    <tr className="bg-slate-50/80 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-2.5 pl-5 pr-3 text-left">Drug / Strength</th>
                      <th className="px-3 py-2.5 text-left">Regimen</th>
                      <th className="px-3 py-2.5 text-left">Indication</th>
                      <th className="py-2.5 pl-3 pr-5 text-left">Origin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {recMeds.length === 0 && visit.customMedOrders.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-5 py-8 text-center text-slate-500">
                          No medication orders currently required.
                        </td>
                      </tr>
                    )}
                    {recMeds.map((m) => (
                      <tr key={m.id}>
                        <td className="py-3 pl-5 pr-3 font-bold text-slate-900">{m.drug}</td>
                        <td className="px-3 py-3 text-slate-700">{m.dosage} &bull; {m.frequency} ({m.duration})</td>
                        <td className="px-3 py-3 text-slate-600">{m.indication}</td>
                        <td className="font-clinical-mono py-3 pl-3 pr-5 text-[10px] font-semibold text-teal-700">{m.sourceRules.join(', ')}</td>
                      </tr>
                    ))}
                    {visit.customMedOrders.map((cm) => (
                      <tr key={cm.id}>
                        <td className="py-3 pl-5 pr-3 font-bold text-slate-900">{cm.drug}</td>
                        <td className="px-3 py-3 text-slate-700">{cm.dosage} &bull; {cm.frequency}</td>
                        <td className="px-3 py-3 text-slate-600">{cm.indication}</td>
                        <td className="py-3 pl-3 pr-5 text-[10px] text-slate-500">{cm.orderedBy}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="bento-card p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  + Add Custom Prescription Order
                </h3>
                {!perms.canOrderMeds && (
                  <RoleLockNotice requiredRole="doctor" onSwitchRole={onSwitchRole} compact />
                )}
              </div>
              <form onSubmit={handleAddMedSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-xs font-medium text-slate-700">
                  Medication Name &amp; Strength *
                  <input
                    required
                    disabled={!perms.canOrderMeds}
                    value={newDrug}
                    onChange={(e) => setNewDrug(e.target.value)}
                    placeholder="e.g., Aspirin 80 mg"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-50"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-700">
                  Dosage
                  <input
                    disabled={!perms.canOrderMeds}
                    value={newDosage}
                    onChange={(e) => setNewDosage(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-50"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-700">
                  Frequency
                  <input
                    disabled={!perms.canOrderMeds}
                    value={newFreq}
                    onChange={(e) => setNewFreq(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-50"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-700">
                  Clinical Indication
                  <input
                    disabled={!perms.canOrderMeds}
                    value={newIndication}
                    onChange={(e) => setNewIndication(e.target.value)}
                    placeholder="e.g., Secondary prevention"
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-50"
                  />
                </label>
                <div className="sm:col-span-2 flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={!perms.canOrderMeds}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Order to Basket
                  </button>
                </div>
              </form>
            </section>
          </div>

          <section className="bento-card self-start space-y-4 p-5 lg:col-span-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-amber-600" />
              Pharmacist Verification
            </div>

            <div
              className={`rounded-xl border p-3 text-xs ${
                hasAllergy ? 'border-rose-200 bg-rose-50 text-rose-900' : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              <div className="font-semibold">Patient Allergies</div>
              <div className="mt-0.5">{visit.allergies.join(', ')}</div>
            </div>

            <div className="space-y-2.5 text-xs text-slate-700">
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!perms.canDispense}
                  checked={allergyChecked}
                  onChange={(e) => setAllergyChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-teal-600"
                />
                No allergy or drug-drug contraindication identified
              </label>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!perms.canDispense}
                  checked={doseChecked}
                  onChange={(e) => setDoseChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-teal-600"
                />
                Dosage timing &amp; daily adherence counseling completed
              </label>
            </div>

            {perms.canDispense ? (
              <button
                type="button"
                onClick={onDispenseMeds}
                className={`flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold shadow-sm cursor-pointer ${
                  visit.pharmacyStatus === 'Dispensed'
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                    : 'bg-gradient-to-r from-amber-500 to-orange-600 text-white hover:from-amber-600 hover:to-orange-700'
                }`}
              >
                <Pill className="h-3.5 w-3.5" />
                {visit.pharmacyStatus === 'Dispensed'
                  ? `Dispensed ${visit.dispensedAt ?? ''}`
                  : 'Verify & Dispense Medication'}
              </button>
            ) : (
              <RoleLockNotice requiredRole="pharmacist" onSwitchRole={onSwitchRole} compact />
            )}
          </section>
        </div>
      )}

      {/* SECTION 5: REFERRALS & SATUSEHAT FHIR R4 */}
      {activeTab === 'referral' && (
        <div className="space-y-5">
          <section className="bento-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3.5 no-print">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Hospital Referral Letter (Surat Rujukan Sp.JP)
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {visit.referralStatus === 'None' &&
                  (perms.canRouteReferral ? (
                    <button
                      type="button"
                      onClick={onRouteReferral}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-rose-700 cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" /> Route to Sp.JP
                    </button>
                  ) : (
                    <RoleLockNotice requiredRole="doctor" onSwitchRole={onSwitchRole} compact />
                  ))}
                {visit.referralStatus !== 'None' &&
                  (perms.canAcceptReferral ? (
                    <button
                      type="button"
                      onClick={onAcceptReferral}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold shadow-sm cursor-pointer ${
                        visit.referralStatus === 'Accepted'
                          ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'bg-gradient-to-r from-rose-500 to-red-600 text-white'
                      }`}
                    >
                      <Stethoscope className="h-3.5 w-3.5" />
                      {visit.referralStatus === 'Accepted' ? 'Referral Accepted' : 'Accept Referral'}
                    </button>
                  ) : (
                    <RoleLockNotice requiredRole="cardiologist" onSwitchRole={onSwitchRole} compact />
                  ))}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" /> Print Letter
                </button>
              </div>
            </div>

            <div className="space-y-4 p-6 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Puskesmas Depok III • Sleman, DI Yogyakarta • ILP Klaster 3
                  </div>
                  <h2 className="mt-1 text-base font-bold text-slate-900">Cardiology Consultation Referral</h2>
                  <div className="mt-1 text-slate-600">
                    To: <strong>Poli Jantung (Sp.JP) — RSUD Sleman / Referral Hospital</strong>
                  </div>
                </div>
                <div className="text-right font-clinical-mono text-[11px] text-slate-600">
                  <div>RM: {patient.patient_id}</div>
                  <div>BPJS: {visit.bpjsNo}</div>
                  <div>Status: {visit.referralStatus === 'None' ? 'Draft' : visit.referralStatus}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[10px] text-slate-500">Patient</div>
                  <div className="font-bold text-slate-900">{visit.displayName}</div>
                  <div className="text-[10px] text-slate-500">
                    {patient.age}y {patient.sex === 'M' ? 'Male' : 'Female'} &bull; DOB {formatDobDisplay(visit.dob)}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[10px] text-slate-500">Blood Pressure</div>
                  <div className="font-clinical-mono font-bold text-slate-900">{patient.sbp}/{patient.dbp} mmHg</div>
                  <div className="text-[10px] text-slate-500">{bpFlag.label}</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[10px] text-slate-500">10-Year CVD Risk</div>
                  <div className="font-clinical-mono font-bold text-rose-700">{fc.framingham_primary_pct.toFixed(1)}%</div>
                  <div className="text-[10px] text-slate-500">CF {fc.composite_cvd_cf.toFixed(4)}</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="text-[10px] text-slate-500">ECG / Max HR</div>
                  <div className="font-clinical-mono font-bold text-slate-900">ST {patient.oldpeak} mm</div>
                  <div className="text-[10px] text-slate-500">HR {patient.thalach ?? '—'} bpm</div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-1.5 font-bold text-slate-800">Active ICD-10 Diagnoses</div>
                  <ul className="space-y-1 text-slate-700">
                    {fc.icd10_codes.map((c) => (
                      <li key={c.code}>
                        <span className="font-clinical-mono font-bold text-indigo-700">{c.code}</span> — {c.description}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="mb-1.5 font-bold text-slate-800">Primary Care Actions Initiated</div>
                  <ul className="list-disc space-y-1 pl-4 text-slate-700">
                    {groupedActions.slice(0, 5).map((a) => (
                      <li key={a.id}>{a.title}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </section>

          <section className="bento-card overflow-hidden no-print">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
              <div>
                <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                  <FileJson className="h-4 w-4 text-indigo-600" />
                  SATUSEHAT HL7 FHIR R4 Bundle
                </h2>
                <p className="text-[11px] text-slate-500">{fhirEntries.length} FHIR resources</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyFhir}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {copiedFhir ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedFhir ? 'Copied' : 'Copy JSON'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadFhir}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" /> Download .json
                </button>
                {perms.canSyncFhir ? (
                  <button
                    type="button"
                    onClick={onSyncSatusehat}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold shadow-sm cursor-pointer ${
                      visit.fhirSynced
                        ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'bg-gradient-to-r from-indigo-500 to-violet-600 text-white'
                    }`}
                  >
                    <CloudUpload className="h-3.5 w-3.5" />
                    {visit.fhirSynced ? `Synced ${visit.fhirSyncedAt ?? ''}` : 'Sync to SATUSEHAT'}
                  </button>
                ) : (
                  <RoleLockNotice requiredRole="admin" onSwitchRole={onSwitchRole} compact />
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2 border-b border-slate-100 bg-slate-50 px-5 py-2.5">
              {fhirResourceCounts.map(([type, count]) => (
                <span
                  key={type}
                  className="font-clinical-mono inline-flex items-center gap-1 rounded-lg border border-indigo-100 bg-white px-2.5 py-0.5 text-[10px] font-semibold text-slate-700"
                >
                  {type} <span className="text-indigo-600">×{count}</span>
                </span>
              ))}
            </div>

            <pre className="font-clinical-mono max-h-[380px] overflow-auto bg-[#0b1220] p-4 text-[11px] leading-relaxed text-emerald-300">
              {fhirJson}
            </pre>
          </section>
        </div>
      )}

      {/* SECTION 6: CDSS RULES & AUDIT */}
      {activeTab === 'rules' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section className="bento-card overflow-hidden lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Forward Chaining Trace ({fc.fired_rules_count}/28 fired)
                </h2>
                <p className="text-[11px] text-slate-500">
                  Composite MYCIN CF: <span className="font-clinical-mono font-bold text-slate-900">{fc.composite_cvd_cf.toFixed(4)}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAllRules((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {showAllRules ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" /> Fired Only
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" /> View All 28 Rules
                  </>
                )}
              </button>
            </div>

            {!showAllRules ? (
              <div className="divide-y divide-slate-100">
                {fc.fired_rules.map((r) => (
                  <div key={r.rule_id} className="px-5 py-3.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-bold text-slate-900">
                        <span className="font-clinical-mono mr-1.5 rounded-md border border-teal-200 bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold text-teal-800">
                          {r.rule_id}
                        </span>
                        {r.name}
                      </div>
                      <span className="font-clinical-mono shrink-0 text-[10px] font-medium text-slate-600">
                        CF {r.rule_cf.toFixed(2)} → {r.running_hypothesis_cf.toFixed(3)}
                      </span>
                    </div>
                    <div className="font-clinical-mono mt-1.5 text-[11px] text-slate-500">{r.if_text}</div>
                    <div className="mt-0.5 text-[11px] font-semibold text-teal-700">{r.then_text}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="max-h-[680px] divide-y divide-slate-100 overflow-y-auto">
                {CLINICAL_RULES.map((rule) => {
                  const didFire = fc.fired_rules.some((fr) => fr.rule_id === rule.rule_id);
                  return (
                    <div
                      key={rule.rule_id}
                      className={`px-5 py-2.5 text-xs ${didFire ? 'bg-teal-50/40' : 'bg-white'}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-bold text-slate-800">
                          <span className="font-clinical-mono mr-1.5 text-teal-700">{rule.rule_id}</span>
                          {rule.name}
                        </div>
                        <span
                          className={`font-clinical-mono rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            didFire ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {didFire ? `FIRED (${rule.cf.toFixed(2)})` : `IDLE (${rule.cf.toFixed(2)})`}
                        </span>
                      </div>
                      <div className="font-clinical-mono mt-1 text-[10px] text-slate-500">{rule.if_text}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="bento-card self-start overflow-hidden lg:col-span-5">
            <div className="space-y-2 border-b border-slate-100 px-5 py-3.5">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Backward Chaining Goal Verifier</h2>
                <p className="text-[11px] text-slate-500">Test a clinical hypothesis and trace supporting vs. failed rules</p>
              </div>
              <select
                value={goal}
                onChange={(e) => setGoal(e.target.value as HypothesisId)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/15"
              >
                {(Object.keys(GOAL_LABELS) as HypothesisId[]).map((g) => (
                  <option key={g} value={g}>
                    {GOAL_LABELS[g]}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-3 p-5">
              <div
                className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-bold ${
                  bc.proven
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  {bc.proven ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <XCircle className="h-4 w-4 text-slate-400" />
                  )}
                  {bc.proven ? `PROVEN (${bc.supporting_rules_count}/${bc.candidate_rules_checked} rules)` : 'NOT PROVEN'}
                </span>
                <span className="font-clinical-mono">CF {bc.goal_cf.toFixed(4)}</span>
              </div>

              <div className="space-y-2">
                {bc.trace.map((item) => (
                  <div
                    key={item.rule_id}
                    className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                      item.satisfied ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200 bg-slate-50/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">
                        <span className="font-clinical-mono mr-1 text-slate-600">{item.rule_id}</span>
                        {item.rule_name}
                      </span>
                      <span
                        className={`font-clinical-mono rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          item.satisfied ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <div className="font-clinical-mono mt-1 text-[10px] text-slate-500">{item.if_text}</div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* SLIDE-OVER + RECORD VITALS WORKSPACE DRAWER */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end no-print">
          <div className="fixed inset-0 bg-slate-950/45 backdrop-blur-xs" onClick={() => setDrawerOpen(false)} />
          <aside className="relative z-10 flex h-full w-full max-w-[420px] flex-col border-l border-slate-200 bg-white shadow-2xl">
            <div className="hero-risk-card rounded-none px-5 py-4 text-white flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Activity className="h-4 w-4 text-teal-300" /> Record Vitals &amp; Labs
                </h2>
                <p className="font-clinical-mono mt-0.5 text-xs text-teal-200">
                  Live Risk: {fc.framingham_primary_pct.toFixed(1)}% ({fc.overall_risk_tier})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <label className="block font-medium text-slate-700">
                  Systolic BP (mmHg)
                  <input
                    type="number"
                    value={patient.sbp}
                    onChange={(e) => update('sbp', Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-clinical-mono"
                  />
                </label>
                <label className="block font-medium text-slate-700">
                  Diastolic BP (mmHg)
                  <input
                    type="number"
                    value={patient.dbp}
                    onChange={(e) => update('dbp', Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-clinical-mono"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="font-bold text-slate-800">Lipids Lab Panel</span>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!useLipids}
                    onChange={(e) => {
                      if (e.target.checked) onUpdateFacts({ ...patient, total_chol: null, hdl_chol: null });
                      else onUpdateFacts({ ...patient, total_chol: 220, hdl_chol: 45 });
                    }}
                    className="h-3.5 w-3.5 accent-teal-600"
                  />
                  Use BMI backup
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block font-medium text-slate-700">
                  Total Chol (mg/dL)
                  <input
                    type="number"
                    disabled={!useLipids}
                    value={patient.total_chol ?? ''}
                    placeholder="No lab"
                    onChange={(e) => update('total_chol', e.target.value === '' ? null : Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-clinical-mono disabled:bg-slate-50"
                  />
                </label>
                <label className="block font-medium text-slate-700">
                  HDL Chol (mg/dL)
                  <input
                    type="number"
                    disabled={!useLipids}
                    value={patient.hdl_chol ?? ''}
                    placeholder="No lab"
                    onChange={(e) => update('hdl_chol', e.target.value === '' ? null : Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-clinical-mono disabled:bg-slate-50"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block font-medium text-slate-700">
                  BMI (kg/m²)
                  <input
                    type="number"
                    step="0.1"
                    value={patient.bmi}
                    onChange={(e) => update('bmi', Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-clinical-mono"
                  />
                </label>
                <label className="block font-medium text-slate-700">
                  Fasting Sugar (mg/dL)
                  <input
                    type="number"
                    value={patient.fasting_glucose ?? ''}
                    onChange={(e) => update('fasting_glucose', e.target.value === '' ? null : Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-clinical-mono"
                  />
                </label>
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={patient.on_bp_meds} onChange={(e) => update('on_bp_meds', e.target.checked)} className="h-4 w-4 accent-teal-600" />
                  Taking blood pressure medicine
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={patient.diabetes} onChange={(e) => update('diabetes', e.target.checked)} className="h-4 w-4 accent-teal-600" />
                  Known Type 2 diabetes
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={patient.smoker} onChange={(e) => update('smoker', e.target.checked)} className="h-4 w-4 accent-teal-600" />
                  Active smoker
                </label>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setDrawerEcgOpen((prev) => !prev)}
                  className="flex w-full items-center justify-between text-xs font-bold text-slate-800 cursor-pointer"
                >
                  <span>ECG &amp; Chest Pain Findings</span>
                  {drawerEcgOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                {drawerEcgOpen && (
                  <div className="mt-3 space-y-3">
                    <select
                      value={patient.chest_pain_type}
                      onChange={(e) => update('chest_pain_type', Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                    >
                      <option value={0}>None</option>
                      <option value={1}>Typical angina</option>
                      <option value={2}>Atypical</option>
                      <option value={3}>Non-anginal</option>
                      <option value={4}>Silent / asymptomatic</option>
                    </select>
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        type="number"
                        step="0.1"
                        placeholder="Oldpeak mm"
                        value={patient.oldpeak}
                        onChange={(e) => update('oldpeak', Number(e.target.value))}
                        className="rounded-xl border border-slate-200 px-3 py-2 font-clinical-mono"
                      />
                      <input
                        type="number"
                        placeholder="Max HR bpm"
                        value={patient.thalach ?? ''}
                        onChange={(e) => update('thalach', e.target.value === '' ? null : Number(e.target.value))}
                        className="rounded-xl border border-slate-200 px-3 py-2 font-clinical-mono"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-slate-200 bg-slate-50 p-4">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  onSaveVitalsToTimeline(
                    `Recorded vitals via workspace: BP ${patient.sbp}/${patient.dbp} mmHg, TC ${patient.total_chol ?? '—'} / HDL ${patient.hdl_chol ?? '—'}, BMI ${patient.bmi.toFixed(1)}, Risk ${fc.framingham_primary_pct.toFixed(1)}%.`
                  );
                  setDrawerOpen(false);
                }}
                className="rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 py-2.5 text-xs font-semibold text-white shadow-sm hover:from-teal-700 hover:to-emerald-700 cursor-pointer"
              >
                Save &amp; Log
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};

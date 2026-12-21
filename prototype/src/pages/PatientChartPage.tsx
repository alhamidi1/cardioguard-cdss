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
  Info,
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

export type ChartTab = 'summary' | 'vitals' | 'soap' | 'meds' | 'referral' | 'rules';

interface PatientChartPageProps {
  visit: ClinicVisit;
  activeTab: ChartTab;
  activeClinician: ClinicianProfile;
  onChangeTab: (tab: ChartTab) => void;
  onUpdateFacts: (facts: PatientFacts) => void;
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
  High: 'bg-red-50 text-red-800 border-red-200',
};

const FlagBadge: React.FC<{ flag: VitalFlag | null }> = ({ flag }) => {
  if (!flag || flag.tone === 'normal') return null;
  return (
    <span
      className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
        flag.tone === 'critical'
          ? 'border-red-200 bg-red-50 text-red-700'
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
  onUpdateFacts,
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
  const [refInfoOpen, setRefInfoOpen] = useState(false);
  const [goal, setGoal] = useState<HypothesisId>('H_URGENT_REFERRAL');
  const [showAllRules, setShowAllRules] = useState(false);
  const [copiedFhir, setCopiedFhir] = useState(false);
  const [soapSavedToast, setSoapSavedToast] = useState<string | null>(null);
  const [allergyChecked, setAllergyChecked] = useState(false);
  const [doseChecked, setDoseChecked] = useState(false);

  // Custom prescription form state
  const [newDrug, setNewDrug] = useState('');
  const [newDosage, setNewDosage] = useState('1 tablet');
  const [newFreq, setNewFreq] = useState('Oral once daily');
  const [newIndication, setNewIndication] = useState('');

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

  // Editable SOAP state synced when switching patient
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

  const update = <K extends keyof PatientFacts>(key: K, value: PatientFacts[K]) => {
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
    onSaveSoapNote(soapDraft, finalize);
    setSoapSavedToast(finalize ? `Signed & finalized at ${formatTimeWib()}` : `Draft saved at ${formatTimeWib()}`);
    window.setTimeout(() => setSoapSavedToast(null), 2600);
  };

  const handleAddMedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDrug.trim()) return;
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
    if (tone === 'critical') return 'bg-red-50/90 text-red-900 font-semibold';
    if (tone === 'warn') return 'bg-amber-50/80 text-amber-900 font-medium';
    return 'text-slate-800';
  };

  const groupOrder: ActionGroupKey[] = ['referral', 'medications', 'lifestyle', 'monitoring'];

  // Care team workflow checklist items
  const careTasks = [
    {
      id: 'nurse',
      label: 'Nurse Triage & Vitals',
      owner: 'Ns. Ratna Dewi, S.Kep',
      done: visit.visitStatus !== 'Waiting',
      meta: visit.triagedAt ?? 'Pending',
      actionLabel: visit.visitStatus !== 'Waiting' ? 'Completed' : 'Mark Ready for GP',
      onClick: onMarkReadyForGp,
    },
    {
      id: 'doctor',
      label: 'GP Consultation & SOAP Sign-Off',
      owner: 'dr. Ahmad Fauzi',
      done: visit.visitStatus === 'Completed',
      meta: visit.signedAt ?? 'Pending',
      actionLabel: visit.visitStatus === 'Completed' ? 'Signed' : 'Open SOAP Note',
      onClick: () => (visit.visitStatus === 'Completed' ? onChangeTab('soap') : onChangeTab('soap')),
    },
    {
      id: 'pharmacy',
      label: 'Pharmacy Verification & Dispense',
      owner: 'apt. Dini Kusuma, S.Farm',
      done: visit.pharmacyStatus === 'Dispensed',
      meta: visit.dispensedAt ?? (recMeds.length > 0 ? 'Pending Rx' : 'No Rx needed'),
      actionLabel: visit.pharmacyStatus === 'Dispensed' ? 'Dispensed' : 'Verify & Dispense',
      onClick: onDispenseMeds,
    },
    {
      id: 'specialist',
      label: 'Cardiologist Referral (Sp.JP)',
      owner: 'dr. Hendra Gunawan, Sp.JP',
      done: visit.referralStatus === 'Accepted',
      meta: visit.referralAcceptedAt ?? (visit.referralStatus === 'Referred' ? 'Referred' : urgentProven ? 'Recommended' : 'Not required'),
      actionLabel: visit.referralStatus === 'Accepted' ? 'Accepted' : visit.referralStatus === 'Referred' ? 'Accept Referral' : 'Route Referral',
      onClick: () => (visit.referralStatus === 'None' ? onRouteReferral() : onAcceptReferral()),
    },
    {
      id: 'fhir',
      label: 'SATUSEHAT HL7 FHIR R4 Sync',
      owner: 'Rizky Pratama, A.Md.RMIK',
      done: visit.fhirSynced,
      meta: visit.fhirSyncedAt ?? 'Not synced',
      actionLabel: visit.fhirSynced ? 'Synced' : 'Sync Now',
      onClick: onSyncSatusehat,
    },
  ];

  return (
    <div className="space-y-5">
      {/* PERSISTENT OPENMRS O3 PATIENT BANNER + PINNED VITALS STRIP */}
      <section className="rounded-lg border border-slate-200 bg-white">
        {/* Identity Row */}
        <div className="flex flex-col gap-3 px-5 py-3.5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-[#005d5d] text-sm font-bold text-white">
              {getPatientInitials(visit.displayName)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-slate-900">{visit.displayName}</h1>
                <span className="text-xs font-medium text-slate-600">
                  {patient.sex === 'M' ? 'Male' : 'Female'} &bull; {patient.age} yrs
                </span>
                <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${RISK_PILL[fc.overall_risk_tier]}`}>
                  {fc.overall_risk_tier} CVD Risk
                </span>
                <span
                  className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                    hasAllergy
                      ? 'border-red-300 bg-red-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  {hasAllergy ? `Allergy: ${visit.allergies[0]}` : 'NKDA'}
                </span>
                <span className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                  {visit.visitStatus}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-500">
                <span>DOB: <span className="font-clinical-mono text-slate-700">{visit.dob}</span></span>
                <span>&bull;</span>
                <span>RM: <span className="font-clinical-mono font-medium text-slate-800">{patient.patient_id}</span></span>
                <span>&bull;</span>
                <span>BPJS: <span className="font-clinical-mono text-slate-700">{visit.bpjsNo}</span></span>
                <span className="hidden sm:inline">&bull;</span>
                <span className="w-full sm:w-auto truncate max-w-md text-slate-600">{visit.chiefComplaint}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#005d5d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#004b4d] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Record Vitals
            </button>
            <button
              type="button"
              onClick={() => onChangeTab('soap')}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5 text-[#005d5d]" /> Clinical Note
            </button>
            <button
              type="button"
              onClick={() => onChangeTab('referral')}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5 text-slate-600" /> Export / Print
            </button>
          </div>
        </div>

        {/* Pinned Horizontal Vitals & Biometrics Strip (OpenMRS O3 Style) */}
        <div className="relative border-t border-slate-200 bg-slate-50/60 px-5 py-2.5">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              <Activity className="h-3 w-3 text-[#005d5d]" />
              Vitals &amp; Screening Panel
              <button
                type="button"
                onClick={() => setRefInfoOpen((prev) => !prev)}
                className="ml-1 inline-flex items-center gap-1 rounded px-1 py-0.5 text-[10px] font-medium normal-case tracking-normal text-teal-700 hover:bg-teal-50 cursor-pointer"
              >
                <Info className="h-3 w-3" /> Normal ranges
              </button>
            </div>
            <button
              type="button"
              onClick={() => onChangeTab('vitals')}
              className="text-[11px] font-semibold text-[#005d5d] hover:underline cursor-pointer no-print"
            >
              Full history &amp; edit →
            </button>
          </div>

          {refInfoOpen && (
            <div className="mb-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border border-slate-700 bg-slate-900 px-3.5 py-2 text-[11px] text-slate-100">
              <span><strong>BP:</strong> &lt;120/80 mmHg</span>
              <span><strong>Total Chol:</strong> &lt;200 mg/dL</span>
              <span><strong>HDL:</strong> ≥40 (M) / ≥50 (F) mg/dL</span>
              <span><strong>BMI:</strong> 18.5–24.9 kg/m²</span>
              <span><strong>Fasting Sugar:</strong> &lt;100 mg/dL</span>
              <span><strong>10-Yr Risk:</strong> &lt;10% Low</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            <div className={`rounded border px-2.5 py-1.5 ${bpFlag.tone === 'critical' ? 'border-red-300 bg-red-50' : bpFlag.tone === 'warn' ? 'border-amber-200 bg-amber-50' : 'border-slate-200 bg-white'}`}>
              <div className="text-[10px] text-slate-500">BP</div>
              <div className="font-clinical-mono text-sm font-semibold text-slate-900">
                {patient.sbp}/{patient.dbp} <span className="text-[10px] font-normal text-slate-500">mmHg</span>
              </div>
              <div className={`text-[10px] font-semibold ${bpFlag.tone === 'critical' ? 'text-red-700' : bpFlag.tone === 'warn' ? 'text-amber-700' : 'text-emerald-700'}`}>
                {bpFlag.label}
              </div>
            </div>

            <div className={`rounded border px-2.5 py-1.5 ${cholFlag?.tone === 'critical' ? 'border-red-300 bg-red-50' : cholFlag?.tone === 'warn' ? 'border-amber-200 bg-amber-50' : 'border-slate-200 bg-white'}`}>
              <div className="text-[10px] text-slate-500">Total Chol</div>
              <div className="font-clinical-mono text-sm font-semibold text-slate-900">
                {patient.total_chol ?? '—'} <span className="text-[10px] font-normal text-slate-500">{useLipids ? 'mg/dL' : 'BMI Mode'}</span>
              </div>
              <div className={`text-[10px] font-semibold ${cholFlag?.tone === 'critical' ? 'text-red-700' : cholFlag?.tone === 'warn' ? 'text-amber-700' : 'text-slate-500'}`}>
                {cholFlag ? cholFlag.label : 'No Lab'}
              </div>
            </div>

            <div className={`rounded border px-2.5 py-1.5 ${hdlFlag?.tone === 'warn' ? 'border-amber-200 bg-amber-50' : 'border-slate-200 bg-white'}`}>
              <div className="text-[10px] text-slate-500">HDL Chol</div>
              <div className="font-clinical-mono text-sm font-semibold text-slate-900">
                {patient.hdl_chol ?? '—'} <span className="text-[10px] font-normal text-slate-500">{useLipids ? 'mg/dL' : ''}</span>
              </div>
              <div className={`text-[10px] font-semibold ${hdlFlag?.tone === 'warn' ? 'text-amber-700' : 'text-slate-500'}`}>
                {hdlFlag ? hdlFlag.label : 'No Lab'}
              </div>
            </div>

            <div className={`rounded border px-2.5 py-1.5 ${bmiFlag.tone === 'warn' ? 'border-amber-200 bg-amber-50' : 'border-slate-200 bg-white'}`}>
              <div className="text-[10px] text-slate-500">BMI</div>
              <div className="font-clinical-mono text-sm font-semibold text-slate-900">
                {patient.bmi.toFixed(1)} <span className="text-[10px] font-normal text-slate-500">kg/m²</span>
              </div>
              <div className={`text-[10px] font-semibold ${bmiFlag.tone === 'warn' ? 'text-amber-700' : 'text-emerald-700'}`}>
                {bmiFlag.label}
              </div>
            </div>

            <div className={`rounded border px-2.5 py-1.5 ${fbgFlag?.tone === 'critical' ? 'border-red-300 bg-red-50' : fbgFlag?.tone === 'warn' ? 'border-amber-200 bg-amber-50' : 'border-slate-200 bg-white'}`}>
              <div className="text-[10px] text-slate-500">Fasting Sugar</div>
              <div className="font-clinical-mono text-sm font-semibold text-slate-900">
                {patient.fasting_glucose ?? '—'} <span className="text-[10px] font-normal text-slate-500">mg/dL</span>
              </div>
              <div className={`text-[10px] font-semibold ${fbgFlag?.tone === 'critical' ? 'text-red-700' : fbgFlag?.tone === 'warn' ? 'text-amber-700' : 'text-emerald-700'}`}>
                {fbgFlag?.label ?? 'Optional'}
              </div>
            </div>

            <div className={`rounded border px-2.5 py-1.5 ${fc.overall_risk_tier === 'High' ? 'border-red-300 bg-red-50' : fc.overall_risk_tier === 'Moderate' ? 'border-amber-200 bg-amber-50' : 'border-emerald-200 bg-emerald-50'}`}>
              <div className="text-[10px] text-slate-500">10-Yr CVD Risk</div>
              <div className="font-clinical-mono text-sm font-bold text-slate-900">
                {fc.framingham_primary_pct.toFixed(1)}%
              </div>
              <div className="font-clinical-mono text-[10px] font-semibold text-slate-700">
                CF {fc.composite_cvd_cf.toFixed(2)} &bull; {fc.overall_risk_tier}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 1: PATIENT SUMMARY (DEFAULT OPENMRS O3 / MEDPLUM VIEW) */}
      {activeTab === 'summary' && (
        <div className="space-y-5">
          {/* CDSS Decision Support Summary Card */}
          <section
            className={`rounded-lg border p-5 ${
              urgentProven
                ? 'border-red-200 bg-white'
                : fc.overall_risk_tier === 'Moderate'
                ? 'border-amber-200 bg-white'
                : 'border-emerald-200 bg-white'
            }`}
          >
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-2 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2">
                  {urgentProven ? (
                    <span className="inline-flex items-center gap-1 rounded bg-red-600 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                      <AlertTriangle className="h-3 w-3" /> Urgent Sp.JP Alert
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded bg-[#005d5d] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                      CDSS Assessment
                    </span>
                  )}
                  <span className="text-xs text-slate-500">
                    {useLipids ? 'Framingham 2008 Lipids Model' : 'Framingham 2008 BMI Backup Model'} &bull;{' '}
                    <span className="font-clinical-mono text-slate-700">
                      Lipids {fc.framingham_lipids.risk_pct.toFixed(1)}% / BMI {fc.framingham_bmi.risk_pct.toFixed(1)}%
                    </span>
                  </span>
                </div>

                <h2 className="text-base font-bold text-slate-900">
                  {urgentProven
                    ? 'Urgent cardiology (Sp.JP) review & active risk-reduction therapy recommended'
                    : fc.overall_risk_tier === 'High'
                    ? 'High 10-year cardiovascular risk — initiate intensive medical management'
                    : fc.overall_risk_tier === 'Moderate'
                    ? 'Moderate 10-year cardiovascular risk — lifestyle counseling & preventive review'
                    : 'Low 10-year cardiovascular risk — routine annual screening recommended'}
                </h2>

                <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3">
                  {groupedActions.slice(0, 3).map((act) => (
                    <div key={act.id} className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5 text-xs">
                      <div className="font-semibold text-slate-900">{act.title}</div>
                      <div className="font-clinical-mono mt-0.5 text-[10px] text-slate-500">
                        {ACTION_GROUP_LABELS[act.group].short} &bull; {act.sourceRules.join(', ')}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 shrink-0 lg:flex-col">
                <button
                  type="button"
                  onClick={() => onChangeTab('soap')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#005d5d] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#004b4d] cursor-pointer"
                >
                  Start SOAP Note <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onChangeTab('rules')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                >
                  Inspect {fc.fired_rules_count}/28 Rules
                </button>
              </div>
            </div>
          </section>

          {/* 2-Column Modular EHR Widgets Grid */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left Column (7 cols) */}
            <div className="space-y-5 lg:col-span-7">
              {/* Recent Vitals & Labs Flowsheet */}
              <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Recent Vitals &amp; Labs
                  </h3>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(true)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#005d5d] hover:underline cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Record
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-100 text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="py-2 pl-4 pr-3 text-left">Date</th>
                        <th className="px-3 py-2 text-left">BP (mmHg)</th>
                        <th className="px-3 py-2 text-left">TC / HDL</th>
                        <th className="px-3 py-2 text-left">BMI</th>
                        <th className="py-2 pl-3 pr-4 text-left">FBG</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-clinical-mono">
                      <tr>
                        <td className="py-2.5 pl-4 pr-3 font-sans font-semibold text-slate-900">Today</td>
                        <td className={`px-3 py-2.5 ${cellHighlight(bpFlag.tone)}`}>
                          {patient.sbp}/{patient.dbp}
                        </td>
                        <td className={`px-3 py-2.5 ${cellHighlight(cholFlag?.tone)}`}>
                          {patient.total_chol ?? '—'} / {patient.hdl_chol ?? '—'}
                        </td>
                        <td className={`px-3 py-2.5 ${cellHighlight(bmiFlag.tone)}`}>
                          {patient.bmi.toFixed(1)}
                        </td>
                        <td className={`py-2.5 pl-3 pr-4 ${cellHighlight(fbgFlag?.tone)}`}>
                          {patient.fasting_glucose ?? '—'}
                        </td>
                      </tr>
                      {visit.priorVitals.map((pv) => (
                        <tr key={pv.date} className="text-slate-600">
                          <td className="py-2.5 pl-4 pr-3 font-sans">{pv.date}</td>
                          <td className="px-3 py-2.5">
                            {pv.sbp}/{pv.dbp}
                          </td>
                          <td className="px-3 py-2.5">
                            {pv.total_chol ?? '—'} / {pv.hdl_chol ?? '—'}
                          </td>
                          <td className="px-3 py-2.5">{pv.bmi.toFixed(1)}</td>
                          <td className="py-2.5 pl-3 pr-4">{pv.fasting_glucose ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Active Conditions & ICD-10 Diagnoses */}
              <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Active Conditions &amp; ICD-10 ({fc.icd10_codes.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => onChangeTab('referral')}
                    className="text-xs font-semibold text-[#005d5d] hover:underline cursor-pointer"
                  >
                    FHIR Sync →
                  </button>
                </div>
                <table className="min-w-full divide-y divide-slate-100 text-xs">
                  <thead>
                    <tr className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-2 pl-4 pr-3 text-left">ICD-10</th>
                      <th className="px-3 py-2 text-left">Diagnosis / Condition</th>
                      <th className="py-2 pl-3 pr-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {fc.icd10_codes.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-4 py-4 text-slate-500">
                          No active cardiovascular diagnoses mapped.
                        </td>
                      </tr>
                    ) : (
                      fc.icd10_codes.map((c) => (
                        <tr key={c.code}>
                          <td className="font-clinical-mono py-2.5 pl-4 pr-3 font-semibold text-[#005d5d] whitespace-nowrap">
                            {c.code}
                          </td>
                          <td className="px-3 py-2.5 text-slate-800">{c.description}</td>
                          <td className="py-2.5 pl-3 pr-4 text-right">
                            <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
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
              <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Active &amp; Recommended Medications ({recMeds.length + visit.customMedOrders.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => onChangeTab('meds')}
                    className="text-xs font-semibold text-[#005d5d] hover:underline cursor-pointer"
                  >
                    Manage orders →
                  </button>
                </div>
                <div className="divide-y divide-slate-100">
                  {recMeds.length === 0 && visit.customMedOrders.length === 0 ? (
                    <div className="px-4 py-5 text-xs text-slate-500">
                      No cardiovascular medications triggered for this patient.
                    </div>
                  ) : (
                    <>
                      {recMeds.map((m) => (
                        <div key={m.id} className="flex items-start justify-between gap-3 px-4 py-3 text-xs">
                          <div>
                            <div className="font-semibold text-slate-900">{m.drug}</div>
                            <div className="mt-0.5 text-[11px] text-slate-600">
                              {m.dosage} &bull; {m.frequency} &bull; {m.indication}
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded border px-2 py-0.5 text-[10px] font-semibold ${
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
                        <div key={cm.id} className="flex items-start justify-between gap-3 px-4 py-3 text-xs">
                          <div>
                            <div className="font-semibold text-slate-900">{cm.drug}</div>
                            <div className="mt-0.5 text-[11px] text-slate-600">
                              {cm.dosage} &bull; {cm.frequency} &bull; {cm.indication}
                            </div>
                          </div>
                          <span className="shrink-0 rounded border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800">
                            {cm.status}
                          </span>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              </section>
            </div>

            {/* Right Column (5 cols): Care Team Workflow + Encounter Timeline */}
            <div className="space-y-5 lg:col-span-5">
              {/* Care Team Tasks & Workflow (Medplum Style) */}
              <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <div className="border-b border-slate-200 px-4 py-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Care Team Tasks &amp; Workflow
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Shared status across all 5 Puskesmas &amp; hospital roles
                  </p>
                </div>
                <div className="divide-y divide-slate-100">
                  {careTasks.map((task) => (
                    <div key={task.id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span
                          className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border ${
                            task.done
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-300 bg-white text-transparent'
                          }`}
                        >
                          <Check className="h-3 w-3" />
                        </span>
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-slate-900">{task.label}</div>
                          <div className="truncate text-[10px] text-slate-500">
                            {task.owner} &bull; <span className="font-clinical-mono">{task.meta}</span>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={task.onClick}
                        className={`shrink-0 rounded border px-2.5 py-1 text-[10px] font-semibold cursor-pointer ${
                          task.done
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            : 'border-slate-300 bg-white text-slate-700 hover:border-[#005d5d] hover:text-[#005d5d]'
                        }`}
                      >
                        {task.actionLabel}
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              {/* Chronological Encounter Timeline (Elation / Medplum Style) */}
              <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <div className="border-b border-slate-200 px-4 py-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Encounter &amp; Activity Timeline
                  </h3>
                </div>
                <div className="p-4">
                  <div className="relative space-y-4 border-l border-slate-200 pl-4">
                    {visit.timeline.map((ev) => (
                      <div key={ev.id} className="relative text-xs">
                        <span
                          className={`absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white ${
                            ev.type === 'referral'
                              ? 'bg-red-600'
                              : ev.type === 'rx'
                              ? 'bg-amber-500'
                              : ev.type === 'fhir'
                              ? 'bg-emerald-600'
                              : 'bg-[#005d5d]'
                          }`}
                        />
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">{ev.title}</span>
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

      {/* SECTION 2: VITALS, LABS & ECG (FULL STRUCTURED ENTRY + FLOWSHEET) */}
      {activeTab === 'vitals' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Triage Vitals & History */}
            <section className="rounded-lg border border-slate-200 bg-white lg:col-span-6">
              <div className="border-b border-slate-200 px-5 py-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Triage Vitals &amp; Patient Profile
                </h2>
              </div>
              <div className="space-y-4 p-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block text-xs font-medium text-slate-700 sm:col-span-1">
                    <span className="flex min-h-[20px] items-center">Age (yrs)</span>
                    <input
                      type="number"
                      min={20}
                      max={85}
                      value={patient.age}
                      onChange={(e) => update('age', Number(e.target.value))}
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm font-clinical-mono focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-700">
                    <span className="flex min-h-[20px] items-center">Sex</span>
                    <select
                      value={patient.sex}
                      onChange={(e) => update('sex', e.target.value as 'M' | 'F')}
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
                    >
                      <option value="M">Male</option>
                      <option value="F">Female</option>
                    </select>
                  </label>
                  <label className="block text-xs font-medium text-slate-700">
                    <span className="flex min-h-[20px] items-center justify-between">
                      <span>BMI (kg/m²)</span>
                      <FlagBadge flag={bmiFlag} />
                    </span>
                    <input
                      type="number"
                      step="0.1"
                      min={14}
                      max={50}
                      value={patient.bmi}
                      onChange={(e) => update('bmi', Number(e.target.value))}
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm font-clinical-mono focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-medium text-slate-700">
                    <span className="flex min-h-[20px] items-center justify-between">
                      <span>Systolic BP (mmHg)</span>
                      <FlagBadge flag={bpFlag} />
                    </span>
                    <input
                      type="number"
                      min={80}
                      max={240}
                      value={patient.sbp}
                      onChange={(e) => update('sbp', Number(e.target.value))}
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm font-clinical-mono focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-700">
                    <span className="flex min-h-[20px] items-center">Diastolic BP (mmHg)</span>
                    <input
                      type="number"
                      min={50}
                      max={150}
                      value={patient.dbp}
                      onChange={(e) => update('dbp', Number(e.target.value))}
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm font-clinical-mono focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-slate-100 pt-3 text-xs text-slate-700">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={patient.on_bp_meds}
                      onChange={(e) => update('on_bp_meds', e.target.checked)}
                      className="h-4 w-4 rounded accent-[#005d5d]"
                    />
                    Taking BP medicine
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={patient.diabetes}
                      onChange={(e) => update('diabetes', e.target.checked)}
                      className="h-4 w-4 rounded accent-[#005d5d]"
                    />
                    Type 2 diabetes
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={patient.smoker}
                      onChange={(e) => update('smoker', e.target.checked)}
                      className="h-4 w-4 rounded accent-[#005d5d]"
                    />
                    Active smoker
                  </label>
                </div>
              </div>
            </section>

            {/* Laboratory Panel */}
            <section className="rounded-lg border border-slate-200 bg-white lg:col-span-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Laboratory Panel
                </h2>
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!useLipids}
                    onChange={(e) => {
                      if (e.target.checked) onUpdateFacts({ ...patient, total_chol: null, hdl_chol: null });
                      else onUpdateFacts({ ...patient, total_chol: 220, hdl_chol: 45 });
                    }}
                    className="h-3.5 w-3.5 rounded accent-[#005d5d]"
                  />
                  No lab test (use BMI backup model)
                </label>
              </div>
              <div className="space-y-4 p-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block text-xs font-medium text-slate-700">
                    <span className="flex min-h-[20px] items-center justify-between">
                      <span>Total Chol</span>
                      <FlagBadge flag={cholFlag} />
                    </span>
                    <input
                      type="number"
                      disabled={!useLipids}
                      value={patient.total_chol ?? ''}
                      placeholder="Not measured"
                      onChange={(e) =>
                        update('total_chol', e.target.value === '' ? null : Number(e.target.value))
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm font-clinical-mono disabled:bg-slate-50 disabled:text-slate-400 focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-700">
                    <span className="flex min-h-[20px] items-center justify-between">
                      <span>HDL Chol</span>
                      <FlagBadge flag={hdlFlag} />
                    </span>
                    <input
                      type="number"
                      disabled={!useLipids}
                      value={patient.hdl_chol ?? ''}
                      placeholder="Not measured"
                      onChange={(e) =>
                        update('hdl_chol', e.target.value === '' ? null : Number(e.target.value))
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm font-clinical-mono disabled:bg-slate-50 disabled:text-slate-400 focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-700">
                    <span className="flex min-h-[20px] items-center justify-between">
                      <span>Fasting Sugar</span>
                      <FlagBadge flag={fbgFlag} />
                    </span>
                    <input
                      type="number"
                      value={patient.fasting_glucose ?? ''}
                      placeholder="Optional"
                      onChange={(e) =>
                        update('fasting_glucose', e.target.value === '' ? null : Number(e.target.value))
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm font-clinical-mono focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
                    />
                  </label>
                </div>

                <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Active Model: <strong className="text-slate-900">{useLipids ? 'Framingham 2008 Lipids' : 'Framingham 2008 BMI Backup'}</strong>
                  </span>
                  <span className="font-clinical-mono font-semibold text-slate-900">
                    Lipids {fc.framingham_lipids.risk_pct.toFixed(1)}% &bull; BMI {fc.framingham_bmi.risk_pct.toFixed(1)}%
                  </span>
                </div>
              </div>
            </section>
          </div>

          {/* Symptoms, 12-Lead ECG & Stress Test */}
          <section className="rounded-lg border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Symptoms, 12-Lead ECG &amp; Exercise Stress Test
              </h2>
              <button
                type="button"
                onClick={() =>
                  onSaveVitalsToTimeline(
                    `Updated vitals/ECG: BP ${patient.sbp}/${patient.dbp}, TC ${patient.total_chol ?? '—'}, Oldpeak ${patient.oldpeak} mm, Risk ${fc.framingham_primary_pct.toFixed(1)}%.`
                  )
                }
                className="rounded-md bg-[#005d5d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#004b4d] cursor-pointer"
              >
                Save &amp; Log Snapshot
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block text-xs font-medium text-slate-700">
                Chest Pain Type
                <select
                  value={patient.chest_pain_type}
                  onChange={(e) => update('chest_pain_type', Number(e.target.value))}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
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
                  step="0.1"
                  min={0}
                  max={6.5}
                  value={patient.oldpeak}
                  onChange={(e) => update('oldpeak', Number(e.target.value))}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm font-clinical-mono focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
                />
              </label>

              <label className="block text-xs font-medium text-slate-700">
                ECG ST Slope
                <select
                  value={patient.slope}
                  onChange={(e) => update('slope', Number(e.target.value))}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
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
                  min={60}
                  max={220}
                  value={patient.thalach ?? ''}
                  placeholder={`~${220 - patient.age} expected`}
                  onChange={(e) => update('thalach', e.target.value === '' ? null : Number(e.target.value))}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm font-clinical-mono focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-slate-100 px-5 py-3 text-xs text-slate-700">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={patient.exang}
                  onChange={(e) => update('exang', e.target.checked)}
                  className="h-4 w-4 rounded accent-[#005d5d]"
                />
                Exercise-induced chest pain (angina)
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={patient.atrial_risk_flag}
                  onChange={(e) => update('atrial_risk_flag', e.target.checked)}
                  className="h-4 w-4 rounded accent-[#005d5d]"
                />
                Irregular heartbeat / palpitation risk flag
              </label>
            </div>
          </section>

          {/* Longitudinal Flowsheet */}
          <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Longitudinal Vitals &amp; Labs Flowsheet
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100 text-xs">
                <thead>
                  <tr className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 pl-5 pr-3 text-left">Visit Date</th>
                    <th className="px-3 py-2.5 text-left">Systolic / Diastolic (&lt;120/80)</th>
                    <th className="px-3 py-2.5 text-left">Total Chol (&lt;200)</th>
                    <th className="px-3 py-2.5 text-left">HDL (≥40/50)</th>
                    <th className="px-3 py-2.5 text-left">BMI (18.5–24.9)</th>
                    <th className="py-2.5 pl-3 pr-5 text-left">Fasting Sugar (&lt;100)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-clinical-mono">
                  <tr>
                    <td className="py-2.5 pl-5 pr-3 font-sans font-semibold text-slate-900">Today (Active)</td>
                    <td className={`px-3 py-2.5 ${cellHighlight(bpFlag.tone)}`}>{patient.sbp}/{patient.dbp} mmHg</td>
                    <td className={`px-3 py-2.5 ${cellHighlight(cholFlag?.tone)}`}>{patient.total_chol ?? '—'} mg/dL</td>
                    <td className={`px-3 py-2.5 ${cellHighlight(hdlFlag?.tone)}`}>{patient.hdl_chol ?? '—'} mg/dL</td>
                    <td className={`px-3 py-2.5 ${cellHighlight(bmiFlag.tone)}`}>{patient.bmi.toFixed(1)} kg/m²</td>
                    <td className={`py-2.5 pl-3 pr-5 ${cellHighlight(fbgFlag?.tone)}`}>{patient.fasting_glucose ?? '—'} mg/dL</td>
                  </tr>
                  {visit.priorVitals.map((pv) => (
                    <tr key={pv.date} className="text-slate-600">
                      <td className="py-2.5 pl-5 pr-3 font-sans">{pv.date}</td>
                      <td className="px-3 py-2.5">{pv.sbp}/{pv.dbp} mmHg</td>
                      <td className="px-3 py-2.5">{pv.total_chol ?? '—'} mg/dL</td>
                      <td className="px-3 py-2.5">{pv.hdl_chol ?? '—'} mg/dL</td>
                      <td className="px-3 py-2.5">{pv.bmi.toFixed(1)} kg/m²</td>
                      <td className="py-2.5 pl-3 pr-5">{pv.fasting_glucose ?? '—'} mg/dL</td>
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
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section className="overflow-hidden rounded-lg border border-slate-200 bg-white lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Clinical Encounter Note (SOAP)</h2>
                <p className="text-[11px] text-slate-500">
                  Author: {activeClinician.name} ({activeClinician.shortRole})
                  {visit.signedAt && ` • Last signed ${visit.signedAt} by ${visit.signedBy}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSoapDraft(buildDefaultSoapDraft(visit, fc))}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset Draft
              </button>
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
                    value={soapDraft[key]}
                    onChange={(e) => setSoapDraft((prev) => ({ ...prev, [key]: e.target.value }))}
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-xs font-normal leading-relaxed text-slate-900 focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
                  />
                </label>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <div className="text-xs font-medium text-emerald-700">{soapSavedToast ?? ''}</div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveSoap(false)}
                  className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveSoap(true)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#005d5d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#004b4d] cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Sign &amp; Finalize Encounter
                </button>
              </div>
            </div>
          </section>

          {/* Interactive Care Plan Order Checklist */}
          <section className="self-start overflow-hidden rounded-lg border border-slate-200 bg-white lg:col-span-4">
            <div className="border-b border-slate-200 px-4 py-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <ClipboardList className="h-3.5 w-3.5 text-[#005d5d]" />
                CDSS Care Plan Checklist
              </h3>
            </div>
            <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
              {groupOrder.map((gKey) => {
                const list = groupedActions.filter((a) => a.group === gKey);
                if (list.length === 0) return null;
                return (
                  <div key={gKey} className="p-4 space-y-2">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {ACTION_GROUP_LABELS[gKey].label}
                    </div>
                    {list.map((act) => {
                      const checked = visit.checkedActions.includes(act.id);
                      return (
                        <label
                          key={act.id}
                          className={`flex items-start gap-2 rounded-md border p-2.5 text-xs cursor-pointer ${
                            checked
                              ? 'border-emerald-200 bg-emerald-50/50'
                              : act.priority === 'urgent'
                              ? 'border-red-200 bg-red-50/40'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => onToggleAction(act.id)}
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#005d5d]"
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
      )}

      {/* SECTION 4: MEDICATIONS & ORDERS */}
      {activeTab === 'meds' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-8">
            <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
                <h2 className="text-sm font-bold text-slate-900">Active &amp; CDSS-Recommended Orders</h2>
                <span
                  className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${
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
                    <tr className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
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
                        <td className="py-3 pl-5 pr-3 font-semibold text-slate-900">{m.drug}</td>
                        <td className="px-3 py-3 text-slate-700">{m.dosage} &bull; {m.frequency} ({m.duration})</td>
                        <td className="px-3 py-3 text-slate-600">{m.indication}</td>
                        <td className="font-clinical-mono py-3 pl-3 pr-5 text-[10px] text-[#005d5d]">{m.sourceRules.join(', ')}</td>
                      </tr>
                    ))}
                    {visit.customMedOrders.map((cm) => (
                      <tr key={cm.id}>
                        <td className="py-3 pl-5 pr-3 font-semibold text-slate-900">{cm.drug}</td>
                        <td className="px-3 py-3 text-slate-700">{cm.dosage} &bull; {cm.frequency}</td>
                        <td className="px-3 py-3 text-slate-600">{cm.indication}</td>
                        <td className="py-3 pl-3 pr-5 text-[10px] text-slate-500">{cm.orderedBy}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Add Custom Prescription Form */}
            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-3">
                + Add Custom Prescription Order
              </h3>
              <form onSubmit={handleAddMedSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-xs font-medium text-slate-700">
                  Medication Name &amp; Strength *
                  <input
                    required
                    value={newDrug}
                    onChange={(e) => setNewDrug(e.target.value)}
                    placeholder="e.g., Aspirin 80 mg"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-700">
                  Dosage
                  <input
                    value={newDosage}
                    onChange={(e) => setNewDosage(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-700">
                  Frequency
                  <input
                    value={newFreq}
                    onChange={(e) => setNewFreq(e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-700">
                  Clinical Indication
                  <input
                    value={newIndication}
                    onChange={(e) => setNewIndication(e.target.value)}
                    placeholder="e.g., Secondary prevention"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
                  />
                </label>
                <div className="sm:col-span-2 flex justify-end pt-1">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Order to Basket
                  </button>
                </div>
              </form>
            </section>
          </div>

          {/* Pharmacist Safety Verification Panel */}
          <section className="self-start rounded-lg border border-slate-200 bg-white p-5 space-y-4 lg:col-span-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-[#005d5d]" />
              Pharmacist Verification
            </div>

            <div
              className={`rounded-md border p-3 text-xs ${
                hasAllergy
                  ? 'border-red-200 bg-red-50 text-red-900'
                  : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              <div className="font-semibold">Patient Allergies</div>
              <div className="mt-0.5">{visit.allergies.join(', ')}</div>
            </div>

            <div className="space-y-2.5 text-xs text-slate-700">
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allergyChecked}
                  onChange={(e) => setAllergyChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#005d5d]"
                />
                No allergy or drug-drug contraindication identified
              </label>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={doseChecked}
                  onChange={(e) => setDoseChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#005d5d]"
                />
                Dosage timing &amp; daily adherence counseling completed
              </label>
            </div>

            <button
              type="button"
              onClick={onDispenseMeds}
              className={`flex w-full items-center justify-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold cursor-pointer ${
                visit.pharmacyStatus === 'Dispensed'
                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  : 'bg-[#005d5d] text-white hover:bg-[#004b4d]'
              }`}
            >
              <Pill className="h-3.5 w-3.5" />
              {visit.pharmacyStatus === 'Dispensed'
                ? `Dispensed ${visit.dispensedAt ?? ''}`
                : 'Verify & Dispense Medication'}
            </button>
          </section>
        </div>
      )}

      {/* SECTION 5: REFERRALS & SATUSEHAT FHIR R4 */}
      {activeTab === 'referral' && (
        <div className="space-y-5">
          {/* Printable Hospital Sp.JP Referral Letter */}
          <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3 no-print">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Hospital Referral Letter (Surat Rujukan Sp.JP)
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {visit.referralStatus === 'None' && (
                  <button
                    type="button"
                    onClick={onRouteReferral}
                    className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" /> Route to Sp.JP
                  </button>
                )}
                {visit.referralStatus !== 'None' && (
                  <button
                    type="button"
                    onClick={onAcceptReferral}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      visit.referralStatus === 'Accepted'
                        ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'bg-[#005d5d] text-white hover:bg-[#004b4d]'
                    }`}
                  >
                    <Stethoscope className="h-3.5 w-3.5" />
                    {visit.referralStatus === 'Accepted' ? 'Referral Accepted' : 'Accept Referral'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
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
                <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                  <div className="text-[10px] text-slate-500">Patient</div>
                  <div className="font-semibold text-slate-900">{visit.displayName}</div>
                  <div className="text-[10px] text-slate-500">{patient.age}y {patient.sex === 'M' ? 'Male' : 'Female'}</div>
                </div>
                <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                  <div className="text-[10px] text-slate-500">Blood Pressure</div>
                  <div className="font-clinical-mono font-semibold text-slate-900">{patient.sbp}/{patient.dbp} mmHg</div>
                  <div className="text-[10px] text-slate-500">{bpFlag.label}</div>
                </div>
                <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                  <div className="text-[10px] text-slate-500">10-Year CVD Risk</div>
                  <div className="font-clinical-mono font-semibold text-red-700">{fc.framingham_primary_pct.toFixed(1)}%</div>
                  <div className="text-[10px] text-slate-500">CF {fc.composite_cvd_cf.toFixed(4)}</div>
                </div>
                <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                  <div className="text-[10px] text-slate-500">ECG / Max HR</div>
                  <div className="font-clinical-mono font-semibold text-slate-900">ST {patient.oldpeak} mm</div>
                  <div className="text-[10px] text-slate-500">HR {patient.thalach ?? '—'} bpm</div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <div className="font-semibold text-slate-800 mb-1.5">Active ICD-10 Diagnoses</div>
                  <ul className="space-y-1 text-slate-700">
                    {fc.icd10_codes.map((c) => (
                      <li key={c.code}>
                        <span className="font-clinical-mono font-semibold text-[#005d5d]">{c.code}</span> — {c.description}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="font-semibold text-slate-800 mb-1.5">Primary Care Actions Initiated</div>
                  <ul className="list-disc space-y-1 pl-4 text-slate-700">
                    {groupedActions.slice(0, 5).map((a) => (
                      <li key={a.id}>{a.title}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </section>

          {/* SATUSEHAT HL7 FHIR R4 Bundle */}
          <section className="overflow-hidden rounded-lg border border-slate-200 bg-white no-print">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <FileJson className="h-4 w-4 text-[#005d5d]" />
                  SATUSEHAT HL7 FHIR R4 Bundle
                </h2>
                <p className="text-[11px] text-slate-500">
                  {fhirEntries.length} FHIR resources ready for Kemenkes RI SATUSEHAT interoperability
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyFhir}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {copiedFhir ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedFhir ? 'Copied' : 'Copy JSON'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadFhir}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" /> Download .json
                </button>
                <button
                  type="button"
                  onClick={onSyncSatusehat}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    visit.fhirSynced
                      ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'bg-[#005d5d] text-white hover:bg-[#004b4d]'
                  }`}
                >
                  <CloudUpload className="h-3.5 w-3.5" />
                  {visit.fhirSynced ? `Synced ${visit.fhirSyncedAt ?? ''}` : 'Sync to SATUSEHAT'}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 border-b border-slate-100 bg-slate-50 px-5 py-2.5">
              {fhirResourceCounts.map(([type, count]) => (
                <span
                  key={type}
                  className="font-clinical-mono inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700"
                >
                  {type} <span className="text-[#005d5d]">×{count}</span>
                </span>
              ))}
            </div>

            <pre className="font-clinical-mono max-h-[380px] overflow-auto bg-slate-950 p-4 text-[11px] leading-relaxed text-emerald-300">
              {fhirJson}
            </pre>
          </section>
        </div>
      )}

      {/* SECTION 6: CDSS RULES & REASONING AUDIT */}
      {activeTab === 'rules' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section className="overflow-hidden rounded-lg border border-slate-200 bg-white lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Forward Chaining Trace ({fc.fired_rules_count}/28 fired)
                </h2>
                <p className="text-[11px] text-slate-500">
                  Composite MYCIN CF: <span className="font-clinical-mono font-semibold text-slate-800">{fc.composite_cvd_cf.toFixed(4)}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAllRules((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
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
                  <div key={r.rule_id} className="px-5 py-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold text-slate-900">
                        <span className="font-clinical-mono mr-1.5 rounded border border-teal-200 bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#005d5d]">
                          {r.rule_id}
                        </span>
                        {r.name}
                      </div>
                      <span className="font-clinical-mono shrink-0 text-[10px] font-medium text-slate-600">
                        CF {r.rule_cf.toFixed(2)} → {r.running_hypothesis_cf.toFixed(3)}
                      </span>
                    </div>
                    <div className="font-clinical-mono mt-1.5 text-[11px] text-slate-500">{r.if_text}</div>
                    <div className="mt-0.5 text-[11px] font-medium text-[#005d5d]">{r.then_text}</div>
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
                        <div className="font-semibold text-slate-800">
                          <span className="font-clinical-mono mr-1.5 text-[#005d5d]">{rule.rule_id}</span>
                          {rule.name}
                        </div>
                        <span
                          className={`font-clinical-mono rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            didFire ? 'bg-[#005d5d] text-white' : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {didFire ? `FIRED (CF ${rule.cf.toFixed(2)})` : `IDLE (CF ${rule.cf.toFixed(2)})`}
                        </span>
                      </div>
                      <div className="font-clinical-mono mt-1 text-[10px] text-slate-500">{rule.if_text}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="self-start overflow-hidden rounded-lg border border-slate-200 bg-white lg:col-span-5">
            <div className="space-y-2 border-b border-slate-200 px-5 py-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Backward Chaining Goal Verifier</h2>
                <p className="text-[11px] text-slate-500">Test a clinical hypothesis and trace supporting vs. failed rules</p>
              </div>
              <select
                value={goal}
                onChange={(e) => setGoal(e.target.value as HypothesisId)}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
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
                className={`flex items-center justify-between rounded-md border px-3 py-2 text-xs font-semibold ${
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
                  {bc.proven
                    ? `PROVEN (${bc.supporting_rules_count}/${bc.candidate_rules_checked} rules)`
                    : 'NOT PROVEN'}
                </span>
                <span className="font-clinical-mono">CF {bc.goal_cf.toFixed(4)}</span>
              </div>

              <div className="space-y-2">
                {bc.trace.map((item) => (
                  <div
                    key={item.rule_id}
                    className={`rounded-md border px-3 py-2 text-xs ${
                      item.satisfied ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200 bg-slate-50/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        <span className="font-clinical-mono mr-1 text-slate-600">{item.rule_id}</span>
                        {item.rule_name}
                      </span>
                      <span
                        className={`font-clinical-mono rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          item.satisfied ? 'bg-emerald-700 text-white' : 'bg-slate-200 text-slate-600'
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

      {/* OPENMRS O3 RIGHT-SIDE WORKSPACE SLIDE-OVER DRAWER: + RECORD VITALS */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end no-print">
          <div className="fixed inset-0 bg-slate-900/35" onClick={() => setDrawerOpen(false)} />
          <aside className="relative z-10 flex h-full w-full max-w-[400px] flex-col border-l border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#004b4d] px-5 py-3.5 text-white">
              <div>
                <h2 className="text-sm font-bold">Record Vitals &amp; Labs</h2>
                <p className="font-clinical-mono text-[11px] text-teal-100">
                  Live 10-Yr Risk: {fc.framingham_primary_pct.toFixed(1)}% ({fc.overall_risk_tier})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded p-1 text-teal-100 hover:bg-white/15 hover:text-white cursor-pointer"
                aria-label="Close workspace drawer"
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
                    min={80}
                    max={240}
                    value={patient.sbp}
                    onChange={(e) => update('sbp', Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-clinical-mono focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
                  />
                </label>
                <label className="block font-medium text-slate-700">
                  Diastolic BP (mmHg)
                  <input
                    type="number"
                    min={50}
                    max={150}
                    value={patient.dbp}
                    onChange={(e) => update('dbp', Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-clinical-mono focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="font-semibold text-slate-800">Lipids Lab Panel</span>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!useLipids}
                    onChange={(e) => {
                      if (e.target.checked) onUpdateFacts({ ...patient, total_chol: null, hdl_chol: null });
                      else onUpdateFacts({ ...patient, total_chol: 220, hdl_chol: 45 });
                    }}
                    className="h-3.5 w-3.5 accent-[#005d5d]"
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
                    onChange={(e) =>
                      update('total_chol', e.target.value === '' ? null : Number(e.target.value))
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-clinical-mono disabled:bg-slate-50 focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
                  />
                </label>
                <label className="block font-medium text-slate-700">
                  HDL Chol (mg/dL)
                  <input
                    type="number"
                    disabled={!useLipids}
                    value={patient.hdl_chol ?? ''}
                    placeholder="No lab"
                    onChange={(e) =>
                      update('hdl_chol', e.target.value === '' ? null : Number(e.target.value))
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-clinical-mono disabled:bg-slate-50 focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block font-medium text-slate-700">
                  BMI (kg/m²)
                  <input
                    type="number"
                    step="0.1"
                    min={14}
                    max={50}
                    value={patient.bmi}
                    onChange={(e) => update('bmi', Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-clinical-mono focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
                  />
                </label>
                <label className="block font-medium text-slate-700">
                  Fasting Sugar (mg/dL)
                  <input
                    type="number"
                    value={patient.fasting_glucose ?? ''}
                    placeholder="Optional"
                    onChange={(e) =>
                      update('fasting_glucose', e.target.value === '' ? null : Number(e.target.value))
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-clinical-mono focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
                  />
                </label>
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-3">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={patient.on_bp_meds}
                    onChange={(e) => update('on_bp_meds', e.target.checked)}
                    className="h-4 w-4 accent-[#005d5d]"
                  />
                  Taking blood pressure medicine
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={patient.diabetes}
                    onChange={(e) => update('diabetes', e.target.checked)}
                    className="h-4 w-4 accent-[#005d5d]"
                  />
                  Known Type 2 diabetes
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={patient.smoker}
                    onChange={(e) => update('smoker', e.target.checked)}
                    className="h-4 w-4 accent-[#005d5d]"
                  />
                  Active smoker
                </label>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setDrawerEcgOpen((prev) => !prev)}
                  className="flex w-full items-center justify-between text-xs font-semibold text-slate-800 cursor-pointer"
                >
                  <span>ECG &amp; Chest Pain Findings</span>
                  {drawerEcgOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                {drawerEcgOpen && (
                  <div className="mt-3 space-y-3">
                    <label className="block font-medium text-slate-700">
                      Chest Pain Type
                      <select
                        value={patient.chest_pain_type}
                        onChange={(e) => update('chest_pain_type', Number(e.target.value))}
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option value={0}>None</option>
                        <option value={1}>Typical angina</option>
                        <option value={2}>Atypical</option>
                        <option value={3}>Non-anginal</option>
                        <option value={4}>Silent / asymptomatic</option>
                      </select>
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block font-medium text-slate-700">
                        Oldpeak (mm)
                        <input
                          type="number"
                          step="0.1"
                          value={patient.oldpeak}
                          onChange={(e) => update('oldpeak', Number(e.target.value))}
                          className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-clinical-mono"
                        />
                      </label>
                      <label className="block font-medium text-slate-700">
                        Max HR (bpm)
                        <input
                          type="number"
                          value={patient.thalach ?? ''}
                          onChange={(e) => update('thalach', e.target.value === '' ? null : Number(e.target.value))}
                          className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-clinical-mono"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="bg-slate-800 py-3.5 text-xs font-semibold text-white hover:bg-slate-900 cursor-pointer"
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
                className="bg-[#005d5d] py-3.5 text-xs font-semibold text-white hover:bg-[#004b4d] cursor-pointer"
              >
                Save &amp; Log to Timeline
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};

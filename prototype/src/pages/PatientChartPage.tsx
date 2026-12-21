import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudUpload,
  Copy,
  Download,
  FileJson,
  Lock,
  Pill,
  Printer,
  Send,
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
import { ClinicVisit, UserRole } from '../data/clinicStore';
import {
  ACTION_GROUP_LABELS,
  ActionGroupKey,
  VitalFlag,
  buildGroupedActions,
  getBmiFlag,
  getBpFlag,
  getCholFlag,
  getGlucoseFlag,
  getHdlFlag,
} from '../utils/clinicalActions';

interface PatientChartPageProps {
  role: UserRole;
  visit: ClinicVisit;
  onUpdateFacts: (facts: PatientFacts) => void;
  onToggleAction: (actionId: string) => void;
  onMarkReadyForGp: () => void;
  onSignAndRoute: () => void;
  onDispenseMeds: () => void;
  onAcceptReferral: () => void;
  onMarkFhirSynced: () => void;
}

const FlagPill: React.FC<{ flag: VitalFlag | null }> = ({ flag }) => {
  if (!flag || flag.tone === 'normal') return null;
  const cls =
    flag.tone === 'critical'
      ? 'bg-red-50 text-red-700 border-red-200'
      : 'bg-amber-50 text-amber-800 border-amber-200';
  return <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${cls}`}>{flag.label}</span>;
};

const TIER_BADGE: Record<RiskTier, string> = {
  Low: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Moderate: 'bg-amber-50 text-amber-800 border-amber-200',
  High: 'bg-red-50 text-red-800 border-red-200',
};

export const PatientChartPage: React.FC<PatientChartPageProps> = ({
  role,
  visit,
  onUpdateFacts,
  onToggleAction,
  onMarkReadyForGp,
  onSignAndRoute,
  onDispenseMeds,
  onAcceptReferral,
  onMarkFhirSynced,
}) => {
  const [subTab, setSubTab] = useState<'consult' | 'audit'>('consult');
  const [goal, setGoal] = useState<HypothesisId>('H_URGENT_REFERRAL');
  const [showAllRules, setShowAllRules] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<'referral' | 'fhir'>('referral');
  const [copied, setCopied] = useState(false);
  const [allergyChecked, setAllergyChecked] = useState(false);
  const [doseChecked, setDoseChecked] = useState(false);

  const patient = visit.facts;
  const fc = useMemo(() => runForwardChaining(patient), [patient]);
  const bc = useMemo(() => runBackwardChaining(patient, goal), [patient, goal]);
  const groupedActions = useMemo(() => buildGroupedActions(fc), [fc]);
  const medActions = useMemo(() => groupedActions.filter((a) => a.group === 'medications'), [groupedActions]);
  const fhirBundle = useMemo(() => generateFhirBundle(patient, fc), [patient, fc]);
  const fhirJson = useMemo(() => JSON.stringify(fhirBundle, null, 2), [fhirBundle]);
  const useLipids = patient.total_chol !== null && patient.hdl_chol !== null;
  const urgentProven = fc.fired_rules.some((r) => r.rule_id === 'R01' || r.rule_id === 'R26');
  const canEditVitals = role === 'nurse' || role === 'doctor';

  const update = <K extends keyof PatientFacts>(key: K, value: PatientFacts[K]) => {
    if (!canEditVitals) return;
    onUpdateFacts({ ...patient, [key]: value });
  };

  const handleCopyFhir = async () => {
    try {
      await navigator.clipboard.writeText(fhirJson);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  const handleDownloadFhir = () => {
    const blob = new Blob([fhirJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${patient.patient_id}_fhir_r4.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const bpFlag = getBpFlag(patient.sbp, patient.dbp);
  const cholFlag = getCholFlag(patient.total_chol);
  const hdlFlag = getHdlFlag(patient.hdl_chol, patient.sex);
  const fbgFlag = getGlucoseFlag(patient.fasting_glucose, patient.diabetes);
  const bmiFlag = getBmiFlag(patient.bmi);
  const groupOrder: ActionGroupKey[] = ['referral', 'medications', 'lifestyle', 'monitoring'];

  const renderBannerPrimaryAction = () => {
    if (role === 'nurse') {
      const sent = visit.visitStatus !== 'Waiting';
      return (
        <button
          onClick={onMarkReadyForGp}
          className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
            sent
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-teal-700 text-white hover:bg-teal-800'
          }`}
        >
          <Send className="h-3.5 w-3.5" />
          {sent ? `Sent to GP (${visit.triagedAt ?? 'Ready'})` : 'Send to Doctor'}
        </button>
      );
    }
    if (role === 'pharmacist') {
      const dispensed = visit.pharmacyStatus === 'Dispensed';
      return (
        <button
          onClick={onDispenseMeds}
          disabled={visit.pharmacyStatus === 'None' && medActions.length === 0}
          className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
            dispensed
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-teal-700 text-white hover:bg-teal-800'
          }`}
        >
          <Pill className="h-3.5 w-3.5" />
          {dispensed ? `Dispensed ${visit.dispensedAt ?? ''}` : 'Verify & Dispense'}
        </button>
      );
    }
    if (role === 'cardiologist') {
      const accepted = visit.referralStatus === 'Accepted';
      return (
        <button
          onClick={onAcceptReferral}
          className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
            accepted
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-teal-700 text-white hover:bg-teal-800'
          }`}
        >
          <Stethoscope className="h-3.5 w-3.5" />
          {accepted ? `Accepted ${visit.referralAcceptedAt ?? ''}` : 'Accept SpJP Referral'}
        </button>
      );
    }
    if (role === 'admin') {
      return (
        <button
          onClick={onMarkFhirSynced}
          className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
            visit.fhirSynced
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-teal-700 text-white hover:bg-teal-800'
          }`}
        >
          <CloudUpload className="h-3.5 w-3.5" />
          {visit.fhirSynced ? `Synced ${visit.fhirSyncedAt ?? ''}` : 'Sync to SATUSEHAT'}
        </button>
      );
    }
    return (
      <button
        onClick={onSignAndRoute}
        className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
          visit.visitStatus === 'Completed'
            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
            : 'bg-teal-700 text-white hover:bg-teal-800'
        }`}
      >
        <CheckCircle2 className="h-3.5 w-3.5" />
        {visit.visitStatus === 'Completed' ? `Signed ${visit.signedAt ?? ''}` : 'Sign & Route Visit'}
      </button>
    );
  };

  return (
    <div className="space-y-4">
      {/* Sticky Clinical Patient Banner */}
      <div className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-slate-900">{visit.displayName}</h1>
              <span className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${TIER_BADGE[fc.overall_risk_tier]}`}>
                {fc.overall_risk_tier} CVD Risk
              </span>
              {urgentProven && (
                <span className="inline-flex items-center gap-1 rounded bg-red-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                  <AlertTriangle className="h-3 w-3" /> SpJP Referral
                </span>
              )}
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                {visit.visitStatus}
              </span>
              {visit.pharmacyStatus !== 'None' && (
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${visit.pharmacyStatus === 'Dispensed' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}`}>
                  Rx: {visit.pharmacyStatus}
                </span>
              )}
              {visit.referralStatus !== 'None' && (
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${visit.referralStatus === 'Accepted' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-800 border border-red-200'}`}>
                  SpJP: {visit.referralStatus}
                </span>
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
              <span className="font-clinical-mono font-medium text-slate-700">{patient.patient_id}</span>
              <span>&bull;</span>
              <span>{patient.age} yrs, {patient.sex === 'M' ? 'Male' : 'Female'}</span>
              <span>&bull;</span>
              <span>BPJS <span className="font-clinical-mono">{visit.bpjsNo}</span></span>
              <span>&bull;</span>
              <span className="truncate max-w-md">{visit.chiefComplaint}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
            <button
              onClick={() => {
                setModalTab(role === 'admin' ? 'fhir' : 'referral');
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              <FileJson className="h-3.5 w-3.5 text-teal-700" /> Referral &amp; FHIR
            </button>
            {renderBannerPrimaryAction()}
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex items-center gap-6 border-t border-slate-200 px-5 no-print">
          <button
            onClick={() => setSubTab('consult')}
            className={`border-b-2 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
              subTab === 'consult'
                ? 'border-teal-700 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {role === 'nurse'
              ? 'Triage & Measurements'
              : role === 'pharmacist'
              ? 'Medication Review'
              : role === 'cardiologist'
              ? 'Referral Summary'
              : role === 'admin'
              ? 'ICD-10 & FHIR Coding'
              : 'Consultation & CDSS'}
          </button>
          <button
            onClick={() => setSubTab('audit')}
            className={`border-b-2 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
              subTab === 'audit'
                ? 'border-teal-700 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Reasoning &amp; Rule Audit
            <span className="font-clinical-mono ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
              {fc.fired_rules_count}/28
            </span>
          </button>
        </div>
      </div>

      {/* SPECIALIZED ROLE VIEWS ON SUB-TAB 1 */}
      {subTab === 'consult' && role === 'pharmacist' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section className="rounded-lg border border-slate-200 bg-white lg:col-span-7">
            <div className="border-b border-slate-100 px-4 py-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                Prescribed Medication Orders
              </h2>
            </div>
            <div className="p-4 space-y-3">
              {medActions.length === 0 ? (
                <div className="rounded-md border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-xs text-slate-500">
                  No blood pressure or cholesterol medications triggered for this patient.
                </div>
              ) : (
                medActions.map((act) => (
                  <div key={act.id} className="rounded-md border border-slate-200 bg-slate-50/50 p-3.5 text-xs">
                    <div className="font-semibold text-slate-900">{act.title}</div>
                    <div className="mt-1 text-slate-600">{act.detail}</div>
                    <div className="font-clinical-mono mt-1.5 text-[10px] text-slate-400">
                      Triggered by: {act.sourceRules.join(', ')}
                    </div>
                  </div>
                ))
              )}
              <div className="border-t border-slate-100 pt-3 space-y-2 text-xs text-slate-700">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allergyChecked}
                    onChange={(e) => setAllergyChecked(e.target.checked)}
                    className="h-4 w-4 accent-teal-700"
                  />
                  Drug allergies &amp; contraindications checked
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={doseChecked}
                    onChange={(e) => setDoseChecked(e.target.checked)}
                    className="h-4 w-4 accent-teal-700"
                  />
                  Dosage &amp; daily adherence counseling completed
                </label>
              </div>
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-4 lg:col-span-5 self-start space-y-3 text-xs">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700">Patient Snapshot (Read-Only)</h2>
            <div className="divide-y divide-slate-100">
              <div className="flex justify-between py-2"><span className="text-slate-500">Blood Pressure</span><span className="font-clinical-mono font-semibold">{patient.sbp}/{patient.dbp} mmHg</span></div>
              <div className="flex justify-between py-2"><span className="text-slate-500">Total Cholesterol / HDL</span><span className="font-clinical-mono font-semibold">{patient.total_chol ?? '—'} / {patient.hdl_chol ?? '—'} mg/dL</span></div>
              <div className="flex justify-between py-2"><span className="text-slate-500">Fasting Glucose</span><span className="font-clinical-mono font-semibold">{patient.fasting_glucose ?? '—'} mg/dL</span></div>
              <div className="flex justify-between py-2"><span className="text-slate-500">Existing BP Meds</span><span className="font-semibold">{patient.on_bp_meds ? 'Yes' : 'No'}</span></div>
              <div className="flex justify-between py-2"><span className="text-slate-500">10-Year CVD Risk</span><span className="font-clinical-mono font-semibold">{fc.framingham_primary_pct.toFixed(1)}% ({fc.overall_risk_tier})</span></div>
            </div>
            <div className="rounded-md bg-slate-50 border border-slate-200 px-3 py-2 text-[11px] text-slate-500 flex items-center gap-2">
              <Lock className="h-3.5 w-3.5 shrink-0" /> Vitals &amp; diagnoses are locked to Nurse / GP roles.
            </div>
          </section>
        </div>
      )}

      {subTab === 'consult' && role === 'cardiologist' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section className="rounded-lg border border-slate-200 bg-white lg:col-span-7">
            <div className="border-b border-slate-100 px-4 py-3 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                Specialist Referral Assessment
              </h2>
              <span className="font-clinical-mono text-[11px] text-slate-500">Signed by {visit.signedBy ?? 'Pending GP'}</span>
            </div>
            <div className="p-4 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                  <div className="text-[10px] text-slate-500">10-Yr CVD Risk</div>
                  <div className="font-clinical-mono text-base font-semibold text-red-700">{fc.framingham_primary_pct.toFixed(1)}%</div>
                </div>
                <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                  <div className="text-[10px] text-slate-500">BP (mmHg)</div>
                  <div className="font-clinical-mono text-base font-semibold text-slate-900">{patient.sbp}/{patient.dbp}</div>
                </div>
                <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                  <div className="text-[10px] text-slate-500">ECG Oldpeak</div>
                  <div className="font-clinical-mono text-base font-semibold text-slate-900">{patient.oldpeak} mm</div>
                </div>
                <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                  <div className="text-[10px] text-slate-500">Max HR</div>
                  <div className="font-clinical-mono text-base font-semibold text-slate-900">{patient.thalach ?? '—'} bpm</div>
                </div>
              </div>
              <div>
                <div className="font-semibold text-slate-800 mb-1.5">Urgent Warning Flags &amp; Actions</div>
                <ul className="space-y-1.5 list-disc pl-4 text-slate-700">
                  {groupedActions.map((a) => (
                    <li key={a.id}>
                      <strong>{a.title}:</strong> {a.detail}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-4 lg:col-span-5 self-start space-y-3 text-xs">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700">Referral ICD-10 Summary</h2>
            <div className="flex flex-wrap gap-1.5">
              {fc.icd10_codes.map((c) => (
                <span key={c.code} className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px]">
                  <span className="font-clinical-mono font-semibold text-teal-800">{c.code}</span>
                  <span className="text-slate-600">{c.description}</span>
                </span>
              ))}
            </div>
            <button
              onClick={() => setSubTab('audit')}
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
            >
              Verify backward chaining proof <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </section>
        </div>
      )}

      {subTab === 'consult' && role === 'admin' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section className="rounded-lg border border-slate-200 bg-white lg:col-span-6">
            <div className="border-b border-slate-100 px-4 py-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                ICD-10 Coding Audit ({fc.icd10_codes.length} codes)
              </h2>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {fc.icd10_codes.map((c) => (
                <div key={c.code} className="flex items-center gap-3 px-4 py-2.5">
                  <span className="font-clinical-mono rounded border border-teal-200 bg-teal-50 px-2 py-0.5 font-semibold text-teal-800">
                    {c.code}
                  </span>
                  <span className="text-slate-700">{c.description}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white lg:col-span-6">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                SATUSEHAT HL7 FHIR R4 Bundle
              </h2>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopyFhir}
                  className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  onClick={handleDownloadFhir}
                  className="inline-flex items-center gap-1 rounded bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  <Download className="h-3 w-3" /> Export
                </button>
              </div>
            </div>
            <pre className="font-clinical-mono max-h-[420px] overflow-auto bg-slate-950 p-4 text-[11px] leading-relaxed text-emerald-300">
              {fhirJson}
            </pre>
          </section>
        </div>
      )}

      {/* UNIFIED CONSULTATION / TRIAGE VIEW (DOCTOR & NURSE) */}
      {subTab === 'consult' && (role === 'doctor' || role === 'nurse') && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <section className="rounded-lg border border-slate-200 bg-white">
              <div className="border-b border-slate-100 px-4 py-2.5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  Vitals &amp; Medical History
                </h2>
              </div>
              <div className="p-4 space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block text-xs font-medium text-slate-600">
                    Patient Name
                    <input
                      value={patient.name}
                      onChange={(e) => update('name', e.target.value)}
                      className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-600">
                    Age (years)
                    <input
                      type="number"
                      min={20}
                      max={85}
                      value={patient.age}
                      onChange={(e) => update('age', Number(e.target.value))}
                      className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm font-clinical-mono text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-600">
                    Sex
                    <select
                      value={patient.sex}
                      onChange={(e) => update('sex', e.target.value as 'M' | 'F')}
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
                    >
                      <option value="M">Male</option>
                      <option value="F">Female</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block text-xs font-medium text-slate-600">
                    <span className="flex items-center justify-between">
                      <span>Systolic BP (mmHg)</span>
                      <FlagPill flag={bpFlag} />
                    </span>
                    <input
                      type="number"
                      min={80}
                      max={240}
                      value={patient.sbp}
                      onChange={(e) => update('sbp', Number(e.target.value))}
                      className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm font-clinical-mono text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-600">
                    Diastolic BP (mmHg)
                    <input
                      type="number"
                      min={50}
                      max={150}
                      value={patient.dbp}
                      onChange={(e) => update('dbp', Number(e.target.value))}
                      className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm font-clinical-mono text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-600">
                    <span className="flex items-center justify-between">
                      <span>BMI (kg/m²)</span>
                      <FlagPill flag={bmiFlag} />
                    </span>
                    <input
                      type="number"
                      step="0.1"
                      min={14}
                      max={50}
                      value={patient.bmi}
                      onChange={(e) => update('bmi', Number(e.target.value))}
                      className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm font-clinical-mono text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-slate-100 pt-3 text-xs text-slate-700">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={patient.on_bp_meds} onChange={(e) => update('on_bp_meds', e.target.checked)} className="h-4 w-4 rounded border-slate-300 accent-teal-700" />
                    Taking BP medicine
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={patient.diabetes} onChange={(e) => update('diabetes', e.target.checked)} className="h-4 w-4 rounded border-slate-300 accent-teal-700" />
                    Known Type 2 diabetes
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={patient.smoker} onChange={(e) => update('smoker', e.target.checked)} className="h-4 w-4 rounded border-slate-300 accent-teal-700" />
                    Active smoker
                  </label>
                </div>
              </div>
            </section>

            <section className="rounded-lg border border-slate-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700">Laboratory Panel</h2>
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!useLipids}
                    onChange={(e) => {
                      if (e.target.checked) onUpdateFacts({ ...patient, total_chol: null, hdl_chol: null });
                      else onUpdateFacts({ ...patient, total_chol: 220, hdl_chol: 45 });
                    }}
                    className="h-3.5 w-3.5 rounded border-slate-300 accent-teal-700"
                  />
                  No cholesterol lab (use BMI backup model)
                </label>
              </div>
              <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
                <label className="block text-xs font-medium text-slate-600">
                  <span className="flex items-center justify-between">
                    <span>Total Chol (mg/dL)</span>
                    <FlagPill flag={cholFlag} />
                  </span>
                  <input
                    type="number"
                    disabled={!useLipids}
                    value={patient.total_chol ?? ''}
                    placeholder="Not measured"
                    onChange={(e) => update('total_chol', e.target.value === '' ? null : Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm font-clinical-mono text-slate-900 disabled:bg-slate-50 disabled:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-600">
                  <span className="flex items-center justify-between">
                    <span>HDL Chol (mg/dL)</span>
                    <FlagPill flag={hdlFlag} />
                  </span>
                  <input
                    type="number"
                    disabled={!useLipids}
                    value={patient.hdl_chol ?? ''}
                    placeholder="Not measured"
                    onChange={(e) => update('hdl_chol', e.target.value === '' ? null : Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm font-clinical-mono text-slate-900 disabled:bg-slate-50 disabled:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-600">
                  <span className="flex items-center justify-between">
                    <span>Fasting Sugar (mg/dL)</span>
                    <FlagPill flag={fbgFlag} />
                  </span>
                  <input
                    type="number"
                    value={patient.fasting_glucose ?? ''}
                    placeholder="Optional"
                    onChange={(e) => update('fasting_glucose', e.target.value === '' ? null : Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm font-clinical-mono text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
                  />
                </label>
              </div>
            </section>

            <section className="rounded-lg border border-slate-200 bg-white">
              <div className="border-b border-slate-100 px-4 py-2.5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  Symptoms &amp; ECG / Exercise Check
                </h2>
              </div>
              <div className="space-y-4 p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-medium text-slate-600">
                    Chest Pain Type
                    <select
                      value={patient.chest_pain_type}
                      onChange={(e) => update('chest_pain_type', Number(e.target.value))}
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
                    >
                      <option value={0}>None reported</option>
                      <option value={1}>Typical heart-type chest pain</option>
                      <option value={2}>Atypical chest pain</option>
                      <option value={3}>Non-heart chest pain</option>
                      <option value={4}>Silent / no pain (asymptomatic)</option>
                    </select>
                  </label>
                  <label className="block text-xs font-medium text-slate-600">
                    Max Heart Rate (bpm, optional)
                    <input
                      type="number"
                      min={60}
                      max={220}
                      value={patient.thalach ?? ''}
                      placeholder={`Expected max ~${220 - patient.age}`}
                      onChange={(e) => update('thalach', e.target.value === '' ? null : Number(e.target.value))}
                      className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm font-clinical-mono text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-medium text-slate-600">
                    ECG ST Drop / Oldpeak (mm)
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      max={6.5}
                      value={patient.oldpeak}
                      onChange={(e) => update('oldpeak', Number(e.target.value))}
                      className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm font-clinical-mono text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-600">
                    ECG Slope
                    <select
                      value={patient.slope}
                      onChange={(e) => update('slope', Number(e.target.value))}
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
                    >
                      <option value={1}>Upsloping (normal)</option>
                      <option value={2}>Flat (warning)</option>
                      <option value={3}>Downsloping (high concern)</option>
                    </select>
                  </label>
                </div>

                <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-slate-100 pt-3 text-xs text-slate-700">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={patient.exang} onChange={(e) => update('exang', e.target.checked)} className="h-4 w-4 rounded border-slate-300 accent-teal-700" />
                    Chest pain during exercise
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={patient.atrial_risk_flag} onChange={(e) => update('atrial_risk_flag', e.target.checked)} className="h-4 w-4 rounded border-slate-300 accent-teal-700" />
                    Irregular heartbeat / palpitation flag
                  </label>
                </div>
              </div>
            </section>
          </div>

          {/* Right Sticky CDSS Panel */}
          <div className="lg:col-span-5">
            <div className="space-y-4 lg:sticky lg:top-[72px]">
              <section className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      10-Year Heart Risk ({useLipids ? 'Lipids Model' : 'BMI Backup Model'})
                    </div>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="font-clinical-mono text-3xl font-semibold text-slate-900">
                        {fc.framingham_primary_pct.toFixed(1)}%
                      </span>
                      <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${TIER_BADGE[fc.overall_risk_tier]}`}>
                        {fc.overall_risk_tier}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Confidence (CF)</div>
                    <div className="font-clinical-mono mt-1 text-lg font-semibold text-slate-800">{fc.composite_cvd_cf.toFixed(2)}</div>
                  </div>
                </div>
                <div className="mt-3">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full transition-all duration-300 ${
                        fc.framingham_primary_pct >= 20 ? 'bg-red-600' : fc.framingham_primary_pct >= 10 ? 'bg-amber-500' : 'bg-emerald-600'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(2, fc.framingham_primary_pct))}%` }}
                    />
                  </div>
                  <div className="mt-1 flex justify-between font-clinical-mono text-[10px] text-slate-400">
                    <span>0% Low</span>
                    <span>10% Moderate</span>
                    <span>20%+ High</span>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
                  <span>Lipids: <strong className="font-clinical-mono text-slate-800">{fc.framingham_lipids.risk_pct.toFixed(1)}%</strong></span>
                  <span>BMI Backup: <strong className="font-clinical-mono text-slate-800">{fc.framingham_bmi.risk_pct.toFixed(1)}%</strong></span>
                </div>
              </section>

              {urgentProven && (
                <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <div>
                    <div className="font-semibold">Urgent cardiology review recommended</div>
                    <div className="text-[11px] text-red-800">Triggered by emergency BP, Framingham ≥ 30%, or chest pain / ECG findings.</div>
                  </div>
                </div>
              )}

              {role === 'nurse' && (
                <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] text-slate-600">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  Triage preview only. Click <strong>Send to Doctor</strong> above so the GP can approve medicines &amp; referrals.
                </div>
              )}

              <section className="rounded-lg border border-slate-200 bg-white">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                    {role === 'nurse' ? 'Preliminary CDSS Alerts' : 'Recommended Actions'}
                  </h2>
                  <button
                    onClick={() => setSubTab('audit')}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:underline cursor-pointer"
                  >
                    Inspect Rule Trace <ArrowRight className="h-3 w-3" />
                  </button>
                </div>

                <div className="divide-y divide-slate-100">
                  {groupOrder.map((gKey) => {
                    const list = groupedActions.filter((a) => a.group === gKey);
                    if (list.length === 0) return null;
                    return (
                      <div key={gKey} className="px-4 py-3">
                        <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          {ACTION_GROUP_LABELS[gKey].label}
                        </div>
                        <div className="space-y-2">
                          {list.map((act) => {
                            const checked = visit.checkedActions.includes(act.id);
                            return (
                              <label
                                key={act.id}
                                className={`flex items-start gap-2.5 rounded-md border p-2.5 text-xs transition-colors ${
                                  role === 'nurse' ? 'cursor-default' : 'cursor-pointer'
                                } ${
                                  checked
                                    ? 'border-emerald-200 bg-emerald-50/50'
                                    : act.priority === 'urgent'
                                    ? 'border-red-200 bg-red-50/40'
                                    : 'border-slate-200 bg-white hover:bg-slate-50'
                                }`}
                              >
                                {role === 'doctor' && (
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => onToggleAction(act.id)}
                                    className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 accent-teal-700 shrink-0"
                                  />
                                )}
                                <div className="min-w-0 flex-1">
                                  <div className={`font-semibold ${checked ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                                    {act.title}
                                  </div>
                                  <div className="mt-0.5 text-[11px] leading-relaxed text-slate-600">{act.detail}</div>
                                  <div className="font-clinical-mono mt-1 text-[10px] text-slate-400">Rules: {act.sourceRules.join(', ')}</div>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700">Suggested ICD-10 Codes</h2>
                  <span className="font-clinical-mono text-[10px] text-slate-400">{fc.icd10_codes.length} mapped</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {fc.icd10_codes.map((c) => (
                    <span key={c.code} title={c.description} className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px]">
                      <span className="font-clinical-mono font-semibold text-teal-800">{c.code}</span>
                      <span className="max-w-[160px] truncate text-slate-600">{c.description}</span>
                    </span>
                  ))}
                </div>
              </section>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: REASONING & RULE AUDIT (ALL ROLES) */}
      {subTab === 'audit' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section className="rounded-lg border border-slate-200 bg-white lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Forward Chaining Trace ({fc.fired_rules_count} fired)</h2>
                <p className="text-[11px] text-slate-500">Data-driven rule evaluation from patient facts</p>
              </div>
              <button
                onClick={() => setShowAllRules((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {showAllRules ? (
                  <><ChevronUp className="h-3.5 w-3.5" /> Show Fired Only</>
                ) : (
                  <><ChevronDown className="h-3.5 w-3.5" /> View All 28 Rules</>
                )}
              </button>
            </div>

            {!showAllRules ? (
              <div className="divide-y divide-slate-100">
                {fc.fired_rules.map((r) => (
                  <div key={r.rule_id} className="px-4 py-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold text-slate-900">
                        <span className="font-clinical-mono mr-1.5 rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800 border border-teal-200">
                          {r.rule_id}
                        </span>
                        {r.name}
                      </div>
                      <span className="font-clinical-mono shrink-0 text-[10px] font-medium text-slate-600">
                        CF {r.rule_cf.toFixed(2)} → {r.running_hypothesis_cf.toFixed(3)}
                      </span>
                    </div>
                    <div className="font-clinical-mono mt-1.5 text-[11px] text-slate-500">{r.if_text}</div>
                    <div className="mt-0.5 text-[11px] font-medium text-teal-800">{r.then_text}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
                {CLINICAL_RULES.map((rule) => {
                  const didFire = fc.fired_rules.some((fr) => fr.rule_id === rule.rule_id);
                  return (
                    <div key={rule.rule_id} className={`px-4 py-2.5 text-xs ${didFire ? 'bg-teal-50/40' : 'bg-white'}`}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-semibold text-slate-800">
                          <span className="font-clinical-mono mr-1.5 text-teal-800">{rule.rule_id}</span>
                          {rule.name}
                        </div>
                        <span className={`font-clinical-mono rounded px-1.5 py-0.5 text-[10px] font-semibold ${didFire ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-500'}`}>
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

          <section className="rounded-lg border border-slate-200 bg-white lg:col-span-5 self-start">
            <div className="border-b border-slate-200 px-4 py-3 space-y-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Backward Chaining Verifier</h2>
                <p className="text-[11px] text-slate-500">Test a clinical goal and trace supporting vs. failed rules</p>
              </div>
              <select
                value={goal}
                onChange={(e) => setGoal(e.target.value as HypothesisId)}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              >
                {(Object.keys(GOAL_LABELS) as HypothesisId[]).map((g) => (
                  <option key={g} value={g}>{GOAL_LABELS[g]}</option>
                ))}
              </select>
            </div>

            <div className="p-4 space-y-3">
              <div className={`flex items-center justify-between rounded-md border px-3 py-2 text-xs font-semibold ${bc.proven ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-slate-200 bg-slate-50 text-slate-700'}`}>
                <span className="inline-flex items-center gap-1.5">
                  {bc.proven ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <XCircle className="h-4 w-4 text-slate-400" />}
                  {bc.proven ? `PROVEN (${bc.supporting_rules_count}/${bc.candidate_rules_checked} rules)` : 'NOT PROVEN'}
                </span>
                <span className="font-clinical-mono">CF {bc.goal_cf.toFixed(4)}</span>
              </div>

              <div className="space-y-2">
                {bc.trace.map((item) => (
                  <div key={item.rule_id} className={`rounded-md border px-3 py-2 text-xs ${item.satisfied ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200 bg-slate-50/50'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        <span className="font-clinical-mono mr-1 text-slate-600">{item.rule_id}</span>
                        {item.rule_name}
                      </span>
                      <span className={`font-clinical-mono rounded px-1.5 py-0.5 text-[10px] font-semibold ${item.satisfied ? 'bg-emerald-700 text-white' : 'bg-slate-200 text-slate-600'}`}>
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

      {/* Referral Summary & SATUSEHAT FHIR Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-lg border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setModalTab('referral')}
                  className={`border-b-2 pb-1 text-xs font-semibold cursor-pointer ${modalTab === 'referral' ? 'border-teal-700 text-teal-800' : 'border-transparent text-slate-500'}`}
                >
                  Referral Summary
                </button>
                <button
                  onClick={() => setModalTab('fhir')}
                  className={`border-b-2 pb-1 text-xs font-semibold cursor-pointer ${modalTab === 'fhir' ? 'border-teal-700 text-teal-800' : 'border-transparent text-slate-500'}`}
                >
                  SATUSEHAT FHIR R4 JSON
                </button>
              </div>
              <button onClick={() => setModalOpen(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 text-xs">
              {modalTab === 'referral' ? (
                <div className="space-y-4">
                  <div className="border-b border-slate-200 pb-3">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Puskesmas Depok III • Klaster 3 Screening Summary
                    </div>
                    <div className="mt-1 text-base font-bold text-slate-900">{visit.displayName}</div>
                    <div className="font-clinical-mono text-[11px] text-slate-600">
                      RM: {patient.patient_id} &bull; BPJS: {visit.bpjsNo} &bull; {patient.age}y {patient.sex}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                      <div className="text-[10px] text-slate-500">Blood Pressure</div>
                      <div className="font-clinical-mono font-semibold text-slate-900">{patient.sbp}/{patient.dbp}</div>
                    </div>
                    <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                      <div className="text-[10px] text-slate-500">Lipids (TC/HDL)</div>
                      <div className="font-clinical-mono font-semibold text-slate-900">{patient.total_chol ?? '—'}/{patient.hdl_chol ?? '—'}</div>
                    </div>
                    <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                      <div className="text-[10px] text-slate-500">10-Yr Risk</div>
                      <div className="font-clinical-mono font-semibold text-slate-900">{fc.framingham_primary_pct.toFixed(1)}% ({fc.overall_risk_tier})</div>
                    </div>
                    <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                      <div className="text-[10px] text-slate-500">Confidence (CF)</div>
                      <div className="font-clinical-mono font-semibold text-slate-900">{fc.composite_cvd_cf.toFixed(2)}</div>
                    </div>
                  </div>
                  <div>
                    <div className="mb-1.5 font-semibold text-slate-800">Key Recommended Actions</div>
                    <ul className="space-y-1 text-slate-700 list-disc pl-4">
                      {groupedActions.map((a) => (
                        <li key={a.id}><strong>{a.title}</strong> — {a.detail}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="mb-1.5 font-semibold text-slate-800">ICD-10 Diagnoses</div>
                    <div className="flex flex-wrap gap-1.5">
                      {fc.icd10_codes.map((c) => (
                        <span key={c.code} className="font-clinical-mono rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-800">
                          {c.code}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <pre className="font-clinical-mono overflow-x-auto rounded-md border border-slate-200 bg-slate-950 p-4 text-[11px] leading-relaxed text-emerald-300">
                  {fhirJson}
                </pre>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3 bg-slate-50">
              {modalTab === 'referral' ? (
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" /> Print Summary
                </button>
              ) : (
                <>
                  <button
                    onClick={handleCopyFhir}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied' : 'Copy JSON'}
                  </button>
                  <button
                    onClick={handleDownloadFhir}
                    className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" /> Download .json
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

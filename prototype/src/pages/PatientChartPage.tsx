import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileJson,
  Printer,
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
import { CARE_TEAM_STEPS, CareTeamStepId, ClinicVisit } from '../data/clinicStore';
import {
  VitalFlag,
  buildGroupedActions,
  getBmiFlag,
  getBpFlag,
  getCholFlag,
  getGlucoseFlag,
  getHdlFlag,
} from '../utils/clinicalActions';

interface PatientChartPageProps {
  visit: ClinicVisit;
  onUpdateFacts: (facts: PatientFacts) => void;
  onToggleAction: (actionId: string) => void;
  onToggleNurseIntake: () => void;
  onToggleDoctorPlan: () => void;
  onTogglePharmacy: () => void;
  onToggleSpecialist: () => void;
  onToggleSatusehat: () => void;
  onBackToQueue: () => void;
}

const FlagPill: React.FC<{ flag: VitalFlag | null }> = ({ flag }) => {
  if (!flag || flag.tone === 'normal') return null;
  const cls =
    flag.tone === 'critical'
      ? 'bg-red-50 text-red-700 border-red-200'
      : 'bg-amber-50 text-amber-800 border-amber-200';
  return <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${cls}`}>{flag.label}</span>;
};

const TIER_BADGE: Record<RiskTier, string> = {
  Low: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Moderate: 'bg-amber-50 text-amber-800 border-amber-200',
  High: 'bg-red-50 text-red-800 border-red-200',
};

const TIER_LABEL: Record<RiskTier, string> = {
  Low: 'Low Risk',
  Moderate: 'Moderate Risk',
  High: 'High Risk',
};

export const PatientChartPage: React.FC<PatientChartPageProps> = ({
  visit,
  onUpdateFacts,
  onToggleAction,
  onToggleNurseIntake,
  onToggleDoctorPlan,
  onTogglePharmacy,
  onToggleSpecialist,
  onToggleSatusehat,
  onBackToQueue,
}) => {
  const [subTab, setSubTab] = useState<'checkup' | 'rules'>('checkup');
  const [ecgOpen, setEcgOpen] = useState(false);
  const [showAllSteps, setShowAllSteps] = useState(false);
  const [goal, setGoal] = useState<HypothesisId>('H_URGENT_REFERRAL');
  const [showAllRules, setShowAllRules] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<'referral' | 'fhir'>('referral');
  const [copied, setCopied] = useState(false);

  const patient = visit.facts;
  const fc = useMemo(() => runForwardChaining(patient), [patient]);
  const bc = useMemo(() => runBackwardChaining(patient, goal), [patient, goal]);
  const groupedActions = useMemo(() => buildGroupedActions(fc), [fc]);
  const hasMeds = useMemo(() => groupedActions.some((a) => a.group === 'medications'), [groupedActions]);
  const fhirBundle = useMemo(() => generateFhirBundle(patient, fc), [patient, fc]);
  const fhirJson = useMemo(() => JSON.stringify(fhirBundle, null, 2), [fhirBundle]);

  const useLipids = patient.total_chol !== null && patient.hdl_chol !== null;
  const urgentProven = fc.fired_rules.some((r) => r.rule_id === 'R01' || r.rule_id === 'R26');

  const update = <K extends keyof PatientFacts>(key: K, value: PatientFacts[K]) => {
    onUpdateFacts({ ...patient, [key]: value });
  };

  const optionalActiveCount = useMemo(() => {
    let count = 0;
    if (patient.chest_pain_type > 0) count += 1;
    if (patient.oldpeak > 0) count += 1;
    if (patient.slope !== 1) count += 1;
    if (patient.thalach !== null) count += 1;
    if (patient.exang) count += 1;
    if (patient.atrial_risk_flag) count += 1;
    return count;
  }, [patient]);

  const headline = useMemo(() => {
    if (urgentProven) return 'Needs Doctor Review & Heart Specialist Referral';
    if (fc.overall_risk_tier === 'High') return 'High 10-year risk — active treatment recommended';
    if (fc.overall_risk_tier === 'Moderate') return 'Moderate risk — lifestyle & preventive review';
    return 'Low risk — routine annual checkup';
  }, [urgentProven, fc.overall_risk_tier]);

  const visibleSteps = showAllSteps ? groupedActions : groupedActions.slice(0, 3);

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

  const getStepState = (id: CareTeamStepId): { done: boolean; statusText: string; onToggle: () => void } => {
    if (id === 'nurse') {
      const done = visit.visitStatus !== 'Waiting';
      return {
        done,
        statusText: done ? visit.triagedAt ?? 'Done' : 'Mark done',
        onToggle: onToggleNurseIntake,
      };
    }
    if (id === 'doctor') {
      const done = visit.visitStatus === 'Completed';
      return {
        done,
        statusText: done ? visit.signedAt ?? 'Signed' : 'Sign plan',
        onToggle: onToggleDoctorPlan,
      };
    }
    if (id === 'pharmacy') {
      const done = visit.pharmacyStatus === 'Dispensed';
      const notNeeded = !hasMeds && visit.pharmacyStatus === 'None';
      return {
        done,
        statusText: done ? visit.dispensedAt ?? 'Dispensed' : notNeeded ? 'No Rx needed' : 'Mark given',
        onToggle: onTogglePharmacy,
      };
    }
    if (id === 'specialist') {
      const done = visit.referralStatus === 'Accepted';
      const notRequired = !urgentProven && visit.referralStatus === 'None';
      return {
        done,
        statusText: done ? visit.referralAcceptedAt ?? 'Accepted' : notRequired ? 'Not required' : 'Accept ref.',
        onToggle: onToggleSpecialist,
      };
    }
    return {
      done: visit.fhirSynced,
      statusText: visit.fhirSynced ? visit.fhirSyncedAt ?? 'Synced' : 'Mark synced',
      onToggle: onToggleSatusehat,
    };
  };

  const togglePillClass = (active: boolean) =>
    `inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
      active
        ? 'border-teal-700 bg-teal-50 text-teal-900'
        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
    }`;

  return (
    <div className="space-y-6">
      {/* Clean Patient Header Card */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <button
              type="button"
              onClick={onBackToQueue}
              className="mb-1.5 inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-teal-700 cursor-pointer no-print"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Patients
            </button>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">{visit.displayName}</h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500">
              <span className="font-clinical-mono text-slate-700">{patient.patient_id}</span>
              <span>&bull;</span>
              <span>
                {patient.age} yrs, {patient.sex === 'M' ? 'Male' : 'Female'}
              </span>
              <span>&bull;</span>
              <span>
                BPJS <span className="font-clinical-mono">{visit.bpjsNo}</span>
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setModalTab('referral');
              setModalOpen(true);
            }}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer no-print"
          >
            <FileJson className="h-3.5 w-3.5 text-teal-700" />
            Export / Referral
          </button>
        </div>

        <div className="flex items-center gap-6 border-t border-slate-200 px-6 no-print">
          <button
            type="button"
            onClick={() => setSubTab('checkup')}
            className={`border-b-2 py-3 text-xs font-semibold transition-colors cursor-pointer ${
              subTab === 'checkup'
                ? 'border-teal-700 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Checkup
          </button>
          <button
            type="button"
            onClick={() => setSubTab('rules')}
            className={`border-b-2 py-3 text-xs font-semibold transition-colors cursor-pointer ${
              subTab === 'rules'
                ? 'border-teal-700 text-teal-800'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Rules &amp; Reasoning
            <span className="font-clinical-mono ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
              {fc.fired_rules_count}/28
            </span>
          </button>
        </div>
      </div>

      {/* TAB 1: GUIDED CHECKUP */}
      {subTab === 'checkup' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Simple Form + Collapsed Optional Accordion */}
          <div className="space-y-4 lg:col-span-7">
            <section className="rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-100 px-6 py-4">
                <h2 className="text-sm font-semibold text-slate-900">Basic Checkup</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Update the main numbers below to recalculate heart risk instantly.
                </p>
              </div>

              <div className="space-y-6 p-6">
                {/* Row 1: Age & Sex */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Age (years)
                    <input
                      type="number"
                      min={20}
                      max={85}
                      value={patient.age}
                      onChange={(e) => update('age', Number(e.target.value))}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-clinical-mono text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                    />
                  </label>

                  <div className="block text-xs font-medium text-slate-700">
                    Sex
                    <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-lg border border-slate-300 bg-slate-50 p-1">
                      {(['M', 'F'] as const).map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => update('sex', val)}
                          className={`rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                            patient.sex === val
                              ? 'bg-white text-teal-800 shadow-sm ring-1 ring-slate-200'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          {val === 'M' ? 'Male' : 'Female'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Row 2: Blood Pressure */}
                <div className="space-y-3 border-t border-slate-100 pt-5">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block text-xs font-medium text-slate-700">
                      <span className="flex min-h-[22px] items-center justify-between">
                        <span>Systolic BP (mmHg)</span>
                        <FlagPill flag={bpFlag} />
                      </span>
                      <input
                        type="number"
                        min={80}
                        max={240}
                        value={patient.sbp}
                        onChange={(e) => update('sbp', Number(e.target.value))}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-clinical-mono text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                      />
                    </label>
                    <label className="block text-xs font-medium text-slate-700">
                      <span className="flex min-h-[22px] items-center">Diastolic BP (mmHg)</span>
                      <input
                        type="number"
                        min={50}
                        max={150}
                        value={patient.dbp}
                        onChange={(e) => update('dbp', Number(e.target.value))}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-clinical-mono text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                      />
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={() => update('on_bp_meds', !patient.on_bp_meds)}
                    className={togglePillClass(patient.on_bp_meds)}
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded border ${
                        patient.on_bp_meds
                          ? 'border-teal-700 bg-teal-700 text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {patient.on_bp_meds && <Check className="h-3 w-3" />}
                    </span>
                    Taking BP medicine
                  </button>
                </div>

                {/* Row 3: Cholesterol / BMI Switch */}
                <div className="space-y-3 border-t border-slate-100 pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-slate-800">
                      {useLipids ? 'Cholesterol (Lab Test)' : 'Body Mass Index (BMI Backup)'}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (useLipids) onUpdateFacts({ ...patient, total_chol: null, hdl_chol: null });
                        else onUpdateFacts({ ...patient, total_chol: 220, hdl_chol: 45 });
                      }}
                      className="text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline cursor-pointer"
                    >
                      {useLipids ? 'No lab test? Use BMI instead' : 'Have lab test? Enter cholesterol'}
                    </button>
                  </div>

                  {useLipids ? (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <label className="block text-xs font-medium text-slate-700">
                        <span className="flex min-h-[22px] items-center justify-between">
                          <span>Total Cholesterol (mg/dL)</span>
                          <FlagPill flag={cholFlag} />
                        </span>
                        <input
                          type="number"
                          value={patient.total_chol ?? ''}
                          onChange={(e) =>
                            update('total_chol', e.target.value === '' ? null : Number(e.target.value))
                          }
                          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-clinical-mono text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                        />
                      </label>
                      <label className="block text-xs font-medium text-slate-700">
                        <span className="flex min-h-[22px] items-center justify-between">
                          <span>HDL Cholesterol (mg/dL)</span>
                          <FlagPill flag={hdlFlag} />
                        </span>
                        <input
                          type="number"
                          value={patient.hdl_chol ?? ''}
                          onChange={(e) =>
                            update('hdl_chol', e.target.value === '' ? null : Number(e.target.value))
                          }
                          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-clinical-mono text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                        />
                      </label>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-slate-700 sm:max-w-[240px]">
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
                          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-clinical-mono text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                        />
                      </label>
                      <p className="text-xs text-slate-500">
                        Using Framingham BMI backup model (no lab needed).
                      </p>
                    </div>
                  )}
                </div>

                {/* Row 4: Health Conditions */}
                <div className="space-y-2.5 border-t border-slate-100 pt-5">
                  <div className="text-xs font-semibold text-slate-800">Health Conditions</div>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => update('diabetes', !patient.diabetes)}
                      className={togglePillClass(patient.diabetes)}
                    >
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded border ${
                          patient.diabetes
                            ? 'border-teal-700 bg-teal-700 text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {patient.diabetes && <Check className="h-3 w-3" />}
                      </span>
                      Diabetes
                    </button>
                    <button
                      type="button"
                      onClick={() => update('smoker', !patient.smoker)}
                      className={togglePillClass(patient.smoker)}
                    >
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded border ${
                          patient.smoker
                            ? 'border-teal-700 bg-teal-700 text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {patient.smoker && <Check className="h-3 w-3" />}
                      </span>
                      Active Smoker
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Collapsed Accordion: Optional Chest Pain & ECG */}
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <button
                type="button"
                onClick={() => setEcgOpen((prev) => !prev)}
                className="flex w-full items-center justify-between gap-3 px-6 py-4 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      Optional: Chest Pain &amp; ECG
                    </span>
                    {optionalActiveCount > 0 && (
                      <span className="rounded-full bg-teal-50 border border-teal-200 px-2 py-0.5 text-[10px] font-semibold text-teal-800">
                        {optionalActiveCount} active
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Only needed if patient has chest pain, extra lab values, or ECG results
                  </p>
                </div>
                {ecgOpen ? (
                  <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
                ) : (
                  <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                )}
              </button>

              {ecgOpen && (
                <div className="space-y-4 border-t border-slate-100 p-6">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block text-xs font-medium text-slate-700">
                      Chest Pain Type
                      <select
                        value={patient.chest_pain_type}
                        onChange={(e) => update('chest_pain_type', Number(e.target.value))}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                      >
                        <option value={0}>None reported</option>
                        <option value={1}>Typical heart-type chest pain</option>
                        <option value={2}>Atypical chest pain</option>
                        <option value={3}>Non-heart chest pain</option>
                        <option value={4}>Silent / no pain (asymptomatic)</option>
                      </select>
                    </label>
                    <label className="block text-xs font-medium text-slate-700">
                      Max Heart Rate (bpm)
                      <input
                        type="number"
                        min={60}
                        max={220}
                        value={patient.thalach ?? ''}
                        placeholder={`Expected max ~${220 - patient.age}`}
                        onChange={(e) =>
                          update('thalach', e.target.value === '' ? null : Number(e.target.value))
                        }
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-clinical-mono text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block text-xs font-medium text-slate-700">
                      ECG ST Drop / Oldpeak (mm)
                      <input
                        type="number"
                        step="0.1"
                        min={0}
                        max={6.5}
                        value={patient.oldpeak}
                        onChange={(e) => update('oldpeak', Number(e.target.value))}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-clinical-mono text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                      />
                    </label>
                    <label className="block text-xs font-medium text-slate-700">
                      ECG Slope
                      <select
                        value={patient.slope}
                        onChange={(e) => update('slope', Number(e.target.value))}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                      >
                        <option value={1}>Upsloping (normal)</option>
                        <option value={2}>Flat (warning)</option>
                        <option value={3}>Downsloping (high concern)</option>
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block text-xs font-medium text-slate-700">
                      <span className="flex min-h-[22px] items-center justify-between">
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
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-clinical-mono text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                      />
                    </label>
                    <label className="block text-xs font-medium text-slate-700">
                      <span className="flex min-h-[22px] items-center justify-between">
                        <span>Fasting Sugar (mg/dL)</span>
                        <FlagPill flag={fbgFlag} />
                      </span>
                      <input
                        type="number"
                        value={patient.fasting_glucose ?? ''}
                        placeholder="Optional"
                        onChange={(e) =>
                          update('fasting_glucose', e.target.value === '' ? null : Number(e.target.value))
                        }
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-clinical-mono text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-2.5 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() => update('exang', !patient.exang)}
                      className={togglePillClass(patient.exang)}
                    >
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded border ${
                          patient.exang
                            ? 'border-teal-700 bg-teal-700 text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {patient.exang && <Check className="h-3 w-3" />}
                      </span>
                      Chest pain during exercise
                    </button>
                    <button
                      type="button"
                      onClick={() => update('atrial_risk_flag', !patient.atrial_risk_flag)}
                      className={togglePillClass(patient.atrial_risk_flag)}
                    >
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded border ${
                          patient.atrial_risk_flag
                            ? 'border-teal-700 bg-teal-700 text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {patient.atrial_risk_flag && <Check className="h-3 w-3" />}
                      </span>
                      Irregular heartbeat
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Right Column (Sticky): Verdict Card + Care Team Hand-Off */}
          <div className="lg:col-span-5">
            <div className="space-y-4 lg:sticky lg:top-[76px]">
              {/* Card A: Clinical Verdict */}
              <section className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-500">10-Year Heart Risk</span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-medium text-slate-600">
                    {useLipids ? 'Lipids Model' : 'BMI Model'}
                  </span>
                </div>

                <div className="mt-2 flex items-center gap-3">
                  <span className="font-clinical-mono text-4xl font-bold tracking-tight text-slate-900">
                    {fc.framingham_primary_pct.toFixed(1)}%
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TIER_BADGE[fc.overall_risk_tier]}`}
                  >
                    {TIER_LABEL[fc.overall_risk_tier]}
                  </span>
                </div>

                <p className="mt-2 text-sm font-medium text-slate-700">{headline}</p>

                <div className="mt-4">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full transition-all duration-300 ${
                        fc.framingham_primary_pct >= 20
                          ? 'bg-red-600'
                          : fc.framingham_primary_pct >= 10
                          ? 'bg-amber-500'
                          : 'bg-emerald-600'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(2, fc.framingham_primary_pct))}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex justify-between font-clinical-mono text-[10px] text-slate-400">
                    <span>0% Low</span>
                    <span>10% Mod</span>
                    <span>20%+ High</span>
                  </div>
                </div>

                <div className="mt-5 border-t border-slate-100 pt-4">
                  <div className="mb-2.5 text-xs font-semibold text-slate-800">Next Steps</div>
                  <div className="space-y-2">
                    {visibleSteps.map((act) => {
                      const checked = visit.checkedActions.includes(act.id);
                      return (
                        <label
                          key={act.id}
                          className={`flex items-start gap-2.5 rounded-lg border p-3 text-xs transition-colors cursor-pointer ${
                            checked
                              ? 'border-emerald-200 bg-emerald-50/50'
                              : act.priority === 'urgent'
                              ? 'border-red-200 bg-red-50/40'
                              : 'border-slate-200 bg-slate-50/40 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => onToggleAction(act.id)}
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-slate-300 accent-teal-700"
                          />
                          <div className="min-w-0 flex-1">
                            <div
                              className={`font-semibold ${
                                checked ? 'line-through text-slate-400' : 'text-slate-900'
                              }`}
                            >
                              {act.title}
                            </div>
                            <div className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                              {act.detail}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>

                  {groupedActions.length > 3 && (
                    <button
                      type="button"
                      onClick={() => setShowAllSteps((prev) => !prev)}
                      className="mt-2.5 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      {showAllSteps ? 'Show fewer' : `Show all ${groupedActions.length} steps`}
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setSubTab('rules')}
                  className="mt-5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-50 hover:border-teal-200 transition-colors cursor-pointer"
                >
                  View Rules, ICD-10 &amp; FHIR Details
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </section>

              {/* Card B: 5-User Care Team Hand-Off */}
              <section className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Care Team Hand-Off
                  </h2>
                  <span className="text-[10px] text-slate-400">Click step to update</span>
                </div>

                <div className="space-y-1.5">
                  {CARE_TEAM_STEPS.map((step) => {
                    const st = getStepState(step.id);
                    return (
                      <button
                        key={step.id}
                        type="button"
                        onClick={st.onToggle}
                        className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                          st.done
                            ? 'border-emerald-200 bg-emerald-50/50'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold ${
                              st.done
                                ? 'border-emerald-600 bg-emerald-600 text-white'
                                : 'border-slate-300 bg-white text-slate-500'
                            }`}
                          >
                            {st.done ? <Check className="h-3 w-3" /> : step.stepNumber}
                          </span>
                          <div className="min-w-0">
                            <div
                              className={`truncate text-xs font-semibold ${
                                st.done ? 'text-emerald-900' : 'text-slate-800'
                              }`}
                            >
                              {step.label}
                            </div>
                            <div className="truncate text-[10px] text-slate-500">{step.clinician}</div>
                          </div>
                        </div>
                        <span
                          className={`font-clinical-mono shrink-0 text-[10px] font-semibold ${
                            st.done ? 'text-emerald-700' : 'text-slate-400'
                          }`}
                        >
                          {st.statusText}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: RULES, REASONING, ICD-10 & FHIR */}
      {subTab === 'rules' && (
        <div className="space-y-5">
          {/* ICD-10 & Quick FHIR Bar */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  ICD-10 Diagnoses ({fc.icd10_codes.length})
                </h2>
                <span className="font-clinical-mono text-xs text-slate-500">
                  Composite CF: {fc.composite_cvd_cf.toFixed(4)}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {fc.icd10_codes.map((c) => (
                  <span
                    key={c.code}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-clinical-mono font-semibold text-teal-800">{c.code}</span>
                    <span className="text-slate-600">{c.description}</span>
                  </span>
                ))}
              </div>
            </section>

            <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">SATUSEHAT FHIR R4</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Inspect, copy, or download the HL7 FHIR R4 bundle for this patient.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setModalTab('fhir');
                  setModalOpen(true);
                }}
                className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
              >
                <FileJson className="h-3.5 w-3.5" /> Open SATUSEHAT FHIR R4 JSON
              </button>
            </section>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <section className="rounded-xl border border-slate-200 bg-white lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Forward Chaining Trace ({fc.fired_rules_count} fired)
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Data-driven rule evaluation from patient facts
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAllRules((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {showAllRules ? (
                    <>
                      <ChevronUp className="h-3.5 w-3.5" /> Show Fired Only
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
                          <span className="font-clinical-mono mr-1.5 rounded border border-teal-200 bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800">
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
                <div className="max-h-[640px] divide-y divide-slate-100 overflow-y-auto">
                  {CLINICAL_RULES.map((rule) => {
                    const didFire = fc.fired_rules.some((fr) => fr.rule_id === rule.rule_id);
                    return (
                      <div
                        key={rule.rule_id}
                        className={`px-5 py-2.5 text-xs ${didFire ? 'bg-teal-50/40' : 'bg-white'}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-semibold text-slate-800">
                            <span className="font-clinical-mono mr-1.5 text-teal-800">{rule.rule_id}</span>
                            {rule.name}
                          </div>
                          <span
                            className={`font-clinical-mono rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              didFire ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-500'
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

            <section className="self-start rounded-xl border border-slate-200 bg-white lg:col-span-5">
              <div className="space-y-2 border-b border-slate-200 px-5 py-3.5">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Backward Chaining Verifier</h2>
                  <p className="text-[11px] text-slate-500">
                    Test a clinical goal and trace supporting vs. failed rules
                  </p>
                </div>
                <select
                  value={goal}
                  onChange={(e) => setGoal(e.target.value as HypothesisId)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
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
                  className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-semibold ${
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
                      className={`rounded-lg border px-3 py-2 text-xs ${
                        item.satisfied
                          ? 'border-emerald-200 bg-emerald-50/40'
                          : 'border-slate-200 bg-slate-50/50'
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
        </div>
      )}

      {/* Referral Summary & SATUSEHAT FHIR Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setModalTab('referral')}
                  className={`border-b-2 pb-1 text-xs font-semibold cursor-pointer ${
                    modalTab === 'referral'
                      ? 'border-teal-700 text-teal-800'
                      : 'border-transparent text-slate-500'
                  }`}
                >
                  Referral Summary
                </button>
                <button
                  type="button"
                  onClick={() => setModalTab('fhir')}
                  className={`border-b-2 pb-1 text-xs font-semibold cursor-pointer ${
                    modalTab === 'fhir'
                      ? 'border-teal-700 text-teal-800'
                      : 'border-transparent text-slate-500'
                  }`}
                >
                  SATUSEHAT FHIR R4 JSON
                </button>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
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
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                      <div className="text-[10px] text-slate-500">Blood Pressure</div>
                      <div className="font-clinical-mono font-semibold text-slate-900">
                        {patient.sbp}/{patient.dbp}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                      <div className="text-[10px] text-slate-500">Lipids (TC/HDL)</div>
                      <div className="font-clinical-mono font-semibold text-slate-900">
                        {patient.total_chol ?? '—'}/{patient.hdl_chol ?? '—'}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                      <div className="text-[10px] text-slate-500">10-Yr Risk</div>
                      <div className="font-clinical-mono font-semibold text-slate-900">
                        {fc.framingham_primary_pct.toFixed(1)}% ({fc.overall_risk_tier})
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                      <div className="text-[10px] text-slate-500">Confidence (CF)</div>
                      <div className="font-clinical-mono font-semibold text-slate-900">
                        {fc.composite_cvd_cf.toFixed(2)}
                      </div>
                    </div>
                  </div>
                  <div>
                    <div className="mb-1.5 font-semibold text-slate-800">Key Recommended Actions</div>
                    <ul className="list-disc space-y-1 pl-4 text-slate-700">
                      {groupedActions.map((a) => (
                        <li key={a.id}>
                          <strong>{a.title}</strong> — {a.detail}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="mb-1.5 font-semibold text-slate-800">ICD-10 Diagnoses</div>
                    <div className="flex flex-wrap gap-1.5">
                      {fc.icd10_codes.map((c) => (
                        <span
                          key={c.code}
                          className="font-clinical-mono rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-800"
                        >
                          {c.code}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <pre className="font-clinical-mono overflow-x-auto rounded-lg border border-slate-200 bg-slate-950 p-4 text-[11px] leading-relaxed text-emerald-300">
                  {fhirJson}
                </pre>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
              {modalTab === 'referral' ? (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" /> Print Summary
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleCopyFhir}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied' : 'Copy JSON'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadFhir}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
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

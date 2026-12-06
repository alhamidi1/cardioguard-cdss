import React, { useState } from 'react';
import { CheckCircle2, Code2, Copy, GitBranch, Layers, ShieldAlert, XCircle } from 'lucide-react';
import {
  GOAL_LABELS,
  HypothesisId,
  PatientFacts,
  generateFhirBundle,
  runBackwardChaining,
  runForwardChaining,
} from '../engine/cdss';

interface InferencePageProps {
  patient: PatientFacts;
}

export const InferencePage: React.FC<InferencePageProps> = ({ patient }) => {
  const [selectedGoal, setSelectedGoal] = useState<HypothesisId>('H_URGENT_REFERRAL');
  const [showFhir, setShowFhir] = useState(false);
  const [copied, setCopied] = useState(false);

  const fc = runForwardChaining(patient);
  const bc = runBackwardChaining(patient, selectedGoal);
  const fhirBundle = generateFhirBundle(patient, fc);
  const fhirText = JSON.stringify(fhirBundle, null, 2);

  const copyFhir = () => {
    navigator.clipboard?.writeText(fhirText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const tierColors =
    fc.overall_risk_tier === 'High'
      ? 'bg-red-50 border-red-200 text-red-900'
      : fc.overall_risk_tier === 'Moderate'
        ? 'bg-amber-50 border-amber-200 text-amber-900'
        : 'bg-emerald-50 border-emerald-200 text-emerald-900';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">CDSS Inference, Rule Explanation &amp; Plan</h1>
          <p className="text-sm text-slate-600">
            Patient: <span className="font-semibold text-slate-900">{patient.name}</span> ({patient.age}y {patient.sex}, BP{' '}
            {patient.sbp}/{patient.dbp} mmHg)
          </p>
        </div>
        <button
          onClick={() => setShowFhir(!showFhir)}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
        >
          <Code2 className="h-4 w-4 text-teal-400" />
          {showFhir ? 'Hide SATUSEHAT FHIR R4 JSON' : 'Export SATUSEHAT FHIR R4 JSON'}
        </button>
      </div>

      {/* Top Stratification Banner */}
      <div className={`rounded-xl border p-5 ${tierColors}`}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4 items-center">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider opacity-75">Overall CDSS Tier</div>
            <div className="mt-1 text-2xl font-extrabold flex items-center gap-2">
              <ShieldAlert className="h-6 w-6" />
              {fc.overall_risk_tier} CVD Risk
            </div>
            <div className="text-xs mt-1">Composite CF: <span className="font-mono font-bold">{fc.composite_cvd_cf.toFixed(4)}</span></div>
          </div>

          <div className="rounded-lg bg-white/75 p-3 border border-black/5">
            <div className="text-xs font-semibold text-slate-600">Framingham 2008 Lipids</div>
            <div className="text-xl font-bold text-slate-900">{fc.framingham_lipids.risk_pct.toFixed(2)}%</div>
            <div className="text-xs text-slate-600">Tier: {fc.framingham_lipids.tier}</div>
          </div>

          <div className="rounded-lg bg-white/75 p-3 border border-black/5">
            <div className="text-xs font-semibold text-slate-600">Framingham 2008 BMI Office</div>
            <div className="text-xl font-bold text-slate-900">{fc.framingham_bmi.risk_pct.toFixed(2)}%</div>
            <div className="text-xs text-slate-600">Tier: {fc.framingham_bmi.tier}</div>
          </div>

          <div className="rounded-lg bg-white/75 p-3 border border-black/5">
            <div className="text-xs font-semibold text-slate-600">Hypothesis Certainty Factors</div>
            <div className="mt-1 space-y-0.5 text-xs font-mono">
              <div>Urgent Ref: <strong>{fc.hypothesis_cfs.H_URGENT_REFERRAL.toFixed(3)}</strong></div>
              <div>Statin Rx: <strong>{fc.hypothesis_cfs.H_STATIN_THERAPY.toFixed(3)}</strong></div>
              <div>Anti-HTN: <strong>{fc.hypothesis_cfs.H_ANTIHYPERTENSIVE.toFixed(3)}</strong></div>
            </div>
          </div>
        </div>
      </div>

      {showFhir && (
        <div className="rounded-xl border border-slate-700 bg-slate-950 p-4 text-slate-100 shadow-lg">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-400">
              HL7 FHIR R4 / SATUSEHAT Collection Bundle
            </span>
            <button
              onClick={copyFhir}
              className="inline-flex items-center gap-1.5 rounded bg-slate-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-700 cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" /> {copied ? 'Copied!' : 'Copy JSON'}
            </button>
          </div>
          <pre className="max-h-72 overflow-auto text-xs font-mono leading-relaxed text-emerald-300">{fhirText}</pre>
        </div>
      )}

      {/* ICD-10 Auto-Coding & PERKI Treatment Plan */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-800 mb-3">
            Automated ICD-10 Coding ({fc.icd10_codes.length} Codes)
          </h2>
          <div className="space-y-2">
            {fc.icd10_codes.map((c) => (
              <div key={c.code} className="flex items-center gap-3 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
                <span className="rounded bg-teal-700 px-2 py-0.5 font-mono text-xs font-bold text-white">{c.code}</span>
                <span className="text-sm text-slate-800">{c.description}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-800 mb-3">
            PERKI / WHO PEN Clinical Action Plan
          </h2>
          <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
            {fc.recommendations.map((rec, idx) => (
              <li key={idx}>{rec}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Dual Forward & Backward Chaining Explanation Facility */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Forward Chaining */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-800 flex items-center gap-2">
              <Layers className="h-4 w-4 text-teal-600" />
              Forward Chaining Trace ({fc.fired_rules_count} Rules Fired)
            </h2>
            <span className="text-xs text-slate-500">Data-Driven Cycle</span>
          </div>
          <div className="space-y-2.5 max-h-[440px] overflow-y-auto pr-1">
            {fc.fired_rules.map((r) => (
              <div key={r.rule_id} className="rounded-lg border border-slate-200 p-3 text-xs bg-slate-50/70">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">
                    [{r.rule_id}] {r.name}
                  </span>
                  <span className="font-mono rounded bg-blue-100 px-2 py-0.5 text-[11px] font-bold text-blue-900">
                    CF={r.rule_cf.toFixed(2)} &rarr; {r.running_hypothesis_cf.toFixed(3)}
                  </span>
                </div>
                <div className="mt-1 font-mono text-[11px] text-slate-600">{r.if_text}</div>
                <div className="mt-0.5 font-semibold text-teal-800">{r.then_text}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Backward Chaining */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-3">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-800 flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-indigo-600" />
              Backward Chaining Goal Verifier
            </h2>
            <select
              value={selectedGoal}
              onChange={(e) => setSelectedGoal(e.target.value as HypothesisId)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800"
            >
              {(Object.keys(GOAL_LABELS) as HypothesisId[]).map((g) => (
                <option key={g} value={g}>
                  {GOAL_LABELS[g]}
                </option>
              ))}
            </select>
          </div>

          <div
            className={`mb-3 rounded-lg border px-3.5 py-2.5 flex items-center justify-between ${
              bc.proven ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-slate-100 border-slate-200 text-slate-700'
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-bold">
              {bc.proven ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <XCircle className="h-4 w-4 text-slate-500" />}
              {bc.proven ? 'GOAL PROVEN' : 'GOAL NOT PROVEN'} ({bc.supporting_rules_count}/{bc.candidate_rules_checked} sub-rules)
            </div>
            <div className="font-mono text-xs font-bold">Goal CF = {bc.goal_cf.toFixed(4)}</div>
          </div>

          <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
            {bc.trace.map((t) => (
              <div
                key={t.rule_id}
                className={`rounded-lg border p-2.5 text-xs ${
                  t.satisfied ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200 bg-white opacity-75'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">
                    [{t.rule_id}] {t.rule_name}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                      t.satisfied ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {t.status} (CF={t.rule_cf})
                  </span>
                </div>
                <div className="mt-1 font-mono text-[11px] text-slate-600">{t.if_text}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

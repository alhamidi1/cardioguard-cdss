import React from 'react';
import { ArrowRight, FlaskConical, HeartPulse, RotateCcw } from 'lucide-react';
import { PRESET_PATIENTS, PatientFacts, runForwardChaining } from '../engine/cdss';

interface IntakePageProps {
  patient: PatientFacts;
  onChange: (updated: PatientFacts) => void;
  onRunCdss: () => void;
}

export const IntakePage: React.FC<IntakePageProps> = ({ patient, onChange, onRunCdss }) => {
  const fc = runForwardChaining(patient);
  const lipidsAvailable = patient.total_chol !== null && patient.hdl_chol !== null;

  const setField = <K extends keyof PatientFacts>(key: K, val: PatientFacts[K]) => {
    onChange({ ...patient, [key]: val });
  };

  const toggleLipids = (enabled: boolean) => {
    if (enabled) {
      onChange({
        ...patient,
        total_chol: patient.total_chol ?? 215,
        hdl_chol: patient.hdl_chol ?? 45,
      });
    } else {
      onChange({ ...patient, total_chol: null, hdl_chol: null });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Patient Clinical Intake &amp; Vitals Form</h1>
          <p className="text-sm text-slate-600">
            Enter primary-care vitals, metabolic labs, and ischemic symptoms; Framingham &amp; 28 CDSS rules update live.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {PRESET_PATIENTS.map((preset) => (
            <button
              key={preset.patient_id}
              onClick={() => onChange({ ...preset })}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                patient.patient_id === preset.patient_id
                  ? 'border-teal-600 bg-teal-50 text-teal-800'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {preset.name.split('(')[0].trim()}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main Clinical Form */}
        <div className="lg:col-span-2 space-y-5">
          {/* Demographics & Blood Pressure */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700 flex items-center gap-2">
              <HeartPulse className="h-4 w-4 text-teal-600" /> Demographics &amp; Hemodynamics
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="block text-xs font-semibold text-slate-700">
                Patient Name
                <input
                  type="text"
                  value={patient.name}
                  onChange={(e) => setField('name', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Age (Years)
                <input
                  type="number"
                  min={20}
                  max={95}
                  value={patient.age}
                  onChange={(e) => setField('age', Number(e.target.value) || 20)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Biological Sex
                <select
                  value={patient.sex}
                  onChange={(e) => setField('sex', e.target.value as 'M' | 'F')}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="M">Male (Laki-laki)</option>
                  <option value="F">Female (Perempuan)</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="block text-xs font-semibold text-slate-700">
                Systolic BP (mmHg)
                <input
                  type="number"
                  min={80}
                  max={250}
                  value={patient.sbp}
                  onChange={(e) => setField('sbp', Number(e.target.value) || 120)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Diastolic BP (mmHg)
                <input
                  type="number"
                  min={40}
                  max={150}
                  value={patient.dbp}
                  onChange={(e) => setField('dbp', Number(e.target.value) || 80)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                BMI (kg/m&sup2;)
                <input
                  type="number"
                  step="0.1"
                  min={14}
                  max={55}
                  value={patient.bmi}
                  onChange={(e) => setField('bmi', Number(e.target.value) || 23)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-6 pt-1">
              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={patient.on_bp_meds}
                  onChange={(e) => setField('on_bp_meds', e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-600"
                />
                On Antihypertensive Treatment
              </label>
              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={patient.diabetes}
                  onChange={(e) => setField('diabetes', e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-600"
                />
                Known Type 2 Diabetes Mellitus
              </label>
              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={patient.smoker}
                  onChange={(e) => setField('smoker', e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-600"
                />
                Active Smoker
              </label>
            </div>
          </div>

          {/* Lipid & Glycemic Labs */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700 flex items-center gap-2">
                <FlaskConical className="h-4 w-4 text-blue-600" /> Lipid &amp; Glycemic Panel
              </h2>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={lipidsAvailable}
                  onChange={(e) => toggleLipids(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-600"
                />
                Lipid Panel Available (uncheck for BMI Office Model)
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="block text-xs font-semibold text-slate-700">
                Total Cholesterol (mg/dL)
                <input
                  type="number"
                  disabled={!lipidsAvailable}
                  value={patient.total_chol ?? ''}
                  placeholder="BMI fallback"
                  onChange={(e) => setField('total_chol', e.target.value ? Number(e.target.value) : null)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                HDL Cholesterol (mg/dL)
                <input
                  type="number"
                  disabled={!lipidsAvailable}
                  value={patient.hdl_chol ?? ''}
                  placeholder="BMI fallback"
                  onChange={(e) => setField('hdl_chol', e.target.value ? Number(e.target.value) : null)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Fasting Glucose (mg/dL)
                <input
                  type="number"
                  value={patient.fasting_glucose ?? ''}
                  onChange={(e) => setField('fasting_glucose', e.target.value ? Number(e.target.value) : null)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
            </div>
          </div>

          {/* Symptoms & ECG Findings */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
              Ischemic Symptoms &amp; ECG Screening
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <label className="block text-xs font-semibold text-slate-700 sm:col-span-2">
                Chest Pain Presentation
                <select
                  value={patient.chest_pain_type}
                  onChange={(e) => setField('chest_pain_type', Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value={0}>0 — No Chest Pain</option>
                  <option value={1}>1 — Typical Angina</option>
                  <option value={2}>2 — Atypical Angina</option>
                  <option value={3}>3 — Non-Anginal Chest Pain</option>
                  <option value={4}>4 — Asymptomatic / Silent Risk</option>
                </select>
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                ST Depression (mm)
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={6}
                  value={patient.oldpeak}
                  onChange={(e) => setField('oldpeak', Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                ST Slope
                <select
                  value={patient.slope}
                  onChange={(e) => setField('slope', Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value={1}>1 — Upsloping</option>
                  <option value={2}>2 — Flat</option>
                  <option value={3}>3 — Downsloping</option>
                </select>
              </label>
            </div>
            <div className="flex flex-wrap gap-6 pt-1">
              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={patient.exang}
                  onChange={(e) => setField('exang', e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-600"
                />
                Exercise-Induced Angina
              </label>
              <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={patient.atrial_risk_flag}
                  onChange={(e) => setField('atrial_risk_flag', e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-600"
                />
                Palpitations / Atrial Arrhythmia Flag
              </label>
            </div>
          </div>
        </div>

        {/* Live CDSS Preview Panel */}
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-slate-900 p-5 text-white shadow-sm space-y-4 sticky top-20">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-teal-300">Live CDSS Preview</span>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold">
                {fc.framingham_model_used}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-white/10 p-3">
                <div className="text-xs text-slate-300">Framingham 10-Yr</div>
                <div className="mt-1 text-2xl font-bold">{fc.framingham_primary_pct.toFixed(1)}%</div>
                <div className="text-xs text-teal-300">{fc.framingham_primary_tier} Risk</div>
              </div>
              <div className="rounded-lg bg-white/10 p-3">
                <div className="text-xs text-slate-300">Composite CF</div>
                <div className="mt-1 text-2xl font-bold font-mono">{fc.composite_cvd_cf.toFixed(4)}</div>
                <div className="text-xs text-amber-300">{fc.overall_risk_tier} Tier</div>
              </div>
            </div>

            <div className="text-xs text-slate-300 space-y-1">
              <div className="flex justify-between">
                <span>Rules Triggered:</span>
                <span className="font-bold text-white">{fc.fired_rules_count} / 28</span>
              </div>
              <div className="flex justify-between">
                <span>Metabolic Syndrome Score:</span>
                <span className="font-bold text-white">{fc.metabolic_components} / 5</span>
              </div>
              <div className="flex justify-between">
                <span>Auto ICD-10 Codes:</span>
                <span className="font-bold text-white">{fc.icd10_codes.map((c) => c.code).join(', ') || 'None'}</span>
              </div>
            </div>

            <div className="pt-2 flex flex-col gap-2">
              <button
                onClick={onRunCdss}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-teal-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-teal-400 cursor-pointer"
              >
                Open Full Inference &amp; FHIR Plan <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => onChange({ ...PRESET_PATIENTS[0] })}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/20 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset to Worked Case
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

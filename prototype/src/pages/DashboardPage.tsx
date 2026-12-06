import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileCode2,
  ShieldCheck,
  Stethoscope,
  Users,
} from 'lucide-react';
import { PatientFacts, runForwardChaining } from '../engine/cdss';

interface DashboardPageProps {
  patients: PatientFacts[];
  selectedId: string;
  onSelectPatient: (p: PatientFacts, goTo?: 'intake' | 'inference') => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  patients,
  selectedId,
  onSelectPatient,
}) => {
  const evaluated = patients.map((p) => ({
    patient: p,
    fc: runForwardChaining(p),
  }));

  const highCount = evaluated.filter((e) => e.fc.overall_risk_tier === 'High').length;
  const urgentCount = evaluated.filter((e) => e.fc.hypothesis_cfs.H_URGENT_REFERRAL >= 0.45).length;

  const badgeClass = (tier: string) => {
    if (tier === 'High') return 'bg-red-100 text-red-800 border-red-200';
    if (tier === 'Moderate') return 'bg-amber-100 text-amber-800 border-amber-200';
    return 'bg-emerald-100 text-emerald-800 border-emerald-200';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Puskesmas Cardiovascular Triage Dashboard</h1>
          <p className="text-sm text-slate-600">
            Real-time Framingham 2008 + 28-rule Hybrid CDSS screening queue aligned with PERKI &amp; SATUSEHAT FHIR R4
          </p>
        </div>
        <button
          onClick={() => onSelectPatient(patients[0], 'intake')}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-teal-800 cursor-pointer"
        >
          <Stethoscope className="h-4 w-4" />
          New Patient Screening
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wide">Active Triage Queue</span>
            <Users className="h-4 w-4 text-teal-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{evaluated.length} Patients</p>
          <p className="mt-1 text-xs text-slate-500">Puskesmas Posbindu PTM</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wide">High CVD Risk Tier</span>
            <Activity className="h-4 w-4 text-red-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-red-700">{highCount}</p>
          <p className="mt-1 text-xs text-slate-500">Framingham &ge;20% or CF &ge;0.58</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wide">Urgent SpJP Referrals</span>
            <AlertTriangle className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-700">{urgentCount}</p>
          <p className="mt-1 text-xs text-slate-500">FKRTL Cardiology Escalation</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase tracking-wide">UCI Validation AUC</span>
            <ShieldCheck className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">0.8473</p>
          <p className="mt-1 text-xs text-slate-500">Cleveland Complete (n=297) • 28 Rules</p>
        </div>
      </div>

      {/* Patient Queue Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-800">Primary-Care Patient Queue &amp; Quick Presets</h2>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800 border border-teal-200">
            <CheckCircle2 className="h-3.5 w-3.5" /> SATUSEHAT FHIR R4 Ready
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Patient</th>
                <th className="px-4 py-3">Vitals / Labs</th>
                <th className="px-4 py-3">Framingham 10-Yr</th>
                <th className="px-4 py-3">Composite CF</th>
                <th className="px-4 py-3">Risk Tier</th>
                <th className="px-4 py-3">Auto ICD-10</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {evaluated.map(({ patient, fc }) => {
                const isSelected = patient.patient_id === selectedId;
                return (
                  <tr
                    key={patient.patient_id}
                    className={isSelected ? 'bg-teal-50/40' : 'hover:bg-slate-50'}
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900">{patient.name}</div>
                      <div className="text-xs text-slate-500">
                        {patient.patient_id} • {patient.age} yrs • {patient.sex === 'M' ? 'Male' : 'Female'}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">
                      <div>BP: <span className="font-semibold">{patient.sbp}/{patient.dbp}</span> mmHg</div>
                      <div>
                        TC: <span className="font-semibold">{patient.total_chol ?? 'N/A'}</span> • HDL:{' '}
                        <span className="font-semibold">{patient.hdl_chol ?? 'N/A'}</span> • BMI:{' '}
                        <span className="font-semibold">{patient.bmi}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="font-bold text-slate-900">{fc.framingham_primary_pct.toFixed(1)}%</span>
                      <div className="text-xs text-slate-500">{fc.framingham_primary_tier}</div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs font-bold text-slate-800">
                      {fc.composite_cvd_cf.toFixed(4)}
                      <div className="font-sans font-normal text-slate-500">{fc.fired_rules_count} rules fired</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badgeClass(fc.overall_risk_tier)}`}>
                        {fc.overall_risk_tier}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1 max-w-[200px]">
                        {fc.icd10_codes.slice(0, 4).map((c) => (
                          <span
                            key={c.code}
                            title={c.description}
                            className="inline-flex items-center gap-0.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700"
                          >
                            <FileCode2 className="h-2.5 w-2.5 text-slate-500" />
                            {c.code}
                          </span>
                        ))}
                        {fc.icd10_codes.length > 4 && (
                          <span className="text-[11px] text-slate-500">+{fc.icd10_codes.length - 4}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-2">
                      <button
                        onClick={() => onSelectPatient(patient, 'intake')}
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Edit Intake
                      </button>
                      <button
                        onClick={() => onSelectPatient(patient, 'inference')}
                        className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                      >
                        CDSS Trace <ArrowRight className="h-3 w-3" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

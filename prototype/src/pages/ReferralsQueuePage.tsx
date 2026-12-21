import React, { useMemo } from 'react';
import { AlertTriangle, CheckCircle2, FileText, Stethoscope } from 'lucide-react';
import { runForwardChaining } from '../engine/cdss';
import { ClinicVisit, getPatientInitials } from '../data/clinicStore';

interface ReferralsQueuePageProps {
  visits: ClinicVisit[];
  onAcceptReferral: (patientId: string) => void;
  onOpenChart: (patientId: string, tab?: string) => void;
}

export const ReferralsQueuePage: React.FC<ReferralsQueuePageProps> = ({
  visits,
  onAcceptReferral,
  onOpenChart,
}) => {
  const rows = useMemo(
    () =>
      visits
        .map((visit) => {
          const fc = runForwardChaining(visit.facts);
          const isUrgent =
            fc.overall_risk_tier === 'High' ||
            fc.fired_rules.some((r) => r.rule_id === 'R01' || r.rule_id === 'R26');
          return { visit, fc, isUrgent };
        })
        .filter((r) => r.isUrgent || r.visit.referralStatus !== 'None'),
    [visits]
  );

  const pendingCount = rows.filter((r) => r.visit.referralStatus !== 'Accepted').length;
  const acceptedCount = rows.filter((r) => r.visit.referralStatus === 'Accepted').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Cardiology Referral Inbox (Sp.JP)</h1>
          <p className="mt-0.5 text-xs text-slate-500">
            High-risk and urgent primary-care referrals routed from Puskesmas Klaster 3 to RSUD Cardiology.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200">
          <div className="bg-white px-4 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Active Referrals</div>
            <div className="font-clinical-mono mt-0.5 text-xl font-semibold text-red-700">{pendingCount}</div>
          </div>
          <div className="bg-white px-4 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Accepted</div>
            <div className="font-clinical-mono mt-0.5 text-xl font-semibold text-emerald-700">{acceptedCount}</div>
          </div>
          <div className="bg-white px-4 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Total Flagged</div>
            <div className="font-clinical-mono mt-0.5 text-xl font-semibold text-slate-900">{rows.length}</div>
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
          No cardiology referrals pending right now.
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 pl-4 pr-3">Patient</th>
                  <th className="px-3 py-2.5">Risk &amp; CF</th>
                  <th className="px-3 py-2.5">Vitals &amp; ECG Findings</th>
                  <th className="px-3 py-2.5">Referral Status</th>
                  <th className="py-2.5 pl-3 pr-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map(({ visit, fc }) => {
                  const p = visit.facts;
                  const accepted = visit.referralStatus === 'Accepted';
                  const crisis = p.sbp >= 180 || p.dbp >= 120;
                  const findings: string[] = [];
                  if (crisis) findings.push('BP Crisis ≥180/120');
                  if (p.exang) findings.push('Exercise angina');
                  if (p.oldpeak > 0) findings.push(`Oldpeak ${p.oldpeak} mm`);
                  if (p.slope >= 2) findings.push(p.slope === 3 ? 'Downsloping ECG' : 'Flat ST slope');
                  if (p.chest_pain_type === 1) findings.push('Typical angina');

                  return (
                    <tr key={p.patient_id} className="hover:bg-slate-50/70">
                      <td className="py-4 pl-4 pr-3 align-top">
                        <div className="flex items-start gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-red-50 border border-red-200 text-[11px] font-bold text-red-700">
                            {getPatientInitials(visit.displayName)}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900">{visit.displayName}</div>
                            <div className="font-clinical-mono text-[11px] text-slate-500">
                              {p.patient_id} &bull; {p.age}y {p.sex === 'M' ? 'M' : 'F'}
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              BPJS: <span className="font-clinical-mono">{visit.bpjsNo}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-4 align-top whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-clinical-mono text-sm font-semibold text-red-700">
                            {fc.framingham_primary_pct.toFixed(1)}%
                          </span>
                          <span className="rounded border border-red-200 bg-red-50 px-1.5 py-0.5 text-[10px] font-semibold text-red-800">
                            {fc.overall_risk_tier}
                          </span>
                        </div>
                        <div className="font-clinical-mono mt-0.5 text-[10px] text-slate-500">
                          CF {fc.composite_cvd_cf.toFixed(4)}
                        </div>
                      </td>

                      <td className="px-3 py-4 align-top">
                        <div className="font-clinical-mono font-semibold text-slate-900">
                          BP {p.sbp}/{p.dbp} mmHg
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {findings.map((f) => (
                            <span
                              key={f}
                              className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                                f.includes('Crisis')
                                  ? 'border-red-200 bg-red-50 text-red-800'
                                  : 'border-slate-200 bg-slate-50 text-slate-700'
                              }`}
                            >
                              {f.includes('Crisis') && <AlertTriangle className="h-2.5 w-2.5" />}
                              {f}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="px-3 py-4 align-top whitespace-nowrap">
                        <span
                          className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-semibold ${
                            accepted
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : visit.referralStatus === 'Referred'
                              ? 'border-red-200 bg-red-50 text-red-800'
                              : 'border-amber-200 bg-amber-50 text-amber-800'
                          }`}
                        >
                          {accepted
                            ? 'Accepted'
                            : visit.referralStatus === 'Referred'
                            ? 'Referred'
                            : 'Pending GP Route'}
                        </span>
                        {visit.referralAcceptedAt && (
                          <div className="font-clinical-mono mt-0.5 text-[10px] text-slate-400">
                            {visit.referralAcceptedAt}
                          </div>
                        )}
                      </td>

                      <td className="py-4 pl-3 pr-4 align-top text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenChart(p.patient_id, 'referral')}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <FileText className="h-3.5 w-3.5" /> Letter
                          </button>
                          <button
                            type="button"
                            onClick={() => onAcceptReferral(p.patient_id)}
                            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                              accepted
                                ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                : 'bg-[#005d5d] text-white hover:bg-[#004b4d]'
                            }`}
                          >
                            {accepted ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Stethoscope className="h-3.5 w-3.5" />}
                            {accepted ? 'Accepted' : 'Accept Referral'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

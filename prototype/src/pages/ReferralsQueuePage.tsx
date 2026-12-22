import React, { useMemo } from 'react';
import { AlertTriangle, CheckCircle2, FileText, HeartPulse, Stethoscope } from 'lucide-react';
import { runForwardChaining } from '../engine/cdss';
import { ClinicVisit, ClinicianProfile, ClinicianRole, getPatientInitials } from '../data/clinicStore';
import { RoleLockNotice } from '../components/ClinicalVisuals';

interface ReferralsQueuePageProps {
  visits: ClinicVisit[];
  activeClinician: ClinicianProfile;
  onAcceptReferral: (patientId: string) => void;
  onOpenChart: (patientId: string, tab?: string) => void;
  onSwitchRole: (role: ClinicianRole) => void;
}

export const ReferralsQueuePage: React.FC<ReferralsQueuePageProps> = ({
  visits,
  activeClinician,
  onAcceptReferral,
  onOpenChart,
  onSwitchRole,
}) => {
  const canAccept = activeClinician.permissions.canAcceptReferral;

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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Cardiology Referral Inbox (Sp.JP)</h1>
        <p className="mt-1 text-xs text-slate-500">
          High-risk and urgent primary-care referrals routed from Puskesmas Klaster 3 to RSUD Cardiology.
        </p>
      </div>

      {!canAccept && (
        <RoleLockNotice
          requiredRole="cardiologist"
          actionLabel="Accepting Sp.JP hospital referrals"
          onSwitchRole={onSwitchRole}
        />
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="bento-card flex items-center justify-between p-5">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Active Referrals</div>
            <div className="font-clinical-mono mt-1 text-3xl font-bold text-rose-600">{pendingCount}</div>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-100 bg-rose-50">
            <HeartPulse className="h-5 w-5 text-rose-600" />
          </div>
        </div>
        <div className="bento-card flex items-center justify-between p-5">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Accepted</div>
            <div className="font-clinical-mono mt-1 text-3xl font-bold text-emerald-600">{acceptedCount}</div>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-100 bg-emerald-50">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          </div>
        </div>
        <div className="bento-card flex items-center justify-between p-5">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Total Flagged</div>
            <div className="font-clinical-mono mt-1 text-3xl font-bold text-slate-900">{rows.length}</div>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50">
            <Stethoscope className="h-5 w-5 text-slate-600" />
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="bento-card p-12 text-center text-sm text-slate-500">
          No cardiology referrals pending right now.
        </div>
      ) : (
        <div className="bento-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
              <thead>
                <tr className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pl-5 pr-3">Patient</th>
                  <th className="px-3 py-3">Risk &amp; CF</th>
                  <th className="px-3 py-3">Vitals &amp; ECG Findings</th>
                  <th className="px-3 py-3">Referral Status</th>
                  <th className="py-3 pl-3 pr-5 text-right">Action</th>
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
                    <tr key={p.patient_id} className="hover:bg-slate-50/80">
                      <td className="py-4 pl-5 pr-3 align-top">
                        <div className="flex items-start gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-red-600 text-[11px] font-bold text-white shadow-sm">
                            {getPatientInitials(visit.displayName)}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900">{visit.displayName}</div>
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
                          <span className="font-clinical-mono text-sm font-bold text-rose-700">
                            {fc.framingham_primary_pct.toFixed(1)}%
                          </span>
                          <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-800">
                            {fc.overall_risk_tier}
                          </span>
                        </div>
                        <div className="font-clinical-mono mt-0.5 text-[10px] text-slate-500">
                          CF {fc.composite_cvd_cf.toFixed(4)}
                        </div>
                      </td>

                      <td className="px-3 py-4 align-top">
                        <div className="font-clinical-mono font-bold text-slate-900">
                          BP {p.sbp}/{p.dbp} mmHg
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {findings.map((f) => (
                            <span
                              key={f}
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                f.includes('Crisis')
                                  ? 'border-rose-200 bg-rose-50 text-rose-800'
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
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                            accepted
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : visit.referralStatus === 'Referred'
                              ? 'border-rose-200 bg-rose-50 text-rose-800'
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

                      <td className="py-4 pl-3 pr-5 align-top text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenChart(p.patient_id, 'referral')}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <FileText className="h-3.5 w-3.5" /> Letter
                          </button>
                          {canAccept ? (
                            <button
                              type="button"
                              onClick={() => onAcceptReferral(p.patient_id)}
                              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold shadow-sm cursor-pointer ${
                                accepted
                                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                  : 'bg-gradient-to-r from-rose-500 to-red-600 text-white hover:from-rose-600 hover:to-red-700'
                              }`}
                            >
                              {accepted ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Stethoscope className="h-3.5 w-3.5" />}
                              {accepted ? 'Accepted' : 'Accept Referral'}
                            </button>
                          ) : (
                            <RoleLockNotice requiredRole="cardiologist" onSwitchRole={onSwitchRole} compact />
                          )}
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

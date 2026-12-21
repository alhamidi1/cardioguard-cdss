import React, { useMemo, useState } from 'react';
import { ArrowRight, Plus, Search } from 'lucide-react';
import { RiskTier, runForwardChaining } from '../engine/cdss';
import { ClinicVisit, ROLE_PROFILES, UserRole } from '../data/clinicStore';
import { getBpFlag, getCholFlag, getHdlFlag } from '../utils/clinicalActions';

interface QueuePageProps {
  role: UserRole;
  visits: ClinicVisit[];
  onOpenChart: (patientId: string) => void;
  onRegisterClick: () => void;
}

const RISK_STYLES: Record<RiskTier, string> = {
  Low: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Moderate: 'bg-amber-50 text-amber-800 border-amber-200',
  High: 'bg-red-50 text-red-800 border-red-200',
};

function statusBadge(visit: ClinicVisit, role: UserRole): { label: string; cls: string; time?: string } {
  if (role === 'pharmacist') {
    if (visit.pharmacyStatus === 'Pending Dispense') {
      return { label: 'Pending Rx', cls: 'bg-amber-50 text-amber-800 border border-amber-200' };
    }
    if (visit.pharmacyStatus === 'Dispensed') {
      return { label: 'Dispensed', cls: 'bg-emerald-50 text-emerald-800 border border-emerald-200', time: visit.dispensedAt };
    }
    return { label: 'No Orders', cls: 'bg-slate-100 text-slate-500' };
  }
  if (role === 'cardiologist') {
    if (visit.referralStatus === 'Referred') {
      return { label: 'Awaiting Review', cls: 'bg-red-50 text-red-800 border border-red-200' };
    }
    if (visit.referralStatus === 'Accepted') {
      return { label: 'Accepted', cls: 'bg-emerald-50 text-emerald-800 border border-emerald-200', time: visit.referralAcceptedAt };
    }
    return { label: 'Not Referred', cls: 'bg-slate-100 text-slate-500' };
  }
  if (role === 'admin') {
    if (visit.fhirSynced) {
      return { label: 'Synced', cls: 'bg-emerald-50 text-emerald-800 border border-emerald-200', time: visit.fhirSyncedAt };
    }
    return { label: visit.visitStatus === 'Completed' ? 'Ready to Sync' : 'In Progress', cls: 'bg-amber-50 text-amber-800 border border-amber-200' };
  }
  // nurse / doctor
  if (visit.visitStatus === 'Ready for GP') {
    return { label: 'Ready for GP', cls: 'bg-teal-50 text-teal-800 border border-teal-200', time: visit.triagedAt };
  }
  if (visit.visitStatus === 'In Consult') {
    return { label: 'In Consult', cls: 'bg-sky-50 text-sky-800 border border-sky-200' };
  }
  if (visit.visitStatus === 'Completed') {
    return { label: 'Completed', cls: 'bg-emerald-50 text-emerald-800 border border-emerald-200', time: visit.signedAt };
  }
  return { label: 'Waiting', cls: 'bg-slate-100 text-slate-700' };
}

export const QueuePage: React.FC<QueuePageProps> = ({
  role,
  visits,
  onOpenChart,
  onRegisterClick,
}) => {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'Primary' | 'All'>('Primary');
  const profile = ROLE_PROFILES[role];

  const evaluated = useMemo(
    () =>
      visits.map((visit) => {
        const fc = runForwardChaining(visit.facts);
        const isUrgent =
          fc.overall_risk_tier === 'High' ||
          fc.fired_rules.some((r) => r.rule_id === 'R01' || r.rule_id === 'R26');
        return { visit, fc, isUrgent };
      }),
    [visits]
  );

  const counters = useMemo(() => {
    if (role === 'nurse') {
      return [
        { label: 'Waiting', value: visits.filter((v) => v.visitStatus === 'Waiting').length, tone: 'text-slate-900' },
        { label: 'Sent to GP', value: visits.filter((v) => v.visitStatus !== 'Waiting').length, tone: 'text-teal-800' },
        { label: 'Total Today', value: visits.length, tone: 'text-slate-700' },
      ];
    }
    if (role === 'pharmacist') {
      return [
        { label: 'Pending Rx', value: visits.filter((v) => v.pharmacyStatus === 'Pending Dispense').length, tone: 'text-amber-700' },
        { label: 'Dispensed', value: visits.filter((v) => v.pharmacyStatus === 'Dispensed').length, tone: 'text-emerald-800' },
        { label: 'Total Visits', value: visits.length, tone: 'text-slate-700' },
      ];
    }
    if (role === 'cardiologist') {
      return [
        { label: 'New Referrals', value: visits.filter((v) => v.referralStatus === 'Referred').length, tone: 'text-red-700' },
        { label: 'Accepted', value: visits.filter((v) => v.referralStatus === 'Accepted').length, tone: 'text-emerald-800' },
        { label: 'High Risk', value: evaluated.filter((e) => e.isUrgent).length, tone: 'text-slate-700' },
      ];
    }
    if (role === 'admin') {
      return [
        { label: 'Ready to Sync', value: visits.filter((v) => v.visitStatus === 'Completed' && !v.fhirSynced).length, tone: 'text-amber-700' },
        { label: 'Synced', value: visits.filter((v) => v.fhirSynced).length, tone: 'text-emerald-800' },
        { label: 'Total Records', value: visits.length, tone: 'text-slate-700' },
      ];
    }
    return [
      { label: 'Active', value: visits.filter((v) => v.visitStatus !== 'Completed').length, tone: 'text-slate-900' },
      { label: 'High Risk', value: evaluated.filter((e) => e.isUrgent).length, tone: 'text-red-700' },
      { label: 'Completed', value: visits.filter((v) => v.visitStatus === 'Completed').length, tone: 'text-emerald-800' },
    ];
  }, [role, visits, evaluated]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return evaluated.filter(({ visit }) => {
      if (tab === 'Primary') {
        if (role === 'nurse' && visit.visitStatus !== 'Waiting') return false;
        if (role === 'pharmacist' && visit.pharmacyStatus === 'None') return false;
        if (role === 'cardiologist' && visit.referralStatus === 'None') return false;
        if (role === 'admin' && visit.visitStatus !== 'Completed') return false;
      }
      if (!q) return true;
      return (
        visit.displayName.toLowerCase().includes(q) ||
        visit.facts.patient_id.toLowerCase().includes(q) ||
        visit.chiefComplaint.toLowerCase().includes(q)
      );
    });
  }, [evaluated, query, tab, role]);

  const primaryTabLabel = (() => {
    if (role === 'nurse') return 'Waiting Triage';
    if (role === 'pharmacist') return 'With Rx Orders';
    if (role === 'cardiologist') return 'Referred Patients';
    if (role === 'admin') return 'Completed Records';
    return 'All Patients';
  })();

  const actionLabel = (() => {
    if (role === 'nurse') return 'Start Triage';
    if (role === 'pharmacist') return 'Review Meds';
    if (role === 'cardiologist') return 'Review Referral';
    if (role === 'admin') return 'Audit & Export';
    return 'Open Chart';
  })();

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">{profile.queueTitle}</h1>
          <p className="text-xs text-slate-500 mt-0.5">{profile.queueSubtitle}</p>
        </div>

        <div className="flex items-center divide-x divide-slate-200 rounded-md border border-slate-200 bg-white">
          {counters.map((c) => (
            <div key={c.label} className="px-4 py-2">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{c.label}</div>
              <div className={`font-clinical-mono text-lg font-semibold ${c.tone}`}>{c.value}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1">
            {role === 'doctor' ? (
              <button
                onClick={() => setTab('All')}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
              >
                All Visits ({visits.length})
              </button>
            ) : (
              <>
                <button
                  onClick={() => setTab('Primary')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    tab === 'Primary' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {primaryTabLabel}
                </button>
                <button
                  onClick={() => setTab('All')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    tab === 'All' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  All Patients ({visits.length})
                </button>
              </>
            )}
          </div>

          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, RM no., complaint..."
              className="w-full rounded-md border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left">
            <thead>
              <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pl-4 pr-3">No.</th>
                <th className="px-3 py-2.5">Patient</th>
                <th className="px-3 py-2.5">Key Vitals &amp; Labs</th>
                <th className="px-3 py-2.5">10-Yr Risk</th>
                <th className="px-3 py-2.5">ICD-10</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="py-2.5 pl-3 pr-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    No patients in this view right now.{' '}
                    {profile.canRegister ? (
                      <button
                        onClick={onRegisterClick}
                        className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" /> Register a new patient
                      </button>
                    ) : (
                      <button
                        onClick={() => setTab('All')}
                        className="font-semibold text-teal-700 hover:underline cursor-pointer"
                      >
                        Show all patients
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                filtered.map(({ visit, fc, isUrgent }) => {
                  const p = visit.facts;
                  const bpFlag = getBpFlag(p.sbp, p.dbp);
                  const cholFlag = getCholFlag(p.total_chol);
                  const hdlFlag = getHdlFlag(p.hdl_chol, p.sex);
                  const ruleWord = fc.fired_rules_count === 1 ? 'rule' : 'rules';
                  const st = statusBadge(visit, role);

                  return (
                    <tr key={p.patient_id} className="transition-colors hover:bg-slate-50/80">
                      <td className="py-3 pl-4 pr-3 align-top">
                        <div className="font-clinical-mono font-semibold text-slate-900">{visit.queueNumber}</div>
                        <div className="font-clinical-mono text-[10px] text-slate-400">{visit.arrivalTime}</div>
                      </td>

                      <td className="px-3 py-3 align-top min-w-[200px]">
                        <div className="font-semibold text-slate-900">{visit.displayName}</div>
                        <div className="text-[11px] text-slate-500">
                          <span className="font-clinical-mono">{p.patient_id}</span> &bull; {p.age}y {p.sex === 'M' ? 'Male' : 'Female'}
                        </div>
                        <div className="mt-0.5 truncate max-w-[240px] text-[11px] text-slate-500">
                          {visit.chiefComplaint}
                        </div>
                      </td>

                      <td className="px-3 py-3 align-top">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-clinical-mono text-[11px]">
                          <span className={bpFlag.tone === 'critical' ? 'font-semibold text-red-700' : bpFlag.tone === 'warn' ? 'font-medium text-amber-700' : 'text-slate-700'}>
                            BP {p.sbp}/{p.dbp}
                            {bpFlag.tone !== 'normal' ? ' ↑' : ''}
                          </span>
                          <span className={cholFlag?.tone === 'critical' || cholFlag?.tone === 'warn' ? 'text-amber-700 font-medium' : 'text-slate-600'}>
                            TC {p.total_chol ?? '—'}
                            {cholFlag && cholFlag.tone !== 'normal' ? ' ↑' : ''}
                          </span>
                          <span className={hdlFlag?.tone === 'warn' ? 'text-amber-700 font-medium' : 'text-slate-600'}>
                            HDL {p.hdl_chol ?? '—'}
                            {hdlFlag?.tone === 'warn' ? ' ↓' : ''}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-[10px] text-slate-500">
                          <span>BMI <span className="font-clinical-mono">{p.bmi.toFixed(1)}</span></span>
                          {p.diabetes && <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700">DM</span>}
                          {p.smoker && <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700">Smoker</span>}
                          {p.on_bp_meds && <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700">On BP Rx</span>}
                        </div>
                      </td>

                      <td className="px-3 py-3 align-top whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-clinical-mono text-sm font-semibold text-slate-900">
                            {fc.framingham_primary_pct.toFixed(1)}%
                          </span>
                          <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${RISK_STYLES[fc.overall_risk_tier]}`}>
                            {fc.overall_risk_tier}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-500">
                          CF <span className="font-clinical-mono">{fc.composite_cvd_cf.toFixed(2)}</span> &bull; {fc.fired_rules_count} {ruleWord}
                          {isUrgent && <span className="ml-1 font-semibold text-red-700">• SpJP</span>}
                        </div>
                      </td>

                      <td className="px-3 py-3 align-top">
                        <div className="flex max-w-[150px] flex-wrap gap-1">
                          {fc.icd10_codes.slice(0, 3).map((item) => (
                            <span
                              key={item.code}
                              title={item.description}
                              className="font-clinical-mono rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-700"
                            >
                              {item.code}
                            </span>
                          ))}
                          {fc.icd10_codes.length > 3 && (
                            <span className="font-clinical-mono text-[10px] text-slate-400 self-center">
                              +{fc.icd10_codes.length - 3}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-3 py-3 align-top whitespace-nowrap">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${st.cls}`}>
                          {st.label}
                        </span>
                        {st.time && (
                          <div className="font-clinical-mono mt-0.5 text-[10px] text-slate-400">{st.time}</div>
                        )}
                      </td>

                      <td className="py-3 pl-3 pr-4 text-right align-top whitespace-nowrap">
                        <button
                          onClick={() => onOpenChart(p.patient_id)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:border-teal-600 hover:text-teal-800 cursor-pointer"
                        >
                          {actionLabel} <ArrowRight className="h-3 w-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { ArrowRight, Plus, Search } from 'lucide-react';
import { RiskTier, runForwardChaining } from '../engine/cdss';
import { ClinicVisit, VisitStatus } from '../data/clinicStore';
import { getBpFlag, getCholFlag, getHdlFlag } from '../utils/clinicalActions';

interface QueuePageProps {
  visits: ClinicVisit[];
  onOpenChart: (patientId: string) => void;
  onRegisterClick: () => void;
}

type FilterTab = 'All' | 'Waiting' | 'Urgent' | 'Completed';

const RISK_STYLES: Record<RiskTier, string> = {
  Low: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Moderate: 'bg-amber-50 text-amber-800 border-amber-200',
  High: 'bg-red-50 text-red-800 border-red-200',
};

const STATUS_STYLES: Record<VisitStatus, string> = {
  Waiting: 'bg-slate-100 text-slate-700',
  'In Consult': 'bg-sky-50 text-sky-800 border border-sky-200',
  Completed: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
};

export const QueuePage: React.FC<QueuePageProps> = ({
  visits,
  onOpenChart,
  onRegisterClick,
}) => {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<FilterTab>('All');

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

  const counts = useMemo(() => {
    const active = evaluated.filter((e) => e.visit.visitStatus !== 'Completed').length;
    const urgent = evaluated.filter((e) => e.isUrgent).length;
    const completed = evaluated.filter((e) => e.visit.visitStatus === 'Completed').length;
    return { active, urgent, completed };
  }, [evaluated]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return evaluated.filter(({ visit, isUrgent }) => {
      if (tab === 'Waiting' && visit.visitStatus === 'Completed') return false;
      if (tab === 'Urgent' && !isUrgent) return false;
      if (tab === 'Completed' && visit.visitStatus !== 'Completed') return false;
      if (!q) return true;
      return (
        visit.displayName.toLowerCase().includes(q) ||
        visit.facts.patient_id.toLowerCase().includes(q) ||
        visit.chiefComplaint.toLowerCase().includes(q)
      );
    });
  }, [evaluated, query, tab]);

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Outpatient Queue</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Adult &amp; elderly screening clinic (ILP Klaster 3) &bull; Morning shift
          </p>
        </div>

        {/* 3 Compact Shift Counters */}
        <div className="flex items-center divide-x divide-slate-200 rounded-md border border-slate-200 bg-white">
          <div className="px-4 py-2">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Active</div>
            <div className="font-clinical-mono text-lg font-semibold text-slate-900">{counts.active}</div>
          </div>
          <div className="px-4 py-2">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-red-600">High Risk</div>
            <div className="font-clinical-mono text-lg font-semibold text-red-700">{counts.urgent}</div>
          </div>
          <div className="px-4 py-2">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700">Completed</div>
            <div className="font-clinical-mono text-lg font-semibold text-emerald-800">{counts.completed}</div>
          </div>
        </div>
      </div>

      {/* Main Queue Panel */}
      <div className="rounded-lg border border-slate-200 bg-white">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1">
            {(['All', 'Waiting', 'Urgent', 'Completed'] as FilterTab[]).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  tab === t
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, RM no., complaint..."
                className="w-full rounded-md border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </div>
          </div>
        </div>

        {/* Queue Table */}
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
                    No matching patients found.{' '}
                    <button
                      onClick={onRegisterClick}
                      className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Register a new patient
                    </button>
                  </td>
                </tr>
              ) : (
                filtered.map(({ visit, fc, isUrgent }) => {
                  const p = visit.facts;
                  const bpFlag = getBpFlag(p.sbp, p.dbp);
                  const cholFlag = getCholFlag(p.total_chol);
                  const hdlFlag = getHdlFlag(p.hdl_chol, p.sex);
                  const ruleWord = fc.fired_rules_count === 1 ? 'rule' : 'rules';

                  return (
                    <tr
                      key={p.patient_id}
                      className="transition-colors hover:bg-slate-50/80"
                    >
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
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLES[visit.visitStatus]}`}>
                          {visit.visitStatus}
                        </span>
                        {visit.signedAt && (
                          <div className="font-clinical-mono mt-0.5 text-[10px] text-slate-400">{visit.signedAt}</div>
                        )}
                      </td>

                      <td className="py-3 pl-3 pr-4 text-right align-top whitespace-nowrap">
                        <button
                          onClick={() => onOpenChart(p.patient_id)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:border-teal-600 hover:text-teal-800 cursor-pointer"
                        >
                          Open Chart <ArrowRight className="h-3 w-3" />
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

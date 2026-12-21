import React, { useMemo, useState } from 'react';
import { ArrowRight, Plus, Search } from 'lucide-react';
import { RiskTier, runForwardChaining } from '../engine/cdss';
import { ClinicVisit } from '../data/clinicStore';
import { getBpFlag } from '../utils/clinicalActions';

interface QueuePageProps {
  visits: ClinicVisit[];
  onOpenChart: (patientId: string) => void;
  onRegisterClick: () => void;
}

type FilterKey = 'All' | 'High' | 'Completed';

const RISK_STYLES: Record<RiskTier, string> = {
  Low: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Moderate: 'bg-amber-50 text-amber-800 border-amber-200',
  High: 'bg-red-50 text-red-800 border-red-200',
};

export const QueuePage: React.FC<QueuePageProps> = ({
  visits,
  onOpenChart,
  onRegisterClick,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterKey>('All');

  const evaluated = useMemo(
    () =>
      visits.map((visit) => {
        const fc = runForwardChaining(visit.facts);
        const isHigh =
          fc.overall_risk_tier === 'High' ||
          fc.fired_rules.some((r) => r.rule_id === 'R01' || r.rule_id === 'R26');
        return { visit, fc, isHigh };
      }),
    [visits]
  );

  const highCount = evaluated.filter((e) => e.isHigh).length;
  const completedCount = visits.filter((v) => v.visitStatus === 'Completed').length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return evaluated.filter(({ visit, isHigh }) => {
      if (filter === 'High' && !isHigh) return false;
      if (filter === 'Completed' && visit.visitStatus !== 'Completed') return false;
      if (!q) return true;
      return (
        visit.displayName.toLowerCase().includes(q) ||
        visit.facts.patient_id.toLowerCase().includes(q) ||
        visit.chiefComplaint.toLowerCase().includes(q)
      );
    });
  }, [evaluated, query, filter]);

  const filterOptions: { key: FilterKey; label: string; count: number }[] = [
    { key: 'All', label: 'All', count: visits.length },
    { key: 'High', label: 'High Risk', count: highCount },
    { key: 'Completed', label: 'Completed', count: completedCount },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Patients</h1>
          <p className="mt-1 text-sm text-slate-500">
            Select a patient to check 10-year heart risk and next steps.
          </p>
        </div>

        <div className="flex items-center divide-x divide-slate-200 rounded-xl border border-slate-200 bg-white">
          <div className="px-5 py-2.5">
            <div className="text-[11px] font-medium text-slate-500">Total</div>
            <div className="font-clinical-mono text-xl font-semibold text-slate-900">{visits.length}</div>
          </div>
          <div className="px-5 py-2.5">
            <div className="text-[11px] font-medium text-slate-500">High Risk</div>
            <div className="font-clinical-mono text-xl font-semibold text-red-700">{highCount}</div>
          </div>
          <div className="px-5 py-2.5">
            <div className="text-[11px] font-medium text-slate-500">Completed</div>
            <div className="font-clinical-mono text-xl font-semibold text-emerald-700">{completedCount}</div>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1.5">
            {filterOptions.map((opt) => (
              <button
                key={opt.key}
                onClick={() => setFilter(opt.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  filter === opt.key
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {opt.label}
                <span
                  className={`ml-1.5 font-clinical-mono text-[11px] ${
                    filter === opt.key ? 'text-slate-300' : 'text-slate-400'
                  }`}
                >
                  {opt.count}
                </span>
              </button>
            ))}
          </div>

          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search patient name..."
              className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-100 text-left">
            <thead>
              <tr className="bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 pl-5 pr-4">Patient</th>
                <th className="px-4 py-3">Blood Pressure</th>
                <th className="px-4 py-3">Heart Risk</th>
                <th className="py-3 pl-4 pr-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-12 text-center text-sm text-slate-500">
                    No matching patients found.{' '}
                    <button
                      onClick={onRegisterClick}
                      className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add new patient
                    </button>
                  </td>
                </tr>
              ) : (
                filtered.map(({ visit, fc }) => {
                  const p = visit.facts;
                  const bpFlag = getBpFlag(p.sbp, p.dbp);
                  const bpHigh = bpFlag.tone === 'critical' || bpFlag.tone === 'warn';

                  return (
                    <tr
                      key={p.patient_id}
                      onClick={() => onOpenChart(p.patient_id)}
                      className="group cursor-pointer transition-colors hover:bg-slate-50"
                    >
                      <td className="py-4 pl-5 pr-4">
                        <div className="text-sm font-semibold text-slate-900 group-hover:text-teal-800">
                          {visit.displayName}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {p.age}y {p.sex === 'M' ? 'Male' : 'Female'} &bull; {visit.chiefComplaint}
                        </div>
                      </td>

                      <td className="px-4 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-clinical-mono text-sm font-semibold ${
                              bpFlag.tone === 'critical'
                                ? 'text-red-700'
                                : bpFlag.tone === 'warn'
                                ? 'text-amber-700'
                                : 'text-slate-800'
                            }`}
                          >
                            {p.sbp}/{p.dbp}
                          </span>
                          <span className="text-xs text-slate-400">mmHg</span>
                        </div>
                        <div
                          className={`mt-0.5 text-[11px] font-medium ${
                            bpFlag.tone === 'critical'
                              ? 'text-red-600'
                              : bpHigh
                              ? 'text-amber-700'
                              : 'text-slate-400'
                          }`}
                        >
                          {bpFlag.tone === 'critical' ? 'High' : bpFlag.tone === 'warn' ? 'Elevated' : 'Normal'}
                        </div>
                      </td>

                      <td className="px-4 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <span className="font-clinical-mono text-sm font-semibold text-slate-900">
                            {fc.framingham_primary_pct.toFixed(1)}%
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${RISK_STYLES[fc.overall_risk_tier]}`}
                          >
                            {fc.overall_risk_tier}
                          </span>
                        </div>
                      </td>

                      <td className="py-4 pl-4 pr-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenChart(p.patient_id);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition-colors group-hover:border-teal-700 group-hover:bg-teal-700 group-hover:text-white cursor-pointer"
                        >
                          Check Patient <ArrowRight className="h-3.5 w-3.5" />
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

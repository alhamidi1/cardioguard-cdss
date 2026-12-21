import React, { useMemo, useState } from 'react';
import { ArrowRight, Plus, Search } from 'lucide-react';
import { RiskTier, runForwardChaining } from '../engine/cdss';
import { ClinicVisit, getPatientInitials } from '../data/clinicStore';
import { getBpFlag } from '../utils/clinicalActions';

interface QueuePageProps {
  visits: ClinicVisit[];
  onOpenChart: (patientId: string, tab?: string) => void;
  onRegisterClick: () => void;
}

type QueueTab = 'all' | 'waiting' | 'ready' | 'high' | 'completed';

const RISK_PILL: Record<RiskTier, string> = {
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
  const [activeTab, setActiveTab] = useState<QueueTab>('all');

  const evaluated = useMemo(
    () =>
      visits.map((visit) => {
        const fc = runForwardChaining(visit.facts);
        const isHigh =
          fc.overall_risk_tier === 'High' ||
          fc.fired_rules.some((r) => r.rule_id === 'R01' || r.rule_id === 'R26');
        const hasUrgentRef = fc.fired_rules.some((r) => r.rule_id === 'R01' || r.rule_id === 'R26');
        return { visit, fc, isHigh, hasUrgentRef };
      }),
    [visits]
  );

  const activeCount = visits.filter((v) => v.visitStatus !== 'Completed').length;
  const waitingCount = visits.filter((v) => v.visitStatus === 'Waiting').length;
  const readyCount = visits.filter((v) => v.visitStatus === 'Ready for GP' || v.visitStatus === 'In Consult').length;
  const highCount = evaluated.filter((e) => e.isHigh).length;
  const completedCount = visits.filter((v) => v.visitStatus === 'Completed').length;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return evaluated.filter(({ visit, isHigh }) => {
      if (activeTab === 'waiting' && visit.visitStatus !== 'Waiting') return false;
      if (activeTab === 'ready' && visit.visitStatus !== 'Ready for GP' && visit.visitStatus !== 'In Consult') return false;
      if (activeTab === 'high' && !isHigh) return false;
      if (activeTab === 'completed' && visit.visitStatus !== 'Completed') return false;
      if (!q) return true;
      return (
        visit.displayName.toLowerCase().includes(q) ||
        visit.facts.patient_id.toLowerCase().includes(q) ||
        visit.bpjsNo.toLowerCase().includes(q) ||
        visit.chiefComplaint.toLowerCase().includes(q)
      );
    });
  }, [evaluated, query, activeTab]);

  const stageStyle = (status: ClinicVisit['visitStatus']) => {
    if (status === 'Completed') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    if (status === 'Ready for GP') return 'bg-teal-50 text-teal-800 border-teal-200';
    if (status === 'In Consult') return 'bg-sky-50 text-sky-800 border-sky-200';
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  const tabs: { key: QueueTab; label: string; count: number }[] = [
    { key: 'all', label: 'All Visits', count: visits.length },
    { key: 'waiting', label: 'Waiting Triage', count: waitingCount },
    { key: 'ready', label: 'Ready for GP', count: readyCount },
    { key: 'high', label: 'High Risk', count: highCount },
    { key: 'completed', label: 'Completed', count: completedCount },
  ];

  return (
    <div className="space-y-5">
      {/* Page Title & 4 Clinical KPI Tiles */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Outpatient Clinic Queue</h1>
          <p className="mt-0.5 text-xs text-slate-500">
            ILP Klaster 3 — Adult &amp; Elderly Screening Clinic &bull; Morning Shift
          </p>
        </div>

        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-4">
          <div className="bg-white px-4 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Active Visits</div>
            <div className="font-clinical-mono mt-0.5 text-xl font-semibold text-slate-900">{activeCount}</div>
          </div>
          <div className="bg-white px-4 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Waiting Triage</div>
            <div className="font-clinical-mono mt-0.5 text-xl font-semibold text-amber-700">{waitingCount}</div>
          </div>
          <div className="bg-white px-4 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">High Risk / Sp.JP</div>
            <div className="font-clinical-mono mt-0.5 text-xl font-semibold text-red-700">{highCount}</div>
          </div>
          <div className="bg-white px-4 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Completed Today</div>
            <div className="font-clinical-mono mt-0.5 text-xl font-semibold text-emerald-700">{completedCount}</div>
          </div>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {/* Tabs + Search Bar */}
        <div className="flex flex-col gap-3 border-b border-slate-200 px-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-1 overflow-x-auto">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`shrink-0 border-b-2 px-3 py-3 text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === t.key
                    ? 'border-[#005d5d] text-[#005d5d]'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                {t.label}
                <span
                  className={`font-clinical-mono ml-1.5 rounded px-1.5 py-0.5 text-[10px] ${
                    activeTab === t.key ? 'bg-teal-50 text-teal-800' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {t.count}
                </span>
              </button>
            ))}
          </div>

          <div className="relative py-2 lg:w-72 lg:py-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter name, RM no., BPJS..."
              className="w-full rounded-md border border-slate-300 bg-slate-50/60 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#005d5d] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
            />
          </div>
        </div>

        {/* 6-Column OpenMRS/Bahmni Table */}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left">
            <thead>
              <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pl-4 pr-3">Queue / Time</th>
                <th className="px-3 py-2.5">Patient</th>
                <th className="px-3 py-2.5">Key Vitals</th>
                <th className="px-3 py-2.5">10-Yr CVD Risk</th>
                <th className="px-3 py-2.5">Visit Stage</th>
                <th className="py-2.5 pl-3 pr-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    No patients match the selected queue filter.{' '}
                    <button
                      type="button"
                      onClick={onRegisterClick}
                      className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Register patient
                    </button>
                  </td>
                </tr>
              ) : (
                filtered.map(({ visit, fc, hasUrgentRef }) => {
                  const p = visit.facts;
                  const bpFlag = getBpFlag(p.sbp, p.dbp);
                  const useLipids = p.total_chol !== null && p.hdl_chol !== null;
                  const activeFlags: string[] = [];
                  if (visit.pharmacyStatus === 'Pending Dispense') activeFlags.push('Rx Pending');
                  else if (visit.pharmacyStatus === 'Dispensed') activeFlags.push('Rx Done');
                  if (visit.referralStatus === 'Referred') activeFlags.push('Sp.JP Referred');
                  else if (visit.referralStatus === 'Accepted') activeFlags.push('Sp.JP Accepted');
                  else if (hasUrgentRef) activeFlags.push('Sp.JP Flag');

                  return (
                    <tr
                      key={p.patient_id}
                      onClick={() => onOpenChart(p.patient_id)}
                      className="group cursor-pointer transition-colors hover:bg-slate-50/90"
                    >
                      <td className="py-3.5 pl-4 pr-3 align-top whitespace-nowrap">
                        <div className="font-clinical-mono font-semibold text-slate-900">{visit.queueNumber}</div>
                        <div className="font-clinical-mono text-[10px] text-slate-400">{visit.arrivalTime} WIB</div>
                      </td>

                      <td className="px-3 py-3.5 align-top min-w-[240px]">
                        <div className="flex items-start gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-teal-50 border border-teal-200/80 text-[11px] font-bold text-[#005d5d]">
                            {getPatientInitials(visit.displayName)}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 group-hover:text-[#005d5d]">
                              {visit.displayName}
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              {p.age}y {p.sex === 'M' ? 'Male' : 'Female'} &bull;{' '}
                              <span className="font-clinical-mono text-slate-600">{p.patient_id}</span>
                            </div>
                            <div className="mt-0.5 truncate max-w-[280px] text-[11px] text-slate-500">
                              {visit.chiefComplaint}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3.5 align-top whitespace-nowrap">
                        <div
                          className={`font-clinical-mono text-xs font-semibold ${
                            bpFlag.tone === 'critical'
                              ? 'text-red-700'
                              : bpFlag.tone === 'warn'
                              ? 'text-amber-700'
                              : 'text-slate-800'
                          }`}
                        >
                          BP {p.sbp}/{p.dbp}
                          {bpFlag.tone !== 'normal' ? ' ↑' : ''}
                        </div>
                        <div className="font-clinical-mono mt-0.5 text-[11px] text-slate-500">
                          {useLipids ? `TC ${p.total_chol} / HDL ${p.hdl_chol}` : `BMI ${p.bmi.toFixed(1)} (No lab)`}
                        </div>
                      </td>

                      <td className="px-3 py-3.5 align-top whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-clinical-mono text-sm font-semibold text-slate-900">
                            {fc.framingham_primary_pct.toFixed(1)}%
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${RISK_PILL[fc.overall_risk_tier]}`}
                          >
                            {fc.overall_risk_tier}
                          </span>
                        </div>
                        <div className="font-clinical-mono mt-0.5 text-[10px] text-slate-400">
                          CF {fc.composite_cvd_cf.toFixed(2)} &bull; {fc.fired_rules_count} {fc.fired_rules_count === 1 ? 'rule' : 'rules'}
                        </div>
                      </td>

                      <td className="px-3 py-3.5 align-top whitespace-nowrap">
                        <span
                          className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-semibold ${stageStyle(visit.visitStatus)}`}
                        >
                          {visit.visitStatus === 'Waiting' ? 'Waiting Triage' : visit.visitStatus}
                        </span>
                        {activeFlags.length > 0 && (
                          <div className="mt-1 text-[10px] font-medium text-slate-500">
                            {activeFlags.join(' · ')}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 pl-3 pr-4 text-right align-top whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenChart(p.patient_id);
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition-colors group-hover:border-[#005d5d] group-hover:bg-[#005d5d] group-hover:text-white cursor-pointer"
                        >
                          Open Chart <ArrowRight className="h-3.5 w-3.5" />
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

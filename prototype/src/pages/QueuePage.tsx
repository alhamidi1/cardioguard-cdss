import React, { useMemo, useState } from 'react';
import { Activity, AlertTriangle, ArrowRight, CheckCircle2, Clock, Plus, Search, Users } from 'lucide-react';
import { RiskTier, runForwardChaining } from '../engine/cdss';
import { ClinicVisit, ClinicianProfile, getPatientInitials } from '../data/clinicStore';
import { getBpFlag } from '../utils/clinicalActions';

interface QueuePageProps {
  visits: ClinicVisit[];
  activeClinician: ClinicianProfile;
  onOpenChart: (patientId: string, tab?: string) => void;
  onRegisterClick: () => void;
}

type QueueTab = 'all' | 'waiting' | 'ready' | 'high' | 'completed';

const RISK_PILL: Record<RiskTier, string> = {
  Low: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Moderate: 'bg-amber-50 text-amber-800 border-amber-200',
  High: 'bg-rose-50 text-rose-800 border-rose-200',
};

export const QueuePage: React.FC<QueuePageProps> = ({
  visits,
  activeClinician,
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

  const kpis = [
    {
      label: 'Active Visits',
      value: activeCount,
      sub: `${visits.length} total today`,
      icon: <Users className="h-5 w-5 text-teal-600" />,
      well: 'bg-teal-50 border-teal-100',
      valueTone: 'text-slate-900',
    },
    {
      label: 'Waiting Triage',
      value: waitingCount,
      sub: 'Needs nurse intake',
      icon: <Clock className="h-5 w-5 text-amber-600" />,
      well: 'bg-amber-50 border-amber-100',
      valueTone: 'text-amber-700',
    },
    {
      label: 'High Risk / Sp.JP',
      value: highCount,
      sub: 'Framingham ≥ 20%',
      icon: <AlertTriangle className="h-5 w-5 text-rose-600" />,
      well: 'bg-rose-50 border-rose-100',
      valueTone: 'text-rose-700',
    },
    {
      label: 'Completed Today',
      value: completedCount,
      sub: 'Signed encounters',
      icon: <CheckCircle2 className="h-5 w-5 text-emerald-600" />,
      well: 'bg-emerald-50 border-emerald-100',
      valueTone: 'text-emerald-700',
    },
  ];

  const tabs: { key: QueueTab; label: string; count: number }[] = [
    { key: 'all', label: 'All Visits', count: visits.length },
    { key: 'waiting', label: 'Waiting Triage', count: waitingCount },
    { key: 'ready', label: 'Ready for GP', count: readyCount },
    { key: 'high', label: 'High Risk', count: highCount },
    { key: 'completed', label: 'Completed', count: completedCount },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Outpatient Clinic Queue</h1>
          <p className="mt-1 text-xs text-slate-500">
            ILP Klaster 3 — Adult &amp; Elderly Screening Clinic &bull; Signed in as{' '}
            <strong className="text-slate-700">{activeClinician.name}</strong>
          </p>
        </div>
        {activeClinician.permissions.canRegister && (
          <button
            type="button"
            onClick={onRegisterClick}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-teal-900/15 hover:from-teal-700 hover:to-emerald-700 transition-all cursor-pointer self-start"
          >
            <Plus className="h-3.5 w-3.5" /> Register Walk-In Patient
          </button>
        )}
      </div>

      {/* Elevated Bento KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="bento-card bento-card-hover flex items-center justify-between p-5">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{k.label}</div>
              <div className={`font-clinical-mono mt-1 text-3xl font-bold tracking-tight ${k.valueTone}`}>
                {k.value}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">{k.sub}</div>
            </div>
            <div className={`flex h-12 w-12 items-center justify-center rounded-2xl border shadow-2xs ${k.well}`}>
              {k.icon}
            </div>
          </div>
        ))}
      </div>

      {/* Main Queue Bento Card */}
      <div className="bento-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === t.key
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {t.label}
                <span
                  className={`font-clinical-mono ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] ${
                    activeTab === t.key ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {t.count}
                </span>
              </button>
            ))}
          </div>

          <div className="relative lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter name, RM no., BPJS..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/15"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-100 text-left">
            <thead>
              <tr className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 pl-5 pr-3">Queue / Time</th>
                <th className="px-3 py-3">Patient</th>
                <th className="px-3 py-3">Key Vitals</th>
                <th className="px-3 py-3">10-Yr CVD Risk</th>
                <th className="px-3 py-3">Visit Stage</th>
                <th className="py-3 pl-3 pr-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-slate-500">
                    No patients match this filter.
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
                      className={`group cursor-pointer transition-colors ${
                        hasUrgentRef ? 'bg-rose-50/35 hover:bg-rose-50/70' : 'hover:bg-slate-50/90'
                      }`}
                    >
                      <td className="py-4 pl-5 pr-3 align-top whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 font-clinical-mono font-bold text-slate-900">
                          {hasUrgentRef && <span className="h-2 w-2 rounded-full bg-rose-500" />}
                          {visit.queueNumber}
                        </div>
                        <div className="font-clinical-mono mt-0.5 text-[10px] text-slate-400">
                          {visit.arrivalTime} WIB
                        </div>
                      </td>

                      <td className="px-3 py-4 align-top min-w-[240px]">
                        <div className="flex items-start gap-3">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[11px] font-bold text-white shadow-sm ${
                              fc.overall_risk_tier === 'High'
                                ? 'bg-gradient-to-br from-rose-500 to-red-600'
                                : fc.overall_risk_tier === 'Moderate'
                                ? 'bg-gradient-to-br from-amber-500 to-orange-500'
                                : 'bg-gradient-to-br from-teal-500 to-emerald-600'
                            }`}
                          >
                            {getPatientInitials(visit.displayName)}
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 group-hover:text-teal-700">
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

                      <td className="px-3 py-4 align-top whitespace-nowrap">
                        <div
                          className={`inline-flex items-center gap-1 font-clinical-mono text-xs font-bold ${
                            bpFlag.tone === 'critical'
                              ? 'text-rose-700'
                              : bpFlag.tone === 'warn'
                              ? 'text-amber-700'
                              : 'text-slate-800'
                          }`}
                        >
                          <Activity className="h-3 w-3" />
                          BP {p.sbp}/{p.dbp}
                        </div>
                        <div className="font-clinical-mono mt-0.5 text-[11px] text-slate-500">
                          {useLipids ? `TC ${p.total_chol} / HDL ${p.hdl_chol}` : `BMI ${p.bmi.toFixed(1)} (No lab)`}
                        </div>
                      </td>

                      <td className="px-3 py-4 align-top whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-clinical-mono text-sm font-bold text-slate-900">
                            {fc.framingham_primary_pct.toFixed(1)}%
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${RISK_PILL[fc.overall_risk_tier]}`}
                          >
                            {fc.overall_risk_tier}
                          </span>
                        </div>
                        <div className="font-clinical-mono mt-0.5 text-[10px] text-slate-400">
                          CF {fc.composite_cvd_cf.toFixed(2)} &bull; {fc.fired_rules_count}{' '}
                          {fc.fired_rules_count === 1 ? 'rule' : 'rules'}
                        </div>
                      </td>

                      <td className="px-3 py-4 align-top whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${stageStyle(visit.visitStatus)}`}
                        >
                          {visit.visitStatus === 'Waiting' ? 'Waiting Triage' : visit.visitStatus}
                        </span>
                        {activeFlags.length > 0 && (
                          <div className="mt-1 text-[10px] font-medium text-slate-500">
                            {activeFlags.join(' · ')}
                          </div>
                        )}
                      </td>

                      <td className="py-4 pl-3 pr-5 text-right align-top whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenChart(p.patient_id);
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs transition-all group-hover:border-teal-600 group-hover:bg-teal-600 group-hover:text-white cursor-pointer"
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

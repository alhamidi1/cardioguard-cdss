import React from 'react';
import { Lock } from 'lucide-react';
import { PatientFacts, RiskTier } from '../engine/cdss';
import { CLINICIANS, ClinicianRole } from '../data/clinicStore';

interface CircularRiskGaugeProps {
  percent: number;
  tier: RiskTier;
  lipidsPct: number;
  bmiPct: number;
  cf: number;
  firedCount: number;
  useLipids: boolean;
}

export const CircularRiskGauge: React.FC<CircularRiskGaugeProps> = ({
  percent,
  tier,
  lipidsPct,
  bmiPct,
  cf,
  firedCount,
  useLipids,
}) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const size = 188;
  const stroke = 14;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ - (clamped / 100) * circ;

  const gradId = tier === 'High' ? 'riskGradHigh' : tier === 'Moderate' ? 'riskGradMod' : 'riskGradLow';
  const badgeStyle =
    tier === 'High'
      ? 'bg-rose-500/20 text-rose-200 border-rose-400/35'
      : tier === 'Moderate'
      ? 'bg-amber-500/20 text-amber-200 border-amber-400/35'
      : 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35';

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90 drop-shadow-lg">
          <defs>
            <linearGradient id="riskGradHigh" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fb7185" />
              <stop offset="55%" stopColor="#f43f5e" />
              <stop offset="100%" stopColor="#dc2626" />
            </linearGradient>
            <linearGradient id="riskGradMod" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
            <linearGradient id="riskGradLow" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#5eead4" />
              <stop offset="100%" stopColor="#10b981" />
            </linearGradient>
          </defs>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="rgba(148,163,184,0.16)"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 0.65s cubic-bezier(0.22, 1, 0.36, 1)' }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
            10-Yr Risk
          </span>
          <span className="font-clinical-mono mt-0.5 text-4xl font-bold tracking-tight text-white">
            {percent.toFixed(1)}%
          </span>
          <span className={`mt-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${badgeStyle}`}>
            {tier} Risk
          </span>
        </div>
      </div>

      <div className="mt-4 grid w-full grid-cols-2 gap-2.5">
        <div
          className={`rounded-xl border px-3 py-2 text-center ${
            useLipids
              ? 'border-teal-400/40 bg-teal-500/15 text-teal-100'
              : 'border-white/10 bg-white/5 text-slate-300'
          }`}
        >
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Lipids Model</div>
          <div className="font-clinical-mono mt-0.5 text-sm font-semibold">{lipidsPct.toFixed(1)}%</div>
        </div>
        <div
          className={`rounded-xl border px-3 py-2 text-center ${
            !useLipids
              ? 'border-teal-400/40 bg-teal-500/15 text-teal-100'
              : 'border-white/10 bg-white/5 text-slate-300'
          }`}
        >
          <div className="text-[10px] uppercase tracking-wider text-slate-400">BMI Backup</div>
          <div className="font-clinical-mono mt-0.5 text-sm font-semibold">{bmiPct.toFixed(1)}%</div>
        </div>
      </div>

      <div className="mt-3 flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-[11px] text-slate-300">
        <span>
          Composite CF <strong className="font-clinical-mono text-white">{cf.toFixed(2)}</strong>
        </span>
        <span className="h-3 w-px bg-white/15" />
        <span>
          <strong className="font-clinical-mono text-white">{firedCount}/28</strong> rules fired
        </span>
      </div>
    </div>
  );
};

interface TrendSparklineProps {
  values: number[];
  color: string;
  gradientId: string;
  height?: number;
}

export const TrendSparkline: React.FC<TrendSparklineProps> = ({
  values,
  color,
  gradientId,
  height = 44,
}) => {
  const safe = values.length >= 2 ? values : [values[0] ?? 100, values[0] ?? 100];
  const min = Math.min(...safe);
  const max = Math.max(...safe);
  const span = Math.max(1, max - min);
  const w = 160;
  const padY = 6;

  const pts = safe.map((v, i) => {
    const x = (i / (safe.length - 1)) * (w - 8) + 4;
    const y = height - padY - ((v - min) / span) * (height - padY * 2);
    return { x, y };
  });

  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${height} L ${pts[0].x.toFixed(1)} ${height} Z`;
  const last = pts[pts.length - 1];

  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="w-full overflow-visible" style={{ height }}>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradientId})`} />
      <path d={linePath} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      {pts.slice(0, -1).map((p, idx) => (
        <circle key={idx} cx={p.x} cy={p.y} r="2.2" fill="#fff" stroke={color} strokeWidth="1.5" />
      ))}
      <circle cx={last.x} cy={last.y} r="4" fill={color} stroke="#fff" strokeWidth="2" />
    </svg>
  );
};

interface RiskFactorBarsProps {
  patient: PatientFacts;
}

export const RiskFactorBars: React.FC<RiskFactorBarsProps> = ({ patient }) => {
  const bpScore =
    patient.sbp >= 180 || patient.dbp >= 120
      ? 100
      : patient.sbp >= 160 || patient.dbp >= 100
      ? 86
      : patient.sbp >= 140 || patient.dbp >= 90
      ? 62
      : patient.sbp >= 120
      ? 35
      : 16;

  const cholScore = (() => {
    if (patient.total_chol === null || patient.hdl_chol === null) return patient.bmi >= 28 ? 60 : 30;
    let s = 20;
    if (patient.total_chol >= 280) s += 55;
    else if (patient.total_chol >= 240) s += 40;
    else if (patient.total_chol >= 200) s += 24;
    if ((patient.sex === 'M' && patient.hdl_chol < 40) || (patient.sex === 'F' && patient.hdl_chol < 50)) s += 25;
    return Math.min(100, s);
  })();

  const dmScore = patient.diabetes
    ? 88
    : patient.fasting_glucose !== null && patient.fasting_glucose >= 126
    ? 82
    : patient.fasting_glucose !== null && patient.fasting_glucose >= 100
    ? 48
    : 12;

  const smokeScore = patient.smoker ? 85 : 10;
  const ageBmiScore = Math.min(
    100,
    Math.round(Math.max(0, patient.age - 30) * 1.4 + (patient.bmi >= 25 ? 32 : 12))
  );

  const factors = [
    { label: 'Blood Pressure', detail: `${patient.sbp}/${patient.dbp} mmHg`, score: bpScore },
    {
      label: patient.total_chol !== null ? 'Cholesterol & HDL' : 'Body Mass Index',
      detail: patient.total_chol !== null ? `TC ${patient.total_chol} / HDL ${patient.hdl_chol}` : `BMI ${patient.bmi.toFixed(1)}`,
      score: cholScore,
    },
    {
      label: 'Diabetes / Glucose',
      detail: patient.diabetes ? 'Known T2DM' : patient.fasting_glucose ? `FBG ${patient.fasting_glucose}` : 'Not flagged',
      score: dmScore,
    },
    { label: 'Smoking Status', detail: patient.smoker ? 'Active smoker' : 'Non-smoker', score: smokeScore },
    { label: 'Age & Weight', detail: `${patient.age} yrs • BMI ${patient.bmi.toFixed(1)}`, score: ageBmiScore },
  ];

  const barTone = (score: number) => {
    if (score >= 75) return 'bg-gradient-to-r from-rose-500 to-red-600';
    if (score >= 45) return 'bg-gradient-to-r from-amber-400 to-orange-500';
    return 'bg-gradient-to-r from-teal-400 to-emerald-500';
  };

  return (
    <div className="space-y-3">
      {factors.map((f) => (
        <div key={f.label}>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-800">{f.label}</span>
            <span className="font-clinical-mono text-[11px] text-slate-500">{f.detail}</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 shadow-inner">
            <div
              className={`h-full rounded-full transition-all duration-500 ${barTone(f.score)}`}
              style={{ width: `${Math.max(6, f.score)}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
};

interface RoleLockNoticeProps {
  requiredRole: ClinicianRole;
  actionLabel?: string;
  onSwitchRole: (role: ClinicianRole) => void;
  compact?: boolean;
}

export const RoleLockNotice: React.FC<RoleLockNoticeProps> = ({
  requiredRole,
  actionLabel,
  onSwitchRole,
  compact = false,
}) => {
  const prof = CLINICIANS[requiredRole];
  if (compact) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-600 shadow-2xs">
        <Lock className="h-3 w-3 text-slate-400 shrink-0" />
        <span className="font-medium">{prof.shortRole} only</span>
        <button
          type="button"
          onClick={() => onSwitchRole(requiredRole)}
          className="ml-1 rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-semibold text-white hover:bg-teal-700 transition-colors cursor-pointer"
        >
          Switch
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200/80 bg-gradient-to-r from-amber-50 to-orange-50/60 px-4 py-2.5 text-xs text-amber-950 shadow-xs">
      <div className="flex items-center gap-2">
        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
          <Lock className="h-3.5 w-3.5" />
        </span>
        <span>
          <strong>Read-only view:</strong> {actionLabel ?? 'This action'} requires{' '}
          <strong>{prof.title}</strong> ({prof.name}).
        </span>
      </div>
      <button
        type="button"
        onClick={() => onSwitchRole(requiredRole)}
        className="rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white shadow-sm hover:bg-teal-700 transition-colors cursor-pointer"
      >
        Switch to {prof.shortRole} →
      </button>
    </div>
  );
};

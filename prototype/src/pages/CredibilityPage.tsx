import React, { useMemo, useState } from 'react';
import { BarChart3, SlidersHorizontal } from 'lucide-react';
import credibilityMetrics from '../data/credibility_metrics.json';
import uciPatientScores from '../data/uci_patient_scores.json';

interface PatientScoreRow {
  id: string;
  age: number;
  sex: string;
  sbp: number;
  chol: number;
  actual_cad: number;
  actual_condition: string;
  cdss_cf: number;
  framingham_pct: number;
  cdss_class: string;
}

export const CredibilityPage: React.FC = () => {
  const optThreshold = credibilityMetrics.cohort_297_complete.optimal_youden_threshold;
  const [threshold, setThreshold] = useState<number>(optThreshold);
  const [puskesmasPrev, setPuskesmasPrev] = useState<number>(0.12);

  const scores = uciPatientScores as PatientScoreRow[];

  const liveMetrics = useMemo(() => {
    let a = 0, b = 0, c = 0, d = 0;
    for (const row of scores) {
      const pred = row.cdss_cf >= threshold ? 1 : 0;
      if (pred === 1 && row.actual_cad === 1) a++;
      else if (pred === 1 && row.actual_cad === 0) b++;
      else if (pred === 0 && row.actual_cad === 1) c++;
      else d++;
    }
    const n = a + b + c + d;
    const sens = a / (a + c || 1);
    const spec = d / (b + d || 1);
    const fnr = c / (a + c || 1);
    const fpr = b / (b + d || 1);
    const ppv = a / (a + b || 1);
    const npv = d / (c + d || 1);
    const fdr = b / (a + b || 1);
    const forVal = c / (c + d || 1);
    const acc = (a + d) / n;
    const misclass = (b + c) / n;
    const youden = sens + spec - 1;
    const lrPlus = fpr > 0 ? sens / fpr : Infinity;
    const lrMinus = spec > 0 ? fnr / spec : Infinity;
    const dor = Number.isFinite(lrPlus) && lrMinus > 0 ? lrPlus / lrMinus : Infinity;

    const p = puskesmasPrev;
    const adjPpv = (sens * p) / (sens * p + fpr * (1 - p) || 1);
    const adjNpv = (spec * (1 - p)) / (fnr * p + spec * (1 - p) || 1);

    return { a, b, c, d, n, sens, spec, fnr, fpr, ppv, npv, fdr, forVal, acc, misclass, youden, lrPlus, lrMinus, dor, adjPpv, adjNpv };
  }, [scores, threshold, puskesmasPrev]);

  const rocPts = credibilityMetrics.cohort_303_imputed.roc_curve_points;
  const kl = credibilityMetrics.multiple_diseases_kl_matrix_303;

  // Map ROC points to SVG coordinates (width=320, height=260, pad=36)
  const W = 320, H = 260, PAD = 34;
  const toX = (fpr: number) => PAD + fpr * (W - PAD * 2);
  const toY = (tpr: number) => H - PAD - tpr * (H - PAD * 2);
  const pathD = rocPts
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(pt.fpr).toFixed(1)} ${toY(pt.tpr).toFixed(1)}`)
    .join(' ');

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">CDSS Credibility &amp; ROC Validation Lab</h1>
          <p className="text-sm text-slate-600">
            Real UCI Cleveland validation (n=297 complete, AUC={credibilityMetrics.cohort_297_complete.roc_auc.toFixed(4)} | n=303 imputed, AUC=
            {credibilityMetrics.cohort_303_imputed.roc_auc.toFixed(4)}) following Lecture 19 &amp; 20
          </p>
        </div>
        <button
          onClick={() => setThreshold(optThreshold)}
          className="rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
        >
          Snap to Optimal Youden Cutoff ({optThreshold.toFixed(4)})
        </button>
      </div>

      {/* Interactive Threshold & Prevalence Controls */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm grid grid-cols-1 gap-6 md:grid-cols-2">
        <div>
          <div className="flex items-center justify-between text-sm font-semibold text-slate-800">
            <span className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-teal-600" /> CDSS Composite CF Threshold
            </span>
            <span className="font-mono text-teal-700 font-bold">CF &ge; {threshold.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={0.95}
            step={0.01}
            value={threshold}
            onChange={(e) => setThreshold(Number(e.target.value))}
            className="mt-3 w-full accent-teal-600 cursor-pointer"
          />
          <div className="mt-1 flex justify-between text-[11px] text-slate-500">
            <span>0.10 (High Sensitivity)</span>
            <span>Optimal: {optThreshold.toFixed(2)}</span>
            <span>0.95 (High Specificity)</span>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-sm font-semibold text-slate-800">
            <span>Indonesian Primary-Care Prevalence (Bayes Adjustment)</span>
            <span className="font-mono text-blue-700 font-bold">{(puskesmasPrev * 100).toFixed(0)}%</span>
          </div>
          <div className="mt-3 flex gap-2">
            {[0.12, 0.2, 0.46].map((p) => (
              <button
                key={p}
                onClick={() => setPuskesmasPrev(p)}
                className={`flex-1 rounded-lg border py-2 text-xs font-semibold cursor-pointer ${
                  Math.abs(puskesmasPrev - p) < 0.005
                    ? 'border-blue-600 bg-blue-50 text-blue-800'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {(p * 100).toFixed(0)}% {p === 0.46 ? '(UCI Raw)' : '(Puskesmas)'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live 2x2 Matrix + ROC SVG + Full Lecture Metrics */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* 2x2 Matrix */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-800 mb-3">
            2&times;2 Confusion Matrix (n={liveMetrics.n})
          </h2>
          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="rounded-lg bg-teal-700 p-4 text-white">
              <div className="text-xs opacity-80">A (True Positive)</div>
              <div className="text-2xl font-extrabold">{liveMetrics.a}</div>
            </div>
            <div className="rounded-lg bg-amber-100 p-4 text-amber-950 border border-amber-200">
              <div className="text-xs opacity-80">B (False Positive)</div>
              <div className="text-2xl font-extrabold">{liveMetrics.b}</div>
            </div>
            <div className="rounded-lg bg-red-100 p-4 text-red-950 border border-red-200">
              <div className="text-xs opacity-80">C (False Negative)</div>
              <div className="text-2xl font-extrabold">{liveMetrics.c}</div>
            </div>
            <div className="rounded-lg bg-slate-800 p-4 text-white">
              <div className="text-xs opacity-80">D (True Negative)</div>
              <div className="text-2xl font-extrabold">{liveMetrics.d}</div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded bg-slate-50 p-2">
              <span className="text-slate-500">Adjusted PPV ({(puskesmasPrev * 100).toFixed(0)}%):</span>
              <div className="font-bold text-slate-900">{(liveMetrics.adjPpv * 100).toFixed(2)}%</div>
            </div>
            <div className="rounded bg-slate-50 p-2">
              <span className="text-slate-500">Adjusted NPV ({(puskesmasPrev * 100).toFixed(0)}%):</span>
              <div className="font-bold text-slate-900">{(liveMetrics.adjNpv * 100).toFixed(2)}%</div>
            </div>
          </div>
        </div>

        {/* Interactive ROC Curve */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col items-center">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-800 self-start mb-2">
            ROC Curve (n=303 AUC = {credibilityMetrics.cohort_303_imputed.roc_auc.toFixed(4)})
          </h2>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[340px]">
            <line x1={PAD} y1={H - PAD} x2={W - PAD} y2={H - PAD} stroke="#cbd5e1" strokeWidth="1.5" />
            <line x1={PAD} y1={PAD} x2={PAD} y2={H - PAD} stroke="#cbd5e1" strokeWidth="1.5" />
            <line x1={PAD} y1={H - PAD} x2={W - PAD} y2={PAD} stroke="#94a3b8" strokeDasharray="4 4" strokeWidth="1.2" />
            <path d={pathD} fill="none" stroke="#0d9488" strokeWidth="2.5" />
            <circle cx={toX(liveMetrics.fpr)} cy={toY(liveMetrics.sens)} r="5.5" fill="#dc2626" stroke="white" strokeWidth="1.5" />
            <text x={W / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="#475569" fontWeight="bold">
              FPR (1 − Specificity)
            </text>
            <text x={12} y={H / 2} textAnchor="middle" fontSize="10" fill="#475569" fontWeight="bold" transform={`rotate(-90 12 ${H / 2})`}>
              TPR (Sensitivity)
            </text>
          </svg>
        </div>

        {/* Complete Lecture 19&20 KPI Table */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-800 mb-3 flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-teal-600" /> Lecture 19 &amp; 20 Metrics
          </h2>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
            {[
              ['Sensitivity (TPR)', `${(liveMetrics.sens * 100).toFixed(2)}%`],
              ['Specificity (TNR)', `${(liveMetrics.spec * 100).toFixed(2)}%`],
              ['Miss Rate (FNR)', `${(liveMetrics.fnr * 100).toFixed(2)}%`],
              ['Fall-out (FPR)', `${(liveMetrics.fpr * 100).toFixed(2)}%`],
              ['Precision (PPV)', `${(liveMetrics.ppv * 100).toFixed(2)}%`],
              ['NPV', `${(liveMetrics.npv * 100).toFixed(2)}%`],
              ['FDR (1−PPV)', `${(liveMetrics.fdr * 100).toFixed(2)}%`],
              ['FOR (1−NPV)', `${(liveMetrics.forVal * 100).toFixed(2)}%`],
              ['Accuracy', `${(liveMetrics.acc * 100).toFixed(2)}%`],
              ['Misclassification', `${(liveMetrics.misclass * 100).toFixed(2)}%`],
              ['Youden Index (J)', liveMetrics.youden.toFixed(4)],
              ['LR+ / LR−', `${Number.isFinite(liveMetrics.lrPlus) ? liveMetrics.lrPlus.toFixed(2) : '∞'} / ${Number.isFinite(liveMetrics.lrMinus) ? liveMetrics.lrMinus.toFixed(2) : '∞'}`],
              ['DOR (LR+/LR−)', Number.isFinite(liveMetrics.dor) ? liveMetrics.dor.toFixed(2) : '∞'],
              ['UCI Complete AUC', credibilityMetrics.cohort_297_complete.roc_auc.toFixed(4)],
            ].map(([label, val]) => (
              <div key={label} className="flex justify-between border-b border-slate-100 py-1">
                <span className="text-slate-600">{label}</span>
                <span className="font-mono font-bold text-slate-900">{val}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 5x6 KxL Confusion Matrix */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between mb-3">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-800">
            Multiple Diseases K&times;L Confusion Matrix (5 CDSS Diagnoses &times; 6 Actual Conditions, n={kl.total_n})
          </h2>
          <span className="text-xs font-semibold text-teal-800">
            5-Class Modeled Acc: {(kl.accuracy_modeled_5_classes * 100).toFixed(1)}% • Open-World All-6 Acc:{' '}
            {(kl.accuracy_all_6_conditions * 100).toFixed(1)}%
          </span>
        </div>
        <table className="min-w-full text-xs border-collapse">
          <thead>
            <tr className="bg-slate-100 text-slate-700">
              <th className="border border-slate-200 px-3 py-2 text-left">CDSS Predicted (K=5) \ Actual (L=6)</th>
              {kl.cols_actual_conditions.map((col) => (
                <th key={col} className="border border-slate-200 px-3 py-2 text-center">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {kl.rows_cdss_diagnoses.map((rowName, rIdx) => (
              <tr key={rowName}>
                <td className="border border-slate-200 bg-slate-50 px-3 py-2 font-semibold text-slate-900">{rowName}</td>
                {kl.matrix_counts[rIdx].map((cnt, cIdx) => (
                  <td
                    key={cIdx}
                    className={`border border-slate-200 px-3 py-2 text-center font-mono ${
                      rIdx === cIdx ? 'bg-teal-50 font-bold text-teal-900' : cnt > 0 ? 'bg-amber-50/40 text-slate-800' : 'text-slate-400'
                    }`}
                  >
                    {cnt}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

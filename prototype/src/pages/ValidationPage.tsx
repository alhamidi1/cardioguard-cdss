import React, { useMemo, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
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

export const ValidationPage: React.FC = () => {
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

  const W = 320, H = 250, PAD = 34;
  const toX = (fpr: number) => PAD + fpr * (W - PAD * 2);
  const toY = (tpr: number) => H - PAD - tpr * (H - PAD * 2);
  const pathD = rocPts
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(pt.fpr).toFixed(1)} ${toY(pt.tpr).toFixed(1)}`)
    .join(' ');

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Model Validation</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Internal credibility testing on UCI Cleveland (<span className="font-clinical-mono">n=297</span> complete AUC{' '}
            <span className="font-clinical-mono">{credibilityMetrics.cohort_297_complete.roc_auc.toFixed(4)}</span> &bull;{' '}
            <span className="font-clinical-mono">n=303</span> imputed AUC{' '}
            <span className="font-clinical-mono">{credibilityMetrics.cohort_303_imputed.roc_auc.toFixed(4)}</span>)
          </p>
        </div>
        <button
          onClick={() => setThreshold(optThreshold)}
          className="rounded-md border border-teal-700 bg-white px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50 cursor-pointer"
        >
          Reset to Optimal Cutoff ({optThreshold.toFixed(4)})
        </button>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-white p-4 md:grid-cols-2">
        <div>
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
            <span className="inline-flex items-center gap-1.5">
              <SlidersHorizontal className="h-3.5 w-3.5 text-teal-700" /> Classification Threshold (CF)
            </span>
            <span className="font-clinical-mono text-teal-800">CF ≥ {threshold.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={0.95}
            step={0.01}
            value={threshold}
            onChange={(e) => setThreshold(Number(e.target.value))}
            className="mt-2.5 w-full accent-teal-700 cursor-pointer"
          />
          <div className="mt-1 flex justify-between text-[10px] text-slate-400 font-clinical-mono">
            <span>0.10 (higher sensitivity)</span>
            <span>optimal {optThreshold.toFixed(2)}</span>
            <span>0.95 (higher specificity)</span>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
            <span>Clinic Prevalence Assumption (Bayes)</span>
            <span className="font-clinical-mono text-slate-900">{(puskesmasPrev * 100).toFixed(0)}%</span>
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {[0.12, 0.2, 0.46].map((p) => (
              <button
                key={p}
                onClick={() => setPuskesmasPrev(p)}
                className={`rounded-md border py-1.5 text-xs font-medium cursor-pointer ${
                  Math.abs(puskesmasPrev - p) < 0.005
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {(p * 100).toFixed(0)}% {p === 0.46 ? 'UCI' : 'Clinic'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 2x2 + ROC + Metrics Table */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-700">
            2×2 Matrix (n={liveMetrics.n})
          </h2>
          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="rounded-md border border-teal-200 bg-teal-50 p-3.5">
              <div className="text-[10px] font-medium text-teal-800">TP (A)</div>
              <div className="font-clinical-mono text-2xl font-semibold text-teal-950">{liveMetrics.a}</div>
            </div>
            <div className="rounded-md border border-amber-200 bg-amber-50 p-3.5">
              <div className="text-[10px] font-medium text-amber-800">FP (B)</div>
              <div className="font-clinical-mono text-2xl font-semibold text-amber-950">{liveMetrics.b}</div>
            </div>
            <div className="rounded-md border border-red-200 bg-red-50 p-3.5">
              <div className="text-[10px] font-medium text-red-800">FN (C)</div>
              <div className="font-clinical-mono text-2xl font-semibold text-red-950">{liveMetrics.c}</div>
            </div>
            <div className="rounded-md border border-slate-200 bg-slate-100 p-3.5">
              <div className="text-[10px] font-medium text-slate-600">TN (D)</div>
              <div className="font-clinical-mono text-2xl font-semibold text-slate-900">{liveMetrics.d}</div>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs">
            <div>
              <div className="text-[10px] text-slate-500">Adjusted PPV ({(puskesmasPrev * 100).toFixed(0)}%)</div>
              <div className="font-clinical-mono font-semibold text-slate-900">{(liveMetrics.adjPpv * 100).toFixed(2)}%</div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Adjusted NPV ({(puskesmasPrev * 100).toFixed(0)}%)</div>
              <div className="font-clinical-mono font-semibold text-slate-900">{(liveMetrics.adjNpv * 100).toFixed(2)}%</div>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4 flex flex-col">
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-700">
            ROC Curve (AUC {credibilityMetrics.cohort_303_imputed.roc_auc.toFixed(4)})
          </h2>
          <div className="flex flex-1 items-center justify-center">
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[320px]">
              <line x1={PAD} y1={H - PAD} x2={W - PAD} y2={H - PAD} stroke="#cbd5e1" strokeWidth="1.2" />
              <line x1={PAD} y1={PAD} x2={PAD} y2={H - PAD} stroke="#cbd5e1" strokeWidth="1.2" />
              <line x1={PAD} y1={H - PAD} x2={W - PAD} y2={PAD} stroke="#94a3b8" strokeDasharray="4 4" strokeWidth="1" />
              <path d={pathD} fill="none" stroke="#0f766e" strokeWidth="2" />
              <circle cx={toX(liveMetrics.fpr)} cy={toY(liveMetrics.sens)} r="5" fill="#dc2626" stroke="white" strokeWidth="1.5" />
              <text x={W / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="#64748b">
                FPR (1 − Specificity)
              </text>
              <text x={12} y={H / 2} textAnchor="middle" fontSize="10" fill="#64748b" transform={`rotate(-90 12 ${H / 2})`}>
                TPR (Sensitivity)
              </text>
            </svg>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-700">
            Diagnostic Metrics
          </h2>
          <div className="divide-y divide-slate-100 text-xs">
            {[
              ['Sensitivity (TPR)', `${(liveMetrics.sens * 100).toFixed(2)}%`],
              ['Specificity (TNR)', `${(liveMetrics.spec * 100).toFixed(2)}%`],
              ['Precision (PPV)', `${(liveMetrics.ppv * 100).toFixed(2)}%`],
              ['NPV', `${(liveMetrics.npv * 100).toFixed(2)}%`],
              ['Miss Rate (FNR)', `${(liveMetrics.fnr * 100).toFixed(2)}%`],
              ['False Alarm (FPR)', `${(liveMetrics.fpr * 100).toFixed(2)}%`],
              ['Accuracy', `${(liveMetrics.acc * 100).toFixed(2)}%`],
              ['Youden Index (J)', liveMetrics.youden.toFixed(4)],
              ['LR+ / LR−', `${Number.isFinite(liveMetrics.lrPlus) ? liveMetrics.lrPlus.toFixed(2) : '∞'} / ${Number.isFinite(liveMetrics.lrMinus) ? liveMetrics.lrMinus.toFixed(2) : '∞'}`],
              ['Diagnostic Odds Ratio', Number.isFinite(liveMetrics.dor) ? liveMetrics.dor.toFixed(2) : '∞'],
            ].map(([label, val]) => (
              <div key={label} className="flex items-center justify-between py-1.5">
                <span className="text-slate-600">{label}</span>
                <span className="font-clinical-mono font-semibold text-slate-900">{val}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* KxL Matrix */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
        <div className="flex flex-col gap-1 border-b border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
            Multi-Disease K×L Matrix (n={kl.total_n})
          </h2>
          <span className="text-xs text-slate-600 font-clinical-mono">
            5-Class: {(kl.accuracy_modeled_5_classes * 100).toFixed(1)}% &bull; All-6 (incl. R):{' '}
            {(kl.accuracy_all_6_conditions * 100).toFixed(1)}%
          </span>
        </div>
        <table className="min-w-full text-xs">
          <thead>
            <tr className="bg-slate-50 text-[11px] font-semibold text-slate-600">
              <th className="border-b border-r border-slate-200 px-3 py-2 text-left">Predicted \ Actual</th>
              {kl.cols_actual_conditions.map((col) => (
                <th key={col} className="border-b border-slate-200 px-3 py-2 text-center">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {kl.rows_cdss_diagnoses.map((rowName, rIdx) => (
              <tr key={rowName}>
                <td className="border-r border-slate-200 bg-slate-50/70 px-3 py-2 font-medium text-slate-900 whitespace-nowrap">
                  {rowName}
                </td>
                {kl.matrix_counts[rIdx].map((cnt, cIdx) => (
                  <td
                    key={cIdx}
                    className={`font-clinical-mono px-3 py-2 text-center ${
                      rIdx === cIdx
                        ? 'bg-teal-50 font-semibold text-teal-900'
                        : cnt > 0
                        ? 'text-slate-800'
                        : 'text-slate-300'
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

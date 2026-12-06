import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, ClipboardCheck } from 'lucide-react';

const SUS_ITEMS = [
  'I think that I would like to use CardioGuard CDSS frequently in primary-care consultations.',
  'I found the CardioGuard CDSS interface unnecessarily complex.',
  'I thought the CardioGuard CDSS workflow was easy to use.',
  'I think that I would need the support of a technical person to be able to use this CDSS.',
  'I found the Framingham score, rule traces, and ICD-10 coding well integrated.',
  'I thought there was too much inconsistency in the clinical recommendations.',
  'I would imagine that most Puskesmas doctors and nurses would learn to use this system very quickly.',
  'I found the CDSS form cumbersome to use during patient triage.',
  'I felt very confident interpreting the risk tier and explanation trace.',
  'I needed to learn a lot of things before I could get going with CardioGuard CDSS.',
];

interface EvaluationLog {
  respondent: string;
  role: string;
  score: number;
}

export const SusPage: React.FC = () => {
  const [answers, setAnswers] = useState<number[]>([5, 1, 5, 1, 5, 2, 5, 1, 4, 2]);
  const [respondent, setRespondent] = useState('dr. Ratna Sari');
  const [role, setRole] = useState('Puskesmas General Practitioner');
  const [logs, setLogs] = useState<EvaluationLog[]>([
    { respondent: 'dr. Hendra Wijaya', role: 'Puskesmas GP (Sleman)', score: 87.5 },
    { respondent: 'Ns. Dewi Lestari, S.Kep', role: 'Posbindu Triage Nurse', score: 82.5 },
  ]);

  const susScore = useMemo(() => {
    let total = 0;
    answers.forEach((val, idx) => {
      // Odd items (0-indexed even): val - 1; Even items (0-indexed odd): 5 - val
      total += idx % 2 === 0 ? val - 1 : 5 - val;
    });
    return total * 2.5;
  }, [answers]);

  const grade =
    susScore >= 80.3 ? 'Grade A (Excellent)' : susScore >= 68 ? 'Grade B/C (Good — Above Average)' : 'Needs Improvement (<68)';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLogs([{ respondent, role, score: susScore }, ...logs]);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">External Testing — System Usability Scale (SUS)</h1>
        <p className="text-sm text-slate-600">
          Standardized 10-item Brooke (1996) SUS clinician evaluation for Puskesmas usability &amp; acceptability testing.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form onSubmit={handleSubmit} className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pb-2 border-b border-slate-100">
            <label className="block text-xs font-semibold text-slate-700">
              Clinician / Evaluator Name
              <input
                type="text"
                value={respondent}
                onChange={(e) => setRespondent(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Clinical Role
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
          </div>

          <div className="space-y-3">
            {SUS_ITEMS.map((text, idx) => (
              <div key={idx} className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                <div className="text-sm font-medium text-slate-800">
                  <span className="font-bold text-teal-700 mr-1.5">Q{idx + 1}.</span>
                  {text}
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>Strongly Disagree (1)</span>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((rating) => (
                      <button
                        type="button"
                        key={rating}
                        onClick={() => {
                          const next = [...answers];
                          next[idx] = rating;
                          setAnswers(next);
                        }}
                        className={`h-8 w-8 rounded-full font-bold border cursor-pointer ${
                          answers[idx] === rating
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {rating}
                      </button>
                    ))}
                  </div>
                  <span>Strongly Agree (5)</span>
                </div>
              </div>
            ))}
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
          >
            <ClipboardCheck className="h-4 w-4 text-teal-400" /> Record Clinician SUS Evaluation
          </button>
        </form>

        <div className="space-y-4">
          <div className="rounded-xl border border-teal-200 bg-teal-900 p-5 text-white shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-teal-300">Live SUS Score</span>
              <Award className="h-5 w-5 text-amber-300" />
            </div>
            <div className="mt-2 text-4xl font-extrabold">{susScore.toFixed(1)} <span className="text-lg font-normal text-teal-200">/ 100</span></div>
            <div className="mt-1 text-sm font-semibold text-amber-200">{grade}</div>
            <p className="mt-3 text-xs text-teal-100 leading-relaxed">
              Industry benchmark average SUS = 68.0. Formula: 2.5 &times; [&Sigma;(Odd&minus;1) + &Sigma;(5&minus;Even)].
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-bold text-slate-800">Recorded Pilot Evaluations</h2>
            <div className="space-y-2">
              {logs.map((l, i) => (
                <div key={i} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
                  <div>
                    <div className="font-bold text-slate-900 flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> {l.respondent}
                    </div>
                    <div className="text-slate-500">{l.role}</div>
                  </div>
                  <span className="font-mono text-sm font-bold text-teal-700">{l.score.toFixed(1)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

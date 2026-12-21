import React, { useEffect, useMemo, useState } from 'react';
import { ClipboardCheck, Trash2 } from 'lucide-react';

const SUS_ITEMS = [
  'I would like to use this system frequently during primary-care consultations.',
  'I found the interface unnecessarily complex.',
  'I thought the system was easy to use.',
  'I would need technical support to use this system.',
  'The risk score, rules, and ICD-10 codes were well integrated.',
  'There was too much inconsistency in the recommendations.',
  'Most clinic doctors and nurses would learn this quickly.',
  'The intake form felt slow or difficult to use during triage.',
  'I felt confident reading the risk level and rule explanations.',
  'I had to learn too many things before getting started.',
];

interface EvaluationRecord {
  id: string;
  respondent: string;
  role: string;
  score: number;
  recordedAt: string;
}

const SUS_STORAGE_KEY = 'cardioguard_sus_records_v1';

function loadRecords(): EvaluationRecord[] {
  try {
    const raw = window.localStorage.getItem(SUS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as EvaluationRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const UsabilityPage: React.FC = () => {
  const [answers, setAnswers] = useState<number[]>([3, 3, 3, 3, 3, 3, 3, 3, 3, 3]);
  const [respondent, setRespondent] = useState('');
  const [role, setRole] = useState('General Practitioner');
  const [records, setRecords] = useState<EvaluationRecord[]>(() => loadRecords());

  useEffect(() => {
    try {
      window.localStorage.setItem(SUS_STORAGE_KEY, JSON.stringify(records));
    } catch {
      // Ignore storage quota errors
    }
  }, [records]);

  const susScore = useMemo(() => {
    let total = 0;
    answers.forEach((val, idx) => {
      total += idx % 2 === 0 ? val - 1 : 5 - val;
    });
    return total * 2.5;
  }, [answers]);

  const meanScore = useMemo(() => {
    if (records.length === 0) return null;
    return records.reduce((acc, r) => acc + r.score, 0) / records.length;
  }, [records]);

  const gradeLabel =
    susScore >= 80.3 ? 'Excellent (≥80.3)' : susScore >= 68 ? 'Above Average (≥68)' : 'Below Benchmark (<68)';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = respondent.trim();
    if (!cleanName) return;
    const now = new Date();
    const entry: EvaluationRecord = {
      id: `${Date.now()}`,
      respondent: cleanName,
      role,
      score: susScore,
      recordedAt: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setRecords((prev) => [entry, ...prev]);
    setRespondent('');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">Usability Survey (SUS)</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Standard 10-item System Usability Scale (Brooke, 1996) for recording real clinician feedback.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 lg:col-span-8"
        >
          <div className="grid grid-cols-1 gap-3 border-b border-slate-100 pb-4 sm:grid-cols-2">
            <label className="block text-xs font-medium text-slate-700">
              Evaluator Name *
              <input
                required
                value={respondent}
                onChange={(e) => setRespondent(e.target.value)}
                placeholder="Enter name or initials"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              Role
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              >
                <option>General Practitioner</option>
                <option>Puskesmas Nurse</option>
                <option>Clinical Pharmacist</option>
                <option>Cardiologist (SpJP)</option>
                <option>Medical Records Staff</option>
              </select>
            </label>
          </div>

          <div className="divide-y divide-slate-100">
            {SUS_ITEMS.map((text, idx) => (
              <div key={idx} className="py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-xs text-slate-800 pr-4">
                  <span className="font-clinical-mono font-semibold text-teal-800 mr-2">Q{idx + 1}.</span>
                  {text}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {[1, 2, 3, 4, 5].map((rating) => (
                    <button
                      type="button"
                      key={rating}
                      onClick={() => {
                        const next = [...answers];
                        next[idx] = rating;
                        setAnswers(next);
                      }}
                      className={`font-clinical-mono h-7 w-7 rounded border text-xs font-semibold cursor-pointer ${
                        answers[idx] === rating
                          ? 'border-teal-700 bg-teal-700 text-white'
                          : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {rating}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <span className="text-[11px] text-slate-500">1 = Strongly Disagree &bull; 5 = Strongly Agree</span>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
            >
              <ClipboardCheck className="h-3.5 w-3.5" /> Record Evaluation
            </button>
          </div>
        </form>

        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Current Draft SUS Score
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="font-clinical-mono text-3xl font-semibold text-slate-900">{susScore.toFixed(1)}</span>
              <span className="text-xs text-slate-400">/ 100</span>
            </div>
            <div
              className={`mt-1 text-xs font-medium ${
                susScore >= 80.3 ? 'text-emerald-700' : susScore >= 68 ? 'text-teal-800' : 'text-amber-700'
              }`}
            >
              {gradeLabel}
            </div>
            <p className="mt-2.5 border-t border-slate-100 pt-2.5 text-[11px] leading-relaxed text-slate-500">
              Industry average is <span className="font-clinical-mono">68.0</span>. Target acceptance score for clinic deployment is <span className="font-clinical-mono">≥ 75.0</span>.
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                Recorded Sessions ({records.length})
              </h2>
              {meanScore !== null && (
                <span className="font-clinical-mono text-xs font-semibold text-teal-800">
                  Avg {meanScore.toFixed(1)}
                </span>
              )}
            </div>

            {records.length === 0 ? (
              <div className="rounded-md border border-dashed border-slate-200 bg-slate-50 px-3 py-5 text-center text-xs text-slate-500">
                No evaluations recorded yet. Submit the form after a clinician or tester tries the prototype.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {records.map((r) => (
                  <div key={r.id} className="flex items-center justify-between py-2 text-xs">
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-slate-900">{r.respondent}</div>
                      <div className="text-[11px] text-slate-500">
                        {r.role} &bull; <span className="font-clinical-mono">{r.recordedAt}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-clinical-mono font-semibold text-teal-800">{r.score.toFixed(1)}</span>
                      <button
                        onClick={() => setRecords((prev) => prev.filter((item) => item.id !== r.id))}
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600 cursor-pointer"
                        aria-label="Remove evaluation"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, Pill } from 'lucide-react';
import { runForwardChaining } from '../engine/cdss';
import { ClinicVisit, getPatientInitials } from '../data/clinicStore';
import { deriveRecommendedMedications } from '../utils/clinicalActions';

interface PharmacyQueuePageProps {
  visits: ClinicVisit[];
  onDispense: (patientId: string) => void;
  onOpenChart: (patientId: string, tab?: string) => void;
}

export const PharmacyQueuePage: React.FC<PharmacyQueuePageProps> = ({
  visits,
  onDispense,
  onOpenChart,
}) => {
  const [checks, setChecks] = useState<Record<string, { allergy: boolean; dose: boolean }>>({});

  const rows = useMemo(
    () =>
      visits
        .map((visit) => {
          const fc = runForwardChaining(visit.facts);
          const recs = deriveRecommendedMedications(fc);
          const totalOrders = recs.length + visit.customMedOrders.length;
          return { visit, fc, recs, totalOrders };
        })
        .filter((r) => r.totalOrders > 0 || r.visit.pharmacyStatus !== 'None'),
    [visits]
  );

  const pendingCount = rows.filter((r) => r.visit.pharmacyStatus === 'Pending Dispense').length;
  const dispensedCount = rows.filter((r) => r.visit.pharmacyStatus === 'Dispensed').length;

  const getCheck = (id: string) => checks[id] ?? { allergy: false, dose: false };
  const toggleCheck = (id: string, field: 'allergy' | 'dose') => {
    setChecks((prev) => {
      const cur = prev[id] ?? { allergy: false, dose: false };
      return { ...prev, [id]: { ...cur, [field]: !cur[field] } };
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Pharmacy &amp; e-Prescribing Queue</h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Verify drug orders, review patient allergy alerts, and record medication dispensing.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200">
          <div className="bg-white px-4 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Pending Dispense</div>
            <div className="font-clinical-mono mt-0.5 text-xl font-semibold text-amber-700">{pendingCount}</div>
          </div>
          <div className="bg-white px-4 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Dispensed Today</div>
            <div className="font-clinical-mono mt-0.5 text-xl font-semibold text-emerald-700">{dispensedCount}</div>
          </div>
          <div className="bg-white px-4 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">With Med Orders</div>
            <div className="font-clinical-mono mt-0.5 text-xl font-semibold text-slate-900">{rows.length}</div>
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
          No medication orders in today&apos;s pharmacy queue.
        </div>
      ) : (
        <div className="space-y-4">
          {rows.map(({ visit, recs }) => {
            const id = visit.facts.patient_id;
            const dispensed = visit.pharmacyStatus === 'Dispensed';
            const hasAllergy = !visit.allergies.every((a) => a.toLowerCase().includes('no known'));
            const c = getCheck(id);

            return (
              <section key={id} className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-teal-50 border border-teal-200 text-xs font-bold text-[#005d5d]">
                      {getPatientInitials(visit.displayName)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm text-slate-900">{visit.displayName}</span>
                        <span className="font-clinical-mono text-[11px] text-slate-500">{id}</span>
                        <span
                          className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${
                            dispensed
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : visit.pharmacyStatus === 'Pending Dispense'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}
                        >
                          {dispensed
                            ? `Dispensed${visit.dispensedAt ? ` • ${visit.dispensedAt}` : ''}`
                            : visit.pharmacyStatus === 'Pending Dispense'
                            ? 'Pending Dispense'
                            : 'CDSS Suggested'}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        BP <span className="font-clinical-mono font-medium text-slate-700">{visit.facts.sbp}/{visit.facts.dbp}</span> &bull; Ordered by{' '}
                        <span className="text-slate-700">{visit.signedBy ?? 'Awaiting GP signature'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenChart(id, 'meds')}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Open Chart <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDispense(id)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                        dispensed
                          ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          : 'bg-[#005d5d] text-white hover:bg-[#004b4d]'
                      }`}
                    >
                      {dispensed ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Pill className="h-3.5 w-3.5" />}
                      {dispensed ? 'Dispensed' : 'Dispense Medication'}
                    </button>
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  {/* Allergy Alert Bar */}
                  <div
                    className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs ${
                      hasAllergy
                        ? 'border-red-200 bg-red-50 text-red-900 font-medium'
                        : 'border-slate-200 bg-slate-50 text-slate-600'
                    }`}
                  >
                    {hasAllergy && <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-600" />}
                    <span>
                      Allergies: <strong>{visit.allergies.join(', ')}</strong>
                    </span>
                  </div>

                  {/* Regimen Table */}
                  <div className="overflow-x-auto rounded-md border border-slate-200">
                    <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
                      <thead>
                        <tr className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          <th className="py-2 pl-3.5 pr-3">Medication</th>
                          <th className="px-3 py-2">Dose &amp; Frequency</th>
                          <th className="px-3 py-2">Indication</th>
                          <th className="py-2 pl-3 pr-3.5">Source</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {recs.map((m) => (
                          <tr key={m.id}>
                            <td className="py-2.5 pl-3.5 pr-3 font-semibold text-slate-900">{m.drug}</td>
                            <td className="px-3 py-2.5 text-slate-700">
                              {m.dosage} &bull; {m.frequency} ({m.duration})
                            </td>
                            <td className="px-3 py-2.5 text-slate-600">{m.indication}</td>
                            <td className="font-clinical-mono py-2.5 pl-3 pr-3.5 text-[10px] text-teal-800">
                              {m.sourceRules.join(', ')}
                            </td>
                          </tr>
                        ))}
                        {visit.customMedOrders.map((cm) => (
                          <tr key={cm.id}>
                            <td className="py-2.5 pl-3.5 pr-3 font-semibold text-slate-900">{cm.drug}</td>
                            <td className="px-3 py-2.5 text-slate-700">
                              {cm.dosage} &bull; {cm.frequency}
                            </td>
                            <td className="px-3 py-2.5 text-slate-600">{cm.indication || 'Custom order'}</td>
                            <td className="font-clinical-mono py-2.5 pl-3 pr-3.5 text-[10px] text-slate-500">
                              {cm.orderedBy}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Verification Checkboxes */}
                  {!dispensed && (
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-700">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={c.allergy}
                          onChange={() => toggleCheck(id, 'allergy')}
                          className="h-4 w-4 rounded border-slate-300 accent-[#005d5d]"
                        />
                        Allergies &amp; drug interactions checked
                      </label>
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={c.dose}
                          onChange={() => toggleCheck(id, 'dose')}
                          className="h-4 w-4 rounded border-slate-300 accent-[#005d5d]"
                        />
                        Dosage &amp; daily adherence counseling completed
                      </label>
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};

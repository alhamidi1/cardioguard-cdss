import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, ClipboardList, Pill } from 'lucide-react';
import { runForwardChaining } from '../engine/cdss';
import { ClinicVisit, ClinicianProfile, ClinicianRole, getPatientInitials } from '../data/clinicStore';
import { deriveRecommendedMedications } from '../utils/clinicalActions';
import { RoleLockNotice } from '../components/ClinicalVisuals';

interface PharmacyQueuePageProps {
  visits: ClinicVisit[];
  activeClinician: ClinicianProfile;
  onDispense: (patientId: string) => void;
  onOpenChart: (patientId: string, tab?: string) => void;
  onSwitchRole: (role: ClinicianRole) => void;
}

export const PharmacyQueuePage: React.FC<PharmacyQueuePageProps> = ({
  visits,
  activeClinician,
  onDispense,
  onOpenChart,
  onSwitchRole,
}) => {
  const [checks, setChecks] = useState<Record<string, { allergy: boolean; dose: boolean }>>({});
  const canDispense = activeClinician.permissions.canDispense;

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
    if (!canDispense) return;
    setChecks((prev) => {
      const cur = prev[id] ?? { allergy: false, dose: false };
      return { ...prev, [id]: { ...cur, [field]: !cur[field] } };
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Pharmacy &amp; e-Prescribing Queue</h1>
        <p className="mt-1 text-xs text-slate-500">
          Verify drug orders, review patient allergy alerts, and record medication dispensing.
        </p>
      </div>

      {!canDispense && (
        <RoleLockNotice
          requiredRole="pharmacist"
          actionLabel="Verifying and dispensing medications"
          onSwitchRole={onSwitchRole}
        />
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="bento-card flex items-center justify-between p-5">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Pending Dispense</div>
            <div className="font-clinical-mono mt-1 text-3xl font-bold text-amber-600">{pendingCount}</div>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-100 bg-amber-50">
            <Pill className="h-5 w-5 text-amber-600" />
          </div>
        </div>
        <div className="bento-card flex items-center justify-between p-5">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Dispensed Today</div>
            <div className="font-clinical-mono mt-1 text-3xl font-bold text-emerald-600">{dispensedCount}</div>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-100 bg-emerald-50">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          </div>
        </div>
        <div className="bento-card flex items-center justify-between p-5">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">With Med Orders</div>
            <div className="font-clinical-mono mt-1 text-3xl font-bold text-slate-900">{rows.length}</div>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50">
            <ClipboardList className="h-5 w-5 text-slate-600" />
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="bento-card p-12 text-center text-sm text-slate-500">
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
              <section key={id} className="bento-card overflow-hidden">
                <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-xs font-bold text-white shadow-sm">
                      {getPatientInitials(visit.displayName)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-slate-900">{visit.displayName}</span>
                        <span className="font-clinical-mono text-[11px] text-slate-500">{id}</span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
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

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenChart(id, 'meds')}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Open Chart <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    {canDispense ? (
                      <button
                        type="button"
                        onClick={() => onDispense(id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-semibold shadow-sm cursor-pointer ${
                          dispensed
                            ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            : 'bg-gradient-to-r from-amber-500 to-orange-600 text-white hover:from-amber-600 hover:to-orange-700'
                        }`}
                      >
                        {dispensed ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Pill className="h-3.5 w-3.5" />}
                        {dispensed ? 'Dispensed' : 'Dispense Medication'}
                      </button>
                    ) : (
                      <RoleLockNotice requiredRole="pharmacist" onSwitchRole={onSwitchRole} compact />
                    )}
                  </div>
                </div>

                <div className="space-y-4 p-5">
                  <div
                    className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                      hasAllergy
                        ? 'border-rose-200 bg-gradient-to-r from-rose-50 to-red-50/70 text-rose-900 font-medium'
                        : 'border-slate-200 bg-slate-50/70 text-slate-600'
                    }`}
                  >
                    {hasAllergy && <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />}
                    <span>
                      Allergies: <strong>{visit.allergies.join(', ')}</strong>
                    </span>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-slate-200/90">
                    <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
                      <thead>
                        <tr className="bg-slate-50/90 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          <th className="py-2.5 pl-4 pr-3">Medication</th>
                          <th className="px-3 py-2.5">Dose &amp; Frequency</th>
                          <th className="px-3 py-2.5">Indication</th>
                          <th className="py-2.5 pl-3 pr-4">Source</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {recs.map((m) => (
                          <tr key={m.id}>
                            <td className="py-3 pl-4 pr-3 font-semibold text-slate-900">{m.drug}</td>
                            <td className="px-3 py-3 text-slate-700">
                              {m.dosage} &bull; {m.frequency} ({m.duration})
                            </td>
                            <td className="px-3 py-3 text-slate-600">{m.indication}</td>
                            <td className="font-clinical-mono py-3 pl-3 pr-4 text-[10px] font-semibold text-teal-700">
                              {m.sourceRules.join(', ')}
                            </td>
                          </tr>
                        ))}
                        {visit.customMedOrders.map((cm) => (
                          <tr key={cm.id}>
                            <td className="py-3 pl-4 pr-3 font-semibold text-slate-900">{cm.drug}</td>
                            <td className="px-3 py-3 text-slate-700">
                              {cm.dosage} &bull; {cm.frequency}
                            </td>
                            <td className="px-3 py-3 text-slate-600">{cm.indication || 'Custom order'}</td>
                            <td className="font-clinical-mono py-3 pl-3 pr-4 text-[10px] text-slate-500">
                              {cm.orderedBy}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {!dispensed && (
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-700">
                      <label className={`inline-flex items-center gap-2 ${canDispense ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'}`}>
                        <input
                          type="checkbox"
                          disabled={!canDispense}
                          checked={c.allergy}
                          onChange={() => toggleCheck(id, 'allergy')}
                          className="h-4 w-4 rounded border-slate-300 accent-teal-600"
                        />
                        Allergies &amp; drug interactions checked
                      </label>
                      <label className={`inline-flex items-center gap-2 ${canDispense ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'}`}>
                        <input
                          type="checkbox"
                          disabled={!canDispense}
                          checked={c.dose}
                          onChange={() => toggleCheck(id, 'dose')}
                          className="h-4 w-4 rounded border-slate-300 accent-teal-600"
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

import React, { useMemo } from 'react';
import { ArrowRight, CheckCircle2, CloudUpload, Database, Download } from 'lucide-react';
import { generateFhirBundle, runForwardChaining } from '../engine/cdss';
import { ClinicVisit, ClinicianProfile, ClinicianRole } from '../data/clinicStore';
import { RoleLockNotice } from '../components/ClinicalVisuals';

interface SatusehatQueuePageProps {
  visits: ClinicVisit[];
  activeClinician: ClinicianProfile;
  onSync: (patientId: string) => void;
  onOpenChart: (patientId: string, tab?: string) => void;
  onSwitchRole: (role: ClinicianRole) => void;
}

export const SatusehatQueuePage: React.FC<SatusehatQueuePageProps> = ({
  visits,
  activeClinician,
  onSync,
  onOpenChart,
  onSwitchRole,
}) => {
  const canSync = activeClinician.permissions.canSyncFhir;

  const rows = useMemo(
    () =>
      visits.map((visit) => {
        const fc = runForwardChaining(visit.facts);
        const bundle = generateFhirBundle(visit.facts, fc);
        const resourceCount = Array.isArray(bundle.entry) ? bundle.entry.length : 0;
        return { visit, fc, bundle, resourceCount };
      }),
    [visits]
  );

  const syncedCount = visits.filter((v) => v.fhirSynced).length;
  const readyCount = visits.filter((v) => v.visitStatus === 'Completed' && !v.fhirSynced).length;

  const handleDownload = (patientId: string, bundle: object) => {
    const json = JSON.stringify(bundle, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${patientId}_satusehat_fhir_r4.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">SATUSEHAT Interoperability &amp; ICD-10</h1>
        <p className="mt-1 text-xs text-slate-500">
          Audit primary-care ICD-10 diagnoses and synchronize HL7 FHIR R4 bundles to the national platform.
        </p>
      </div>

      {!canSync && (
        <RoleLockNotice
          requiredRole="admin"
          actionLabel="Synchronizing records to SATUSEHAT"
          onSwitchRole={onSwitchRole}
        />
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="bento-card flex items-center justify-between p-5">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Ready to Sync</div>
            <div className="font-clinical-mono mt-1 text-3xl font-bold text-amber-600">{readyCount}</div>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-100 bg-amber-50">
            <CloudUpload className="h-5 w-5 text-amber-600" />
          </div>
        </div>
        <div className="bento-card flex items-center justify-between p-5">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Synced</div>
            <div className="font-clinical-mono mt-1 text-3xl font-bold text-emerald-600">{syncedCount}</div>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-100 bg-emerald-50">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          </div>
        </div>
        <div className="bento-card flex items-center justify-between p-5">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Total Records</div>
            <div className="font-clinical-mono mt-1 text-3xl font-bold text-indigo-600">{visits.length}</div>
          </div>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-100 bg-indigo-50">
            <Database className="h-5 w-5 text-indigo-600" />
          </div>
        </div>
      </div>

      <div className="bento-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
            <thead>
              <tr className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 pl-5 pr-3">Patient / RM</th>
                <th className="px-3 py-3">ICD-10 Diagnoses</th>
                <th className="px-3 py-3">FHIR Bundle</th>
                <th className="px-3 py-3">Sync Status</th>
                <th className="py-3 pl-3 pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map(({ visit, fc, bundle, resourceCount }) => {
                const id = visit.facts.patient_id;
                const statusLabel = visit.fhirSynced
                  ? 'Synced'
                  : visit.visitStatus === 'Completed'
                  ? 'Ready to Sync'
                  : 'In Progress';

                return (
                  <tr key={id} className="hover:bg-slate-50/80">
                    <td className="py-4 pl-5 pr-3 align-top whitespace-nowrap">
                      <div className="font-bold text-slate-900">{visit.displayName}</div>
                      <div className="font-clinical-mono text-[11px] text-slate-500">{id}</div>
                    </td>

                    <td className="px-3 py-4 align-top">
                      <div className="flex max-w-[340px] flex-wrap gap-1.5">
                        {fc.icd10_codes.map((c) => (
                          <span
                            key={c.code}
                            title={c.description}
                            className="font-clinical-mono rounded-lg border border-indigo-100 bg-indigo-50/70 px-2 py-0.5 text-[10px] font-semibold text-indigo-800"
                          >
                            {c.code}
                          </span>
                        ))}
                      </div>
                    </td>

                    <td className="px-3 py-4 align-top whitespace-nowrap">
                      <div className="font-clinical-mono font-bold text-slate-800">
                        {resourceCount} resources
                      </div>
                      <div className="text-[10px] text-slate-500">HL7 FHIR R4 JSON</div>
                    </td>

                    <td className="px-3 py-4 align-top whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                          visit.fhirSynced
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : visit.visitStatus === 'Completed'
                            ? 'border-amber-200 bg-amber-50 text-amber-800'
                            : 'border-slate-200 bg-slate-100 text-slate-600'
                        }`}
                      >
                        {statusLabel}
                      </span>
                      {visit.fhirSyncedAt && (
                        <div className="font-clinical-mono mt-0.5 text-[10px] text-slate-400">
                          {visit.fhirSyncedAt}
                        </div>
                      )}
                    </td>

                    <td className="py-4 pl-3 pr-5 align-top text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleDownload(id, bundle)}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" /> JSON
                        </button>
                        {canSync ? (
                          <button
                            type="button"
                            onClick={() => onSync(id)}
                            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold shadow-sm cursor-pointer ${
                              visit.fhirSynced
                                ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                : 'bg-gradient-to-r from-indigo-500 to-violet-600 text-white hover:from-indigo-600 hover:to-violet-700'
                            }`}
                          >
                            {visit.fhirSynced ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : (
                              <CloudUpload className="h-3.5 w-3.5" />
                            )}
                            {visit.fhirSynced ? 'Synced' : 'Sync Now'}
                          </button>
                        ) : (
                          <RoleLockNotice requiredRole="admin" onSwitchRole={onSwitchRole} compact />
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenChart(id, 'referral')}
                          className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                          title="Inspect FHIR bundle in patient chart"
                        >
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

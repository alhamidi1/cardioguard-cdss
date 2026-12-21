import React, { useMemo } from 'react';
import { ArrowRight, CheckCircle2, CloudUpload, Download } from 'lucide-react';
import { generateFhirBundle, runForwardChaining } from '../engine/cdss';
import { ClinicVisit } from '../data/clinicStore';

interface SatusehatQueuePageProps {
  visits: ClinicVisit[];
  onSync: (patientId: string) => void;
  onOpenChart: (patientId: string, tab?: string) => void;
}

export const SatusehatQueuePage: React.FC<SatusehatQueuePageProps> = ({
  visits,
  onSync,
  onOpenChart,
}) => {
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
    <div className="space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">SATUSEHAT Interoperability &amp; ICD-10 Coding</h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Audit primary-care ICD-10 diagnoses and synchronize HL7 FHIR R4 bundles to the national platform.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200">
          <div className="bg-white px-4 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Ready to Sync</div>
            <div className="font-clinical-mono mt-0.5 text-xl font-semibold text-amber-700">{readyCount}</div>
          </div>
          <div className="bg-white px-4 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Synced</div>
            <div className="font-clinical-mono mt-0.5 text-xl font-semibold text-emerald-700">{syncedCount}</div>
          </div>
          <div className="bg-white px-4 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Total Records</div>
            <div className="font-clinical-mono mt-0.5 text-xl font-semibold text-slate-900">{visits.length}</div>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pl-4 pr-3">Patient / RM</th>
                <th className="px-3 py-2.5">ICD-10 Diagnoses</th>
                <th className="px-3 py-2.5">FHIR Bundle</th>
                <th className="px-3 py-2.5">Sync Status</th>
                <th className="py-2.5 pl-3 pr-4 text-right">Actions</th>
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
                  <tr key={id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 pl-4 pr-3 align-top whitespace-nowrap">
                      <div className="font-semibold text-slate-900">{visit.displayName}</div>
                      <div className="font-clinical-mono text-[11px] text-slate-500">{id}</div>
                    </td>

                    <td className="px-3 py-3.5 align-top">
                      <div className="flex max-w-[340px] flex-wrap gap-1.5">
                        {fc.icd10_codes.map((c) => (
                          <span
                            key={c.code}
                            title={c.description}
                            className="font-clinical-mono rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-900"
                          >
                            {c.code}
                          </span>
                        ))}
                      </div>
                    </td>

                    <td className="px-3 py-3.5 align-top whitespace-nowrap">
                      <div className="font-clinical-mono font-semibold text-slate-800">
                        {resourceCount} resources
                      </div>
                      <div className="text-[10px] text-slate-500">HL7 FHIR R4 JSON</div>
                    </td>

                    <td className="px-3 py-3.5 align-top whitespace-nowrap">
                      <span
                        className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-semibold ${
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

                    <td className="py-3.5 pl-3 pr-4 align-top text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleDownload(id, bundle)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" /> JSON
                        </button>
                        <button
                          type="button"
                          onClick={() => onSync(id)}
                          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                            visit.fhirSynced
                              ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                              : 'bg-[#005d5d] text-white hover:bg-[#004b4d]'
                          }`}
                        >
                          {visit.fhirSynced ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <CloudUpload className="h-3.5 w-3.5" />
                          )}
                          {visit.fhirSynced ? 'Synced' : 'Sync Now'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenChart(id, 'referral')}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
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

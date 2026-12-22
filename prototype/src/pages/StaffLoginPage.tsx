import React from 'react';
import { Activity, ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { CLINICIANS, CLINICIAN_ORDER, ClinicianRole } from '../data/clinicStore';

interface StaffLoginPageProps {
  onSignIn: (role: ClinicianRole) => void;
}

export const StaffLoginPage: React.FC<StaffLoginPageProps> = ({ onSignIn }) => {
  return (
    <div className="min-h-screen bg-[#eef2f6] flex flex-col lg:flex-row">
      {/* Left Midnight Clinical Brand Panel */}
      <div className="midnight-sidebar relative flex flex-col justify-between px-8 py-10 text-white lg:w-[38%] lg:px-12 lg:py-14 overflow-hidden">
        <div
          className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-teal-500/20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 right-0 h-80 w-80 rounded-full bg-indigo-500/20 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative z-10">
          <div className="inline-flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 to-emerald-600 text-white shadow-lg shadow-teal-900/50">
              <Activity className="h-6 w-6" />
            </div>
            <div>
              <div className="text-xl font-bold tracking-tight">CardioGuard EHR</div>
              <div className="text-xs text-teal-300/90 font-medium">Puskesmas Depok III • ILP Klaster 3</div>
            </div>
          </div>

          <h1 className="mt-10 text-3xl font-bold leading-tight tracking-tight lg:text-4xl">
            Cardiovascular Decision Support &amp; Role-Based EHR
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-300">
            One shared clinical record across triage, physician consultation, pharmacy, cardiology referral,
            and SATUSEHAT interoperability — protected by real Role-Based Access Control (RBAC).
          </p>

          <div className="mt-8 grid grid-cols-2 gap-3 max-w-sm">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-xs">
              <div className="font-clinical-mono text-xl font-bold text-teal-300">28</div>
              <div className="mt-0.5 text-[11px] text-slate-300">Clinical IF–THEN Rules</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-xs">
              <div className="font-clinical-mono text-xl font-bold text-indigo-300">0.8473</div>
              <div className="mt-0.5 text-[11px] text-slate-300">UCI ROC-AUC (n=297)</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-xs">
              <div className="font-clinical-mono text-xl font-bold text-emerald-300">5 Roles</div>
              <div className="mt-0.5 text-[11px] text-slate-300">RBAC Access Control</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-xs">
              <div className="font-clinical-mono text-xl font-bold text-amber-300">FHIR R4</div>
              <div className="mt-0.5 text-[11px] text-slate-300">SATUSEHAT Ready</div>
            </div>
          </div>
        </div>

        <div className="relative z-10 mt-10 flex items-center gap-2 text-xs text-slate-400">
          <ShieldCheck className="h-4 w-4 text-teal-400 shrink-0" />
          <span>Framingham 2008 Lipids &amp; BMI • Forward &amp; Backward Chaining • MYCIN CF</span>
        </div>
      </div>

      {/* Right Elevated Staff Role Selector */}
      <div className="flex flex-1 flex-col justify-center px-6 py-10 sm:px-12 lg:px-16">
        <div className="mx-auto w-full max-w-3xl">
          <div className="mb-7">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-[11px] font-semibold text-teal-800 shadow-2xs">
              Staff Sign-In Portal
            </span>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              Select your clinical role to sign in
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              All staff can read shared patient charts. Write actions (triage, SOAP signing, dispensing,
              referral acceptance, and SATUSEHAT sync) are enforced by role.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {CLINICIAN_ORDER.map((roleId, idx) => {
              const prof = CLINICIANS[roleId];
              const isWide = idx === CLINICIAN_ORDER.length - 1;
              return (
                <button
                  key={roleId}
                  type="button"
                  onClick={() => onSignIn(roleId)}
                  className={`bento-card bento-card-hover group flex flex-col justify-between p-5 text-left cursor-pointer ${
                    isWide ? 'sm:col-span-2 sm:flex-row sm:items-center sm:gap-6' : ''
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${prof.accentFrom} ${prof.accentTo} text-sm font-bold text-white shadow-md`}
                    >
                      {prof.initials}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 group-hover:text-teal-800">
                          {prof.title}
                        </span>
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${prof.badgeClass}`}>
                          {prof.shortRole}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs font-medium text-slate-600">{prof.name}</div>
                      <div className="text-[11px] text-slate-400">{prof.unit}</div>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {prof.permissionSummary.map((perm) => (
                          <span
                            key={perm}
                            className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700"
                          >
                            <CheckCircle2 className="h-2.5 w-2.5 text-teal-600" />
                            {perm}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div
                    className={`mt-4 flex items-center justify-end gap-1.5 text-xs font-bold text-slate-700 group-hover:text-teal-700 shrink-0 ${
                      isWide ? 'sm:mt-0' : 'border-t border-slate-100 pt-3'
                    }`}
                  >
                    Sign In
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

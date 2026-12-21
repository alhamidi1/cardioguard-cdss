import React, { useEffect, useMemo, useState } from 'react';
import { HashRouter, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart2,
  ClipboardCheck,
  FileText,
  Menu,
  Plus,
  Users,
  X,
} from 'lucide-react';
import { PatientFacts, runForwardChaining } from './engine/cdss';
import {
  ClinicVisit,
  ROLE_PROFILES,
  UserRole,
  createNewVisit,
  loadActiveRole,
  loadVisits,
  saveActiveRole,
  saveVisits,
} from './data/clinicStore';
import { buildGroupedActions } from './utils/clinicalActions';
import { QueuePage } from './pages/QueuePage';
import { PatientChartPage } from './pages/PatientChartPage';
import { ValidationPage } from './pages/ValidationPage';
import { UsabilityPage } from './pages/UsabilityPage';

const timeStampWib = () => {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} WIB`;
};

const RegisterModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onSubmit: (data: {
    name: string;
    age: number;
    sex: 'M' | 'F';
    sbp: number;
    dbp: number;
    chiefComplaint: string;
    bpjsNo: string;
  }) => void;
}> = ({ open, onClose, onSubmit }) => {
  const [name, setName] = useState('');
  const [age, setAge] = useState(50);
  const [sex, setSex] = useState<'M' | 'F'>('M');
  const [sbp, setSbp] = useState(138);
  const [dbp, setDbp] = useState(86);
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [bpjsNo, setBpjsNo] = useState('');

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSubmit({ name, age, sex, sbp, dbp, chiefComplaint, bpjsNo });
    setName('');
    setAge(50);
    setSex('M');
    setSbp(138);
    setDbp(86);
    setChiefComplaint('');
    setBpjsNo('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Register New Patient</h2>
            <p className="text-xs text-slate-500">Adds patient to today&apos;s Klaster 3 queue</p>
          </div>
          <button
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-3.5 p-5">
          <label className="block text-xs font-medium text-slate-700">
            Full Name *
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Tn. Joko Susilo"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-slate-700">
              Age (years)
              <input
                type="number"
                min={20}
                max={85}
                value={age}
                onChange={(e) => setAge(Number(e.target.value))}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-clinical-mono focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              Sex
              <select
                value={sex}
                onChange={(e) => setSex(e.target.value as 'M' | 'F')}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              >
                <option value="M">Male</option>
                <option value="F">Female</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-slate-700">
              Systolic BP (mmHg)
              <input
                type="number"
                min={80}
                max={240}
                value={sbp}
                onChange={(e) => setSbp(Number(e.target.value))}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-clinical-mono focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </label>
            <label className="block text-xs font-medium text-slate-700">
              Diastolic BP (mmHg)
              <input
                type="number"
                min={50}
                max={150}
                value={dbp}
                onChange={(e) => setDbp(Number(e.target.value))}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-clinical-mono focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
              />
            </label>
          </div>

          <label className="block text-xs font-medium text-slate-700">
            Chief Complaint
            <input
              value={chiefComplaint}
              onChange={(e) => setChiefComplaint(e.target.value)}
              placeholder="e.g., Routine blood pressure check"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
            />
          </label>

          <label className="block text-xs font-medium text-slate-700">
            BPJS Number (optional)
            <input
              value={bpjsNo}
              onChange={(e) => setBpjsNo(e.target.value)}
              placeholder="0004-XXXX-XXXX"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-clinical-mono focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600"
            />
          </label>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
            >
              Register &amp; Open Chart
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const AppShell: React.FC = () => {
  const [visits, setVisits] = useState<ClinicVisit[]>(() => loadVisits());
  const [role, setRole] = useState<UserRole>(() => loadActiveRole());
  const [activeId, setActiveId] = useState<string>(() => loadVisits()[0]?.facts.patient_id ?? 'PKM-YOG-2026-042');
  const [registerOpen, setRegisterOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const profile = ROLE_PROFILES[role];

  useEffect(() => {
    saveVisits(visits);
  }, [visits]);

  useEffect(() => {
    saveActiveRole(role);
  }, [role]);

  // If switching away from doctor/admin while on System QA, return to queue cleanly
  const handleRoleChange = (nextRole: UserRole) => {
    setRole(nextRole);
    if (!ROLE_PROFILES[nextRole].canSeeSystemQa && (location.pathname === '/validation' || location.pathname === '/usability')) {
      navigate('/');
    }
  };

  const activeVisit = useMemo(
    () => visits.find((v) => v.facts.patient_id === activeId) ?? visits[0],
    [visits, activeId]
  );

  const badgeCount = useMemo(() => {
    if (role === 'nurse') return visits.filter((v) => v.visitStatus === 'Waiting').length;
    if (role === 'doctor') return visits.filter((v) => v.visitStatus === 'Ready for GP' || v.visitStatus === 'In Consult').length;
    if (role === 'pharmacist') return visits.filter((v) => v.pharmacyStatus === 'Pending Dispense').length;
    if (role === 'cardiologist') return visits.filter((v) => v.referralStatus === 'Referred').length;
    return visits.filter((v) => v.visitStatus === 'Completed' && !v.fhirSynced).length;
  }, [visits, role]);

  const handleOpenChart = (patientId: string) => {
    setActiveId(patientId);
    if (role === 'doctor') {
      setVisits((prev) =>
        prev.map((v) =>
          v.facts.patient_id === patientId && v.visitStatus === 'Ready for GP'
            ? { ...v, visitStatus: 'In Consult' }
            : v
        )
      );
    }
    navigate('/chart');
    setMobileNavOpen(false);
  };

  const handleUpdateFacts = (updatedFacts: PatientFacts) => {
    setVisits((prev) =>
      prev.map((v) =>
        v.facts.patient_id === updatedFacts.patient_id
          ? { ...v, facts: updatedFacts, displayName: updatedFacts.name || v.displayName }
          : v
      )
    );
  };

  const handleToggleAction = (patientId: string, actionId: string) => {
    setVisits((prev) =>
      prev.map((v) => {
        if (v.facts.patient_id !== patientId) return v;
        const exists = v.checkedActions.includes(actionId);
        return {
          ...v,
          checkedActions: exists
            ? v.checkedActions.filter((id) => id !== actionId)
            : [...v.checkedActions, actionId],
        };
      })
    );
  };

  const handleMarkReadyForGp = (patientId: string) => {
    const stamp = timeStampWib();
    setVisits((prev) =>
      prev.map((v) =>
        v.facts.patient_id === patientId
          ? { ...v, visitStatus: 'Ready for GP', triagedAt: stamp }
          : v
      )
    );
  };

  const handleSignAndRoute = (patientId: string) => {
    const stamp = timeStampWib();
    setVisits((prev) =>
      prev.map((v) => {
        if (v.facts.patient_id !== patientId) return v;
        const fc = runForwardChaining(v.facts);
        const actions = buildGroupedActions(fc);
        const hasMeds = actions.some((a) => a.group === 'medications');
        const hasUrgentRef = fc.fired_rules.some((r) => r.rule_id === 'R01' || r.rule_id === 'R26');
        return {
          ...v,
          visitStatus: 'Completed',
          signedBy: ROLE_PROFILES.doctor.clinicianName,
          signedAt: stamp,
          pharmacyStatus: hasMeds && v.pharmacyStatus === 'None' ? 'Pending Dispense' : v.pharmacyStatus,
          referralStatus: hasUrgentRef && v.referralStatus === 'None' ? 'Referred' : v.referralStatus,
        };
      })
    );
  };

  const handleDispenseMeds = (patientId: string) => {
    const stamp = timeStampWib();
    setVisits((prev) =>
      prev.map((v) =>
        v.facts.patient_id === patientId
          ? { ...v, pharmacyStatus: 'Dispensed', dispensedAt: stamp }
          : v
      )
    );
  };

  const handleAcceptReferral = (patientId: string) => {
    const stamp = timeStampWib();
    setVisits((prev) =>
      prev.map((v) =>
        v.facts.patient_id === patientId
          ? { ...v, referralStatus: 'Accepted', referralAcceptedAt: stamp }
          : v
      )
    );
  };

  const handleMarkFhirSynced = (patientId: string) => {
    const stamp = timeStampWib();
    setVisits((prev) =>
      prev.map((v) =>
        v.facts.patient_id === patientId
          ? { ...v, fhirSynced: true, fhirSyncedAt: stamp }
          : v
      )
    );
  };

  const handleRegister = (input: {
    name: string;
    age: number;
    sex: 'M' | 'F';
    sbp: number;
    dbp: number;
    chiefComplaint: string;
    bpjsNo: string;
  }) => {
    const created = createNewVisit(visits.length, input);
    setVisits((prev) => [created, ...prev]);
    setActiveId(created.facts.patient_id);
    navigate('/chart');
  };

  const breadcrumb = (() => {
    if (location.pathname === '/chart') return `${profile.label}  /  ${activeVisit?.displayName ?? ''}`;
    if (location.pathname === '/validation') return 'System QA  /  Model Validation';
    if (location.pathname === '/usability') return 'System QA  /  Usability Survey';
    return `${profile.label}  /  ${profile.navQueueLabel}`;
  })();

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center justify-between gap-2 rounded-md px-3 py-2 text-[13px] font-medium transition-colors ${
      isActive
        ? 'bg-teal-50 text-teal-800 border-l-2 border-teal-700 rounded-l-none -ml-px'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-14 items-center gap-2.5 border-b border-slate-200 px-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-teal-700 text-white">
          <Activity className="h-4.5 w-4.5" />
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-bold tracking-tight text-slate-900">CardioGuard</div>
          <div className="truncate text-[11px] text-slate-500">SIMPUS Klaster 3</div>
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        <div>
          <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            {role === 'admin' ? 'Coding & Sync' : 'Clinical Care'}
          </div>
          <div className="space-y-0.5">
            <NavLink to="/" end className={navClass} onClick={() => setMobileNavOpen(false)}>
              <span className="flex items-center gap-2.5">
                <Users className="h-4 w-4 shrink-0" />
                {profile.navQueueLabel}
              </span>
              {badgeCount > 0 && (
                <span className="font-clinical-mono rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                  {badgeCount}
                </span>
              )}
            </NavLink>
            <NavLink to="/chart" className={navClass} onClick={() => setMobileNavOpen(false)}>
              <span className="flex items-center gap-2.5 min-w-0">
                <FileText className="h-4 w-4 shrink-0" />
                <span className="truncate">Patient Chart</span>
              </span>
            </NavLink>
          </div>
          {activeVisit && (
            <div className="mt-2 mx-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2">
              <div className="text-[10px] font-medium uppercase tracking-wide text-slate-400">Active Chart</div>
              <div className="truncate text-xs font-semibold text-slate-800">{activeVisit.displayName}</div>
              <div className="font-clinical-mono text-[10px] text-slate-500">{activeVisit.facts.patient_id}</div>
            </div>
          )}
        </div>

        {profile.canSeeSystemQa && (
          <div className="border-t border-slate-100 pt-4">
            <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              System QA
            </div>
            <div className="space-y-0.5">
              <NavLink to="/validation" className={navClass} onClick={() => setMobileNavOpen(false)}>
                <span className="flex items-center gap-2.5">
                  <BarChart2 className="h-4 w-4 shrink-0" />
                  Model Validation
                </span>
              </NavLink>
              <NavLink to="/usability" className={navClass} onClick={() => setMobileNavOpen(false)}>
                <span className="flex items-center gap-2.5">
                  <ClipboardCheck className="h-4 w-4 shrink-0" />
                  Usability Survey
                </span>
              </NavLink>
            </div>
          </div>
        )}
      </nav>

      {/* Role Switcher Card */}
      <div className="border-t border-slate-200 bg-slate-50/70 p-3 space-y-2">
        <div>
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
            Switch Role View
          </label>
          <select
            value={role}
            onChange={(e) => handleRoleChange(e.target.value as UserRole)}
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600 cursor-pointer"
          >
            {(Object.keys(ROLE_PROFILES) as UserRole[]).map((r) => (
              <option key={r} value={r}>
                {ROLE_PROFILES[r].label}
              </option>
            ))}
          </select>
        </div>
        <div className="px-0.5">
          <div className="truncate text-xs font-semibold text-slate-800">{profile.clinicianName}</div>
          <div className="truncate text-[11px] text-slate-500">{profile.unit}</div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f4f6f8] text-slate-900">
      <aside className="hidden w-[236px] shrink-0 border-r border-slate-200 bg-white lg:fixed lg:inset-y-0 lg:flex lg:flex-col">
        {sidebarContent}
      </aside>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileNavOpen(false)} />
          <div className="relative z-10 flex w-[244px] flex-col border-r border-slate-200 bg-white">
            {sidebarContent}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-[236px]">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileNavOpen(true)}
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="truncate text-xs font-medium text-slate-600">{breadcrumb}</div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              SATUSEHAT Ready
            </span>
            {profile.canRegister && (
              <button
                onClick={() => setRegisterOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Register Patient
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <div className="mx-auto max-w-[1280px]">
            <Routes>
              <Route
                path="/"
                element={
                  <QueuePage
                    role={role}
                    visits={visits}
                    onOpenChart={handleOpenChart}
                    onRegisterClick={() => setRegisterOpen(true)}
                  />
                }
              />
              <Route
                path="/chart"
                element={
                  activeVisit ? (
                    <PatientChartPage
                      role={role}
                      visit={activeVisit}
                      onUpdateFacts={handleUpdateFacts}
                      onToggleAction={(actionId) => handleToggleAction(activeVisit.facts.patient_id, actionId)}
                      onMarkReadyForGp={() => handleMarkReadyForGp(activeVisit.facts.patient_id)}
                      onSignAndRoute={() => handleSignAndRoute(activeVisit.facts.patient_id)}
                      onDispenseMeds={() => handleDispenseMeds(activeVisit.facts.patient_id)}
                      onAcceptReferral={() => handleAcceptReferral(activeVisit.facts.patient_id)}
                      onMarkFhirSynced={() => handleMarkFhirSynced(activeVisit.facts.patient_id)}
                    />
                  ) : null
                }
              />
              <Route path="/validation" element={<ValidationPage />} />
              <Route path="/usability" element={<UsabilityPage />} />
            </Routes>
          </div>
        </main>
      </div>

      <RegisterModal
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
        onSubmit={handleRegister}
      />
    </div>
  );
};

export function App() {
  return (
    <HashRouter>
      <AppShell />
    </HashRouter>
  );
}

export default App;

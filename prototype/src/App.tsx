import React, { useEffect, useMemo, useState } from 'react';
import { HashRouter, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart2,
  ClipboardCheck,
  Menu,
  Plus,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import { PatientFacts, runForwardChaining } from './engine/cdss';
import {
  ClinicVisit,
  createNewVisit,
  loadVisits,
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
  }) => void;
}> = ({ open, onClose, onSubmit }) => {
  const [name, setName] = useState('');
  const [age, setAge] = useState(50);
  const [sex, setSex] = useState<'M' | 'F'>('M');
  const [sbp, setSbp] = useState(138);
  const [dbp, setDbp] = useState(86);
  const [chiefComplaint, setChiefComplaint] = useState('');

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSubmit({ name, age, sex, sbp, dbp, chiefComplaint });
    setName('');
    setAge(50);
    setSex('M');
    setSbp(138);
    setDbp(86);
    setChiefComplaint('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">New Patient</h2>
            <p className="text-xs text-slate-500">Add a patient and start their checkup</p>
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 p-5">
          <label className="block text-xs font-medium text-slate-700">
            Full Name *
            <input
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Tn. Joko Susilo"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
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
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-clinical-mono text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </label>
            <div className="block text-xs font-medium text-slate-700">
              Sex
              <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-lg border border-slate-300 bg-slate-50 p-1">
                {(['M', 'F'] as const).map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setSex(val)}
                    className={`rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      sex === val ? 'bg-white text-teal-800 shadow-sm ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {val === 'M' ? 'Male' : 'Female'}
                  </button>
                ))}
              </div>
            </div>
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
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-clinical-mono text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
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
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-clinical-mono text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </label>
          </div>

          <label className="block text-xs font-medium text-slate-700">
            Reason for Visit (optional)
            <input
              value={chiefComplaint}
              onChange={(e) => setChiefComplaint(e.target.value)}
              placeholder="e.g., Routine blood pressure check"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </label>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
            >
              Start Checkup
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const AppShell: React.FC = () => {
  const [visits, setVisits] = useState<ClinicVisit[]>(() => loadVisits());
  const [activeId, setActiveId] = useState<string>(() => loadVisits()[0]?.facts.patient_id ?? 'PKM-YOG-2026-042');
  const [registerOpen, setRegisterOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    saveVisits(visits);
  }, [visits]);

  const activeVisit = useMemo(
    () => visits.find((v) => v.facts.patient_id === activeId) ?? visits[0],
    [visits, activeId]
  );

  const handleOpenChart = (patientId: string) => {
    setActiveId(patientId);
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

  const handleToggleNurseIntake = (patientId: string) => {
    const stamp = timeStampWib();
    setVisits((prev) =>
      prev.map((v) => {
        if (v.facts.patient_id !== patientId) return v;
        const isDone = v.visitStatus !== 'Waiting';
        if (isDone) {
          return { ...v, visitStatus: 'Waiting', triagedAt: undefined };
        }
        return { ...v, visitStatus: 'Ready for GP', triagedAt: stamp };
      })
    );
  };

  const handleToggleDoctorPlan = (patientId: string) => {
    const stamp = timeStampWib();
    setVisits((prev) =>
      prev.map((v) => {
        if (v.facts.patient_id !== patientId) return v;
        if (v.visitStatus === 'Completed') {
          return {
            ...v,
            visitStatus: 'Ready for GP',
            signedBy: undefined,
            signedAt: undefined,
          };
        }
        const fc = runForwardChaining(v.facts);
        const actions = buildGroupedActions(fc);
        const hasMeds = actions.some((a) => a.group === 'medications');
        const hasUrgentRef = fc.fired_rules.some((r) => r.rule_id === 'R01' || r.rule_id === 'R26');
        return {
          ...v,
          visitStatus: 'Completed',
          triagedAt: v.triagedAt ?? stamp,
          signedBy: 'dr. Ahmad Fauzi',
          signedAt: stamp,
          pharmacyStatus: hasMeds && v.pharmacyStatus === 'None' ? 'Pending Dispense' : v.pharmacyStatus,
          referralStatus: hasUrgentRef && v.referralStatus === 'None' ? 'Referred' : v.referralStatus,
        };
      })
    );
  };

  const handleTogglePharmacy = (patientId: string) => {
    const stamp = timeStampWib();
    setVisits((prev) =>
      prev.map((v) => {
        if (v.facts.patient_id !== patientId) return v;
        if (v.pharmacyStatus === 'Dispensed') {
          return { ...v, pharmacyStatus: 'Pending Dispense', dispensedAt: undefined };
        }
        return { ...v, pharmacyStatus: 'Dispensed', dispensedAt: stamp };
      })
    );
  };

  const handleToggleSpecialist = (patientId: string) => {
    const stamp = timeStampWib();
    setVisits((prev) =>
      prev.map((v) => {
        if (v.facts.patient_id !== patientId) return v;
        if (v.referralStatus === 'Accepted') {
          return { ...v, referralStatus: 'Referred', referralAcceptedAt: undefined };
        }
        return { ...v, referralStatus: 'Accepted', referralAcceptedAt: stamp };
      })
    );
  };

  const handleToggleSatusehat = (patientId: string) => {
    const stamp = timeStampWib();
    setVisits((prev) =>
      prev.map((v) => {
        if (v.facts.patient_id !== patientId) return v;
        const nextSynced = !v.fhirSynced;
        return { ...v, fhirSynced: nextSynced, fhirSyncedAt: nextSynced ? stamp : undefined };
      })
    );
  };

  const handleRegister = (input: {
    name: string;
    age: number;
    sex: 'M' | 'F';
    sbp: number;
    dbp: number;
    chiefComplaint: string;
  }) => {
    const created = createNewVisit(visits.length, input);
    setVisits((prev) => [created, ...prev]);
    setActiveId(created.facts.patient_id);
    navigate('/chart');
  };

  const pageTitle = (() => {
    if (location.pathname === '/chart') return `Checkup — ${activeVisit?.displayName ?? 'Patient'}`;
    if (location.pathname === '/validation') return 'Model Validation';
    if (location.pathname === '/usability') return 'Usability (SUS)';
    return 'Patients';
  })();

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
      isActive
        ? 'bg-teal-50 text-teal-800'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-14 items-center gap-2.5 border-b border-slate-200 px-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white">
          <Activity className="h-4.5 w-4.5" />
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-bold tracking-tight text-slate-900">CardioGuard</div>
          <div className="truncate text-[11px] text-slate-500">Heart Risk Clinic</div>
        </div>
      </div>

      <nav className="flex flex-1 flex-col justify-between overflow-y-auto px-3 py-5">
        <div className="space-y-1">
          <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Clinic
          </div>
          <NavLink to="/" end className={navClass} onClick={() => setMobileNavOpen(false)}>
            <span className="flex items-center gap-2.5">
              <Users className="h-4 w-4 shrink-0" />
              Patients
            </span>
            <span className="font-clinical-mono rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
              {visits.length}
            </span>
          </NavLink>
          <NavLink to="/chart" className={navClass} onClick={() => setMobileNavOpen(false)}>
            <span className="flex items-center gap-2.5 min-w-0">
              <Stethoscope className="h-4 w-4 shrink-0" />
              <span className="truncate">Checkup</span>
            </span>
          </NavLink>

          {activeVisit && (
            <div className="mx-1 mt-3 rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2.5">
              <div className="text-[10px] font-medium uppercase tracking-wide text-slate-400">Open Patient</div>
              <div className="mt-0.5 truncate text-xs font-semibold text-slate-800">{activeVisit.displayName}</div>
              <div className="font-clinical-mono mt-0.5 text-[10px] text-slate-500">{activeVisit.facts.patient_id}</div>
            </div>
          )}
        </div>

        <div className="border-t border-slate-100 pt-4 space-y-1">
          <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Evaluation
          </div>
          <NavLink to="/validation" className={navClass} onClick={() => setMobileNavOpen(false)}>
            <span className="flex items-center gap-2.5">
              <BarChart2 className="h-4 w-4 shrink-0" />
              Model Validation
            </span>
          </NavLink>
          <NavLink to="/usability" className={navClass} onClick={() => setMobileNavOpen(false)}>
            <span className="flex items-center gap-2.5">
              <ClipboardCheck className="h-4 w-4 shrink-0" />
              Usability (SUS)
            </span>
          </NavLink>
        </div>
      </nav>

      <div className="border-t border-slate-200 px-4 py-3.5">
        <div className="truncate text-[11px] font-medium text-slate-500">Puskesmas Depok III • Klaster 3</div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f4f6f8] text-slate-900">
      <aside className="hidden w-[224px] shrink-0 border-r border-slate-200 bg-white lg:fixed lg:inset-y-0 lg:flex lg:flex-col">
        {sidebarContent}
      </aside>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileNavOpen(false)} />
          <div className="relative z-10 flex w-[236px] flex-col border-r border-slate-200 bg-white">
            {sidebarContent}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-[224px]">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-8 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileNavOpen(true)}
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="truncate text-sm font-semibold text-slate-800">{pageTitle}</div>
          </div>

          <button
            onClick={() => setRegisterOpen(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            New Patient
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-8">
          <div className="mx-auto max-w-[1160px]">
            <Routes>
              <Route
                path="/"
                element={
                  <QueuePage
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
                      visit={activeVisit}
                      onUpdateFacts={handleUpdateFacts}
                      onToggleAction={(actionId) => handleToggleAction(activeVisit.facts.patient_id, actionId)}
                      onToggleNurseIntake={() => handleToggleNurseIntake(activeVisit.facts.patient_id)}
                      onToggleDoctorPlan={() => handleToggleDoctorPlan(activeVisit.facts.patient_id)}
                      onTogglePharmacy={() => handleTogglePharmacy(activeVisit.facts.patient_id)}
                      onToggleSpecialist={() => handleToggleSpecialist(activeVisit.facts.patient_id)}
                      onToggleSatusehat={() => handleToggleSatusehat(activeVisit.facts.patient_id)}
                      onBackToQueue={() => navigate('/')}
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

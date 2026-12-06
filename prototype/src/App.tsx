import React, { useState } from 'react';
import { HashRouter, NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import { Activity, ClipboardList, Cpu, HeartPulse, LayoutDashboard, ShieldCheck } from 'lucide-react';
import { PRESET_PATIENTS, PatientFacts } from './engine/cdss';
import { DashboardPage } from './pages/DashboardPage';
import { IntakePage } from './pages/IntakePage';
import { InferencePage } from './pages/InferencePage';
import { CredibilityPage } from './pages/CredibilityPage';
import { SusPage } from './pages/SusPage';

const AppShell: React.FC = () => {
  const [patients, setPatients] = useState<PatientFacts[]>(PRESET_PATIENTS);
  const [activePatient, setActivePatient] = useState<PatientFacts>(PRESET_PATIENTS[0]);
  const navigate = useNavigate();

  const handleSelectPatient = (p: PatientFacts, goTo?: 'intake' | 'inference') => {
    setActivePatient({ ...p });
    if (goTo === 'intake') navigate('/intake');
    if (goTo === 'inference') navigate('/inference');
  };

  const handleUpdatePatient = (updated: PatientFacts) => {
    setActivePatient(updated);
    setPatients((prev) => {
      const idx = prev.findIndex((item) => item.patient_id === updated.patient_id);
      if (idx === -1) return [updated, ...prev];
      const next = [...prev];
      next[idx] = updated;
      return next;
    });
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
      isActive ? 'bg-teal-600 text-white shadow-sm' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-900 text-white shadow-sm">
        <div className="mx-auto max-w-7xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-600 text-white shadow">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold tracking-tight">CardioGuard CDSS</div>
              <div className="text-[11px] text-slate-400">Puskesmas Primary Care &bull; SATUSEHAT FHIR</div>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-1.5">
            <NavLink to="/" end className={navLinkClass}>
              <LayoutDashboard className="h-3.5 w-3.5" /> Triage Queue
            </NavLink>
            <NavLink to="/intake" className={navLinkClass}>
              <Activity className="h-3.5 w-3.5" /> Clinical Intake
            </NavLink>
            <NavLink to="/inference" className={navLinkClass}>
              <Cpu className="h-3.5 w-3.5" /> CDSS &amp; Rules
            </NavLink>
            <NavLink to="/credibility" className={navLinkClass}>
              <ShieldCheck className="h-3.5 w-3.5" /> Credibility Lab
            </NavLink>
            <NavLink to="/sus" className={navLinkClass}>
              <ClipboardList className="h-3.5 w-3.5" /> SUS Usability
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
        <Routes>
          <Route
            path="/"
            element={
              <DashboardPage
                patients={patients}
                selectedId={activePatient.patient_id}
                onSelectPatient={handleSelectPatient}
              />
            }
          />
          <Route
            path="/intake"
            element={
              <IntakePage
                patient={activePatient}
                onChange={handleUpdatePatient}
                onRunCdss={() => navigate('/inference')}
              />
            }
          />
          <Route path="/inference" element={<InferencePage patient={activePatient} />} />
          <Route path="/credibility" element={<CredibilityPage />} />
          <Route path="/sus" element={<SusPage />} />
        </Routes>
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        CardioGuard CDSS &bull; Medical Informatics Final Project (Informatics IP, UII) &bull; Framingham 2008 + 28 Clinical Rules + UCI Cleveland Validation
      </footer>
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

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  HashRouter,
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  BarChart2,
  ClipboardCheck,
  CloudUpload,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Pill,
  Plus,
  Search,
  ShieldAlert,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import { PatientFacts, runForwardChaining } from './engine/cdss';
import {
  CLINICIANS,
  CLINICIAN_ORDER,
  ClinicVisit,
  ClinicianRole,
  CustomMedOrder,
  SoapNote,
  createNewVisit,
  formatTimeWib,
  getPatientInitials,
  loadSignedInRole,
  loadVisits,
  makeTimelineEvent,
  saveSignedInRole,
  saveVisits,
} from './data/clinicStore';
import { buildGroupedActions } from './utils/clinicalActions';
import { calculateAgeFromDob, defaultDobForAge, getTodayIso, normalizeDobToIso } from './utils/dob';
import { StaffLoginPage } from './pages/StaffLoginPage';
import { QueuePage } from './pages/QueuePage';
import { PharmacyQueuePage } from './pages/PharmacyQueuePage';
import { ReferralsQueuePage } from './pages/ReferralsQueuePage';
import { SatusehatQueuePage } from './pages/SatusehatQueuePage';
import { ChartTab, PatientChartPage } from './pages/PatientChartPage';
import { ValidationPage } from './pages/ValidationPage';
import { UsabilityPage } from './pages/UsabilityPage';

const RegisterModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onSubmit: (data: {
    name: string;
    dob: string;
    sex: 'M' | 'F';
    sbp: number;
    dbp: number;
    chiefComplaint: string;
    allergies: string;
    bpjsNo: string;
  }) => void;
}> = ({ open, onClose, onSubmit }) => {
  const [name, setName] = useState('');
  const [dob, setDob] = useState(() => defaultDobForAge(50));
  const [sex, setSex] = useState<'M' | 'F'>('M');
  const [sbp, setSbp] = useState(138);
  const [dbp, setDbp] = useState(86);
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [allergies, setAllergies] = useState('');
  const [bpjsNo, setBpjsNo] = useState('');

  if (!open) return null;

  const calculatedAge = calculateAgeFromDob(dob);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !dob) return;
    onSubmit({ name, dob, sex, sbp, dbp, chiefComplaint, allergies, bpjsNo });
    setName('');
    setDob(defaultDobForAge(50));
    setSex('M');
    setSbp(138);
    setDbp(86);
    setChiefComplaint('');
    setAllergies('');
    setBpjsNo('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="hero-risk-card rounded-none flex items-center justify-between px-5 py-4 text-white">
          <div>
            <h2 className="text-sm font-bold">Register New Patient</h2>
            <p className="text-[11px] text-teal-200">Check in patient to ILP Klaster 3 outpatient queue</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/15 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-3.5 p-5 text-xs">
          <label className="block font-medium text-slate-700">
            Full Name *
            <input
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Tn. Joko Susilo"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/15"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block font-medium text-slate-700">
              <span className="flex items-center justify-between gap-1">
                <span>Date of Birth *</span>
                <span className="rounded-full bg-teal-50 border border-teal-200 px-1.5 py-0.5 text-[10px] font-semibold text-teal-700">
                  Auto: {calculatedAge} yrs
                </span>
              </span>
              <input
                type="date"
                required
                min="1920-01-01"
                max={getTodayIso()}
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-clinical-mono"
              />
            </label>
            <label className="block font-medium text-slate-700">
              Sex
              <select
                value={sex}
                onChange={(e) => setSex(e.target.value as 'M' | 'F')}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="M">Male</option>
                <option value="F">Female</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block font-medium text-slate-700">
              Systolic BP (mmHg)
              <input
                type="number"
                min={80}
                max={240}
                value={sbp}
                onChange={(e) => setSbp(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-clinical-mono"
              />
            </label>
            <label className="block font-medium text-slate-700">
              Diastolic BP (mmHg)
              <input
                type="number"
                min={50}
                max={150}
                value={dbp}
                onChange={(e) => setDbp(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-clinical-mono"
              />
            </label>
          </div>

          <label className="block font-medium text-slate-700">
            Chief Complaint
            <input
              value={chiefComplaint}
              onChange={(e) => setChiefComplaint(e.target.value)}
              placeholder="e.g., Routine BP check, mild headache"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block font-medium text-slate-700">
              Allergies
              <input
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                placeholder="No Known Drug Allergies"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <label className="block font-medium text-slate-700">
              BPJS Number (optional)
              <input
                value={bpjsNo}
                onChange={(e) => setBpjsNo(e.target.value)}
                placeholder="Auto-generated if empty"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-clinical-mono"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:from-teal-700 hover:to-emerald-700 cursor-pointer"
            >
              Register &amp; Open Chart
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface ChartRouteWrapperProps {
  visits: ClinicVisit[];
  activeClinician: typeof CLINICIANS[ClinicianRole];
  onSelectLastChart: (id: string) => void;
  onSwitchRole: (role: ClinicianRole) => void;
  onUpdateFacts: (facts: PatientFacts) => void;
  onUpdateDob: (patientId: string, dobIso: string) => void;
  onSaveVitalsToTimeline: (patientId: string, summary: string) => void;
  onToggleAction: (patientId: string, actionId: string) => void;
  onSaveSoapNote: (patientId: string, note: SoapNote, finalize: boolean) => void;
  onAddCustomMed: (
    patientId: string,
    order: Omit<CustomMedOrder, 'id' | 'status' | 'orderedBy' | 'orderedAt'>
  ) => void;
  onMarkReadyForGp: (patientId: string) => void;
  onDispenseMeds: (patientId: string) => void;
  onRouteReferral: (patientId: string) => void;
  onAcceptReferral: (patientId: string) => void;
  onSyncSatusehat: (patientId: string) => void;
}

const VALID_TABS: ChartTab[] = ['summary', 'vitals', 'soap', 'meds', 'referral', 'rules'];

const ChartRouteWrapper: React.FC<ChartRouteWrapperProps> = ({
  visits,
  activeClinician,
  onSelectLastChart,
  onSwitchRole,
  onUpdateFacts,
  onUpdateDob,
  onSaveVitalsToTimeline,
  onToggleAction,
  onSaveSoapNote,
  onAddCustomMed,
  onMarkReadyForGp,
  onDispenseMeds,
  onRouteReferral,
  onAcceptReferral,
  onSyncSatusehat,
}) => {
  const { patientId } = useParams<{ patientId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab') as ChartTab | null;
  const activeTab: ChartTab = rawTab && VALID_TABS.includes(rawTab) ? rawTab : 'summary';

  const visit = visits.find((v) => v.facts.patient_id === patientId) ?? visits[0];

  useEffect(() => {
    if (visit) onSelectLastChart(visit.facts.patient_id);
  }, [visit, onSelectLastChart]);

  if (!visit) return null;
  const id = visit.facts.patient_id;

  return (
    <PatientChartPage
      visit={visit}
      activeTab={activeTab}
      activeClinician={activeClinician}
      onChangeTab={(nextTab) => setSearchParams({ tab: nextTab })}
      onSwitchRole={onSwitchRole}
      onUpdateFacts={onUpdateFacts}
      onUpdateDob={(dobIso) => onUpdateDob(id, dobIso)}
      onSaveVitalsToTimeline={(summary) => onSaveVitalsToTimeline(id, summary)}
      onToggleAction={(actionId) => onToggleAction(id, actionId)}
      onSaveSoapNote={(note, finalize) => onSaveSoapNote(id, note, finalize)}
      onAddCustomMed={(order) => onAddCustomMed(id, order)}
      onMarkReadyForGp={() => onMarkReadyForGp(id)}
      onDispenseMeds={() => onDispenseMeds(id)}
      onRouteReferral={() => onRouteReferral(id)}
      onAcceptReferral={() => onAcceptReferral(id)}
      onSyncSatusehat={() => onSyncSatusehat(id)}
    />
  );
};

const AppShell: React.FC = () => {
  const [visits, setVisits] = useState<ClinicVisit[]>(() => loadVisits());
  const [signedInRole, setSignedInRole] = useState<ClinicianRole | null>(() => loadSignedInRole());
  const [lastChartId, setLastChartId] = useState<string>(() => loadVisits()[0]?.facts.patient_id ?? 'PKM-YOG-2026-042');
  const [registerOpen, setRegisterOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('cardioguard_sidebar_collapsed_v1') === 'true';
    } catch {
      return false;
    }
  });
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const searchRef = useRef<HTMLDivElement>(null);
  const switchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem('cardioguard_sidebar_collapsed_v1', String(sidebarCollapsed));
    } catch {
      // ignore storage errors
    }
  }, [sidebarCollapsed]);

  useEffect(() => {
    saveVisits(visits);
  }, [visits]);

  useEffect(() => {
    saveSignedInRole(signedInRole);
  }, [signedInRole]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchFocused(false);
      if (switchRef.current && !switchRef.current.contains(e.target as Node)) setSwitcherOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const handleSignIn = (role: ClinicianRole) => {
    setSignedInRole(role);
    setSwitcherOpen(false);
    navigate(CLINICIANS[role].permissions.homeRoute);
  };

  const handleSwitchRoleInPlace = (role: ClinicianRole) => {
    setSignedInRole(role);
    setSwitcherOpen(false);
    setMobileNavOpen(false);
  };

  const handleSignOut = () => {
    setSignedInRole(null);
    setSwitcherOpen(false);
    navigate('/');
  };

  if (!signedInRole) {
    return <StaffLoginPage onSignIn={handleSignIn} />;
  }

  const activeClinician = CLINICIANS[signedInRole];
  const isPatientRoute = location.pathname.startsWith('/patient/');
  const routePatientId = isPatientRoute ? location.pathname.split('/')[2] : null;
  const activePatient =
    visits.find((v) => v.facts.patient_id === (routePatientId ?? lastChartId)) ?? visits[0];

  const currentChartTab: ChartTab = (() => {
    const params = new URLSearchParams(location.search);
    const t = params.get('tab') as ChartTab | null;
    return t && VALID_TABS.includes(t) ? t : 'summary';
  })();

  const activePatientFiredCount = activePatient
    ? runForwardChaining(activePatient.facts).fired_rules_count
    : 0;

  const activeVisitsBadge = visits.filter((v) => v.visitStatus !== 'Completed').length;
  const pharmacyBadge = visits.filter((v) => v.pharmacyStatus === 'Pending Dispense').length;
  const referralBadge = visits.filter((v) => {
    if (v.referralStatus === 'Referred') return true;
    if (v.referralStatus === 'Accepted') return false;
    const fc = runForwardChaining(v.facts);
    return fc.overall_risk_tier === 'High' || fc.fired_rules.some((r) => r.rule_id === 'R01' || r.rule_id === 'R26');
  }).length;
  const unsyncedBadge = visits.filter((v) => !v.fhirSynced).length;

  const searchMatches = (() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return visits.slice(0, 4);
    return visits.filter(
      (v) =>
        v.displayName.toLowerCase().includes(q) ||
        v.facts.patient_id.toLowerCase().includes(q) ||
        v.bpjsNo.toLowerCase().includes(q)
    );
  })();

  const openPatientChart = (patientId: string, tab?: string) => {
    setLastChartId(patientId);
    navigate(tab ? `/patient/${patientId}?tab=${tab}` : `/patient/${patientId}`);
    setMobileNavOpen(false);
    setSearchFocused(false);
    setGlobalQuery('');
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

  const handleUpdateDob = (patientId: string, rawDob: string) => {
    if (!activeClinician.permissions.canEditVitals) return;
    const dob = normalizeDobToIso(rawDob);
    const age = calculateAgeFromDob(dob);
    setVisits((prev) =>
      prev.map((v) =>
        v.facts.patient_id === patientId
          ? { ...v, dob, facts: { ...v.facts, dob, age } }
          : v
      )
    );
  };

  const handleSaveVitalsToTimeline = (patientId: string, summary: string) => {
    setVisits((prev) =>
      prev.map((v) => {
        if (v.facts.patient_id !== patientId) return v;
        const ev = makeTimelineEvent(activeClinician, 'Vitals & labs updated', summary, 'vitals');
        return { ...v, timeline: [ev, ...v.timeline] };
      })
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
    if (!activeClinician.permissions.canTriage) return;
    const stamp = formatTimeWib();
    setVisits((prev) =>
      prev.map((v) => {
        if (v.facts.patient_id !== patientId) return v;
        const ev = makeTimelineEvent(
          activeClinician,
          'Triage completed & sent to GP',
          `BP ${v.facts.sbp}/${v.facts.dbp} mmHg recorded and patient moved to Ready for GP.`,
          'triage',
          stamp
        );
        return { ...v, visitStatus: 'Ready for GP', triagedAt: stamp, timeline: [ev, ...v.timeline] };
      })
    );
  };

  const handleSaveSoapNote = (patientId: string, note: SoapNote, finalize: boolean) => {
    if (!activeClinician.permissions.canSignSoap) return;
    const stamp = formatTimeWib();
    setVisits((prev) =>
      prev.map((v) => {
        if (v.facts.patient_id !== patientId) return v;
        if (!finalize) {
          const ev = makeTimelineEvent(activeClinician, 'SOAP draft saved', 'Encounter progress note updated.', 'consult', stamp);
          return { ...v, soapNote: note, timeline: [ev, ...v.timeline] };
        }
        const fc = runForwardChaining(v.facts);
        const actions = buildGroupedActions(fc);
        const hasMeds = actions.some((a) => a.group === 'medications');
        const hasUrgentRef = fc.fired_rules.some((r) => r.rule_id === 'R01' || r.rule_id === 'R26');
        const ev = makeTimelineEvent(
          activeClinician,
          'Encounter signed & finalized',
          `SOAP note signed. ${hasMeds ? 'Rx routed to Pharmacy. ' : ''}${hasUrgentRef ? 'Urgent Sp.JP referral routed.' : ''}`.trim(),
          'consult',
          stamp
        );
        return {
          ...v,
          soapNote: note,
          visitStatus: 'Completed',
          triagedAt: v.triagedAt ?? stamp,
          signedBy: activeClinician.name,
          signedAt: stamp,
          pharmacyStatus: hasMeds && v.pharmacyStatus === 'None' ? 'Pending Dispense' : v.pharmacyStatus,
          referralStatus: hasUrgentRef && v.referralStatus === 'None' ? 'Referred' : v.referralStatus,
          timeline: [ev, ...v.timeline],
        };
      })
    );
  };

  const handleAddCustomMed = (
    patientId: string,
    order: Omit<CustomMedOrder, 'id' | 'status' | 'orderedBy' | 'orderedAt'>
  ) => {
    if (!activeClinician.permissions.canOrderMeds) return;
    const stamp = formatTimeWib();
    setVisits((prev) =>
      prev.map((v) => {
        if (v.facts.patient_id !== patientId) return v;
        const created: CustomMedOrder = {
          id: `med-${Date.now()}`,
          ...order,
          status: 'Ordered',
          orderedBy: activeClinician.name,
          orderedAt: stamp,
        };
        const ev = makeTimelineEvent(
          activeClinician,
          'Medication order added',
          `${created.drug} (${created.dosage}, ${created.frequency}) routed to Pharmacy.`,
          'rx',
          stamp
        );
        return {
          ...v,
          pharmacyStatus: 'Pending Dispense',
          customMedOrders: [created, ...v.customMedOrders],
          timeline: [ev, ...v.timeline],
        };
      })
    );
  };

  const handleDispenseMeds = (patientId: string) => {
    if (!activeClinician.permissions.canDispense) return;
    const stamp = formatTimeWib();
    setVisits((prev) =>
      prev.map((v) => {
        if (v.facts.patient_id !== patientId) return v;
        const ev = makeTimelineEvent(
          activeClinician,
          'Medications verified & dispensed',
          'Allergy screen, dosage timing, and adherence counseling completed.',
          'rx',
          stamp
        );
        return {
          ...v,
          pharmacyStatus: 'Dispensed',
          dispensedAt: stamp,
          customMedOrders: v.customMedOrders.map((m) => ({ ...m, status: 'Dispensed' })),
          timeline: [ev, ...v.timeline],
        };
      })
    );
  };

  const handleRouteReferral = (patientId: string) => {
    if (!activeClinician.permissions.canRouteReferral) return;
    const stamp = formatTimeWib();
    setVisits((prev) =>
      prev.map((v) => {
        if (v.facts.patient_id !== patientId) return v;
        const ev = makeTimelineEvent(
          activeClinician,
          'Referred to Cardiology (Sp.JP)',
          'Referral letter and ECG/Framingham risk summary sent to hospital inbox.',
          'referral',
          stamp
        );
        return { ...v, referralStatus: 'Referred', timeline: [ev, ...v.timeline] };
      })
    );
  };

  const handleAcceptReferral = (patientId: string) => {
    if (!activeClinician.permissions.canAcceptReferral) return;
    const stamp = formatTimeWib();
    setVisits((prev) =>
      prev.map((v) => {
        if (v.facts.patient_id !== patientId) return v;
        const ev = makeTimelineEvent(
          activeClinician,
          'Sp.JP referral accepted',
          'Patient scheduled for hospital cardiology consultation and workup.',
          'referral',
          stamp
        );
        return { ...v, referralStatus: 'Accepted', referralAcceptedAt: stamp, timeline: [ev, ...v.timeline] };
      })
    );
  };

  const handleSyncSatusehat = (patientId: string) => {
    if (!activeClinician.permissions.canSyncFhir) return;
    const stamp = formatTimeWib();
    setVisits((prev) =>
      prev.map((v) => {
        if (v.facts.patient_id !== patientId) return v;
        const ev = makeTimelineEvent(
          activeClinician,
          'SATUSEHAT FHIR R4 synced',
          'HL7 FHIR R4 Encounter, Observation, Condition & RiskAssessment bundle uploaded.',
          'fhir',
          stamp
        );
        return { ...v, fhirSynced: true, fhirSyncedAt: stamp, timeline: [ev, ...v.timeline] };
      })
    );
  };

  const handleRegister = (input: {
    name: string;
    dob: string;
    sex: 'M' | 'F';
    sbp: number;
    dbp: number;
    chiefComplaint: string;
    allergies: string;
    bpjsNo: string;
  }) => {
    const created = createNewVisit(visits.length, input);
    setVisits((prev) => [created, ...prev]);
    openPatientChart(created.facts.patient_id, 'summary');
  };

  const darkNavClass = (collapsed: boolean) => ({ isActive }: { isActive: boolean }) =>
    `relative flex items-center ${
      collapsed ? 'justify-center px-2 py-2.5' : 'justify-between gap-2 px-3 py-2.5'
    } rounded-xl text-[13px] font-medium transition-all ${
      isActive
        ? 'bg-teal-500/15 text-teal-300 ring-1 ring-teal-400/30 shadow-xs font-semibold'
        : 'text-slate-300 hover:bg-white/5 hover:text-white'
    }`;

  const chartRailItems: { key: ChartTab; label: string; icon: React.ReactNode; badge?: string }[] = [
    { key: 'summary', label: 'Patient Summary', icon: <LayoutDashboard className="h-4 w-4 shrink-0" /> },
    { key: 'vitals', label: 'Vitals, Labs & ECG', icon: <Activity className="h-4 w-4 shrink-0" /> },
    { key: 'soap', label: 'Clinical Note (SOAP)', icon: <FileText className="h-4 w-4 shrink-0" /> },
    { key: 'meds', label: 'Medications & Orders', icon: <Pill className="h-4 w-4 shrink-0" /> },
    { key: 'referral', label: 'Referrals & SATUSEHAT', icon: <CloudUpload className="h-4 w-4 shrink-0" /> },
    {
      key: 'rules',
      label: 'CDSS Rules',
      icon: <ShieldAlert className="h-4 w-4 shrink-0" />,
      badge: `${activePatientFiredCount}/28`,
    },
  ];

  const renderSidebar = (collapsed: boolean) => (
    <div className="midnight-sidebar flex h-full flex-col text-white">
      {/* Brand + Collapse Toggle */}
      <div
        className={`flex items-center border-b border-white/10 ${
          collapsed ? 'flex-col justify-center gap-2 px-2 py-3.5' : 'justify-between gap-2 px-4 py-4'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            navigate('/');
            setMobileNavOpen(false);
          }}
          title={collapsed ? 'CardioGuard EHR — Puskesmas Depok III' : undefined}
          className={`flex items-center text-left cursor-pointer ${
            collapsed ? 'justify-center' : 'min-w-0 gap-3'
          }`}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 to-emerald-600 text-white shadow-md shadow-teal-900/40">
            <Activity className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="truncate text-sm font-bold tracking-tight text-white">CardioGuard EHR</div>
              <div className="truncate text-[10px] font-medium text-teal-300/80">Puskesmas Depok III</div>
            </div>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSidebarCollapsed((prev) => !prev)}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition-colors hover:bg-white/15 hover:text-white cursor-pointer"
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
      </div>

      {/* Navigation */}
      <nav className={`flex flex-1 flex-col overflow-y-auto py-4 space-y-5 ${collapsed ? 'px-2' : 'px-3'}`}>
        {isPatientRoute && activePatient ? (
          <>
            <div>
              <button
                type="button"
                onClick={() => {
                  navigate('/');
                  setMobileNavOpen(false);
                }}
                title="Back to Clinic Queue"
                className={`mb-4 flex w-full items-center rounded-xl border border-white/10 bg-white/5 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer ${
                  collapsed ? 'justify-center p-2.5' : 'gap-2 px-3 py-2'
                }`}
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                {!collapsed && <span>Clinic Queue</span>}
              </button>
              {!collapsed && (
                <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                  Patient Chart
                </div>
              )}
              <div className="space-y-1">
                {chartRailItems.map((item) => {
                  const isActive = currentChartTab === item.key;
                  const tooltip = item.badge ? `${item.label} (${item.badge})` : item.label;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => openPatientChart(activePatient.facts.patient_id, item.key)}
                      title={collapsed ? tooltip : undefined}
                      className={`relative flex w-full items-center rounded-xl text-[13px] transition-all cursor-pointer ${
                        collapsed ? 'justify-center px-2 py-2.5' : 'justify-between gap-2 px-3 py-2.5 text-left'
                      } ${
                        isActive
                          ? 'bg-teal-500/15 text-teal-300 ring-1 ring-teal-400/30 shadow-xs font-semibold'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white font-medium'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        {item.icon}
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </span>
                      {item.badge && !collapsed && (
                        <span className="font-clinical-mono rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-teal-200">
                          {item.badge}
                        </span>
                      )}
                      {item.badge && collapsed && (
                        <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-teal-400 ring-2 ring-slate-900" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-white/10 pt-4">
              {!collapsed && (
                <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                  Clinic Modules
                </div>
              )}
              <div className="space-y-1">
                <NavLink
                  to="/pharmacy"
                  className={darkNavClass(collapsed)}
                  title={collapsed ? 'Pharmacy' : undefined}
                  onClick={() => setMobileNavOpen(false)}
                >
                  <span className="flex items-center gap-2.5">
                    <Pill className="h-4 w-4 shrink-0" />
                    {!collapsed && <span>Pharmacy</span>}
                  </span>
                </NavLink>
                <NavLink
                  to="/referrals"
                  className={darkNavClass(collapsed)}
                  title={collapsed ? 'Sp.JP Referrals' : undefined}
                  onClick={() => setMobileNavOpen(false)}
                >
                  <span className="flex items-center gap-2.5">
                    <Stethoscope className="h-4 w-4 shrink-0" />
                    {!collapsed && <span>Sp.JP Referrals</span>}
                  </span>
                </NavLink>
                <NavLink
                  to="/satusehat"
                  className={darkNavClass(collapsed)}
                  title={collapsed ? 'SATUSEHAT' : undefined}
                  onClick={() => setMobileNavOpen(false)}
                >
                  <span className="flex items-center gap-2.5">
                    <CloudUpload className="h-4 w-4 shrink-0" />
                    {!collapsed && <span>SATUSEHAT</span>}
                  </span>
                </NavLink>
              </div>
            </div>
          </>
        ) : (
          <>
            <div>
              {!collapsed && (
                <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                  Clinical Operations
                </div>
              )}
              <div className="space-y-1">
                <NavLink
                  to="/"
                  end
                  className={darkNavClass(collapsed)}
                  title={collapsed ? `Outpatient Queue${activeVisitsBadge > 0 ? ` (${activeVisitsBadge})` : ''}` : undefined}
                  onClick={() => setMobileNavOpen(false)}
                >
                  <span className="flex items-center gap-2.5">
                    <Users className="h-4 w-4 shrink-0" />
                    {!collapsed && <span>Outpatient Queue</span>}
                  </span>
                  {activeVisitsBadge > 0 &&
                    (collapsed ? (
                      <span className="font-clinical-mono absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-teal-500 px-1 text-[9px] font-bold text-slate-950 ring-2 ring-slate-900">
                        {activeVisitsBadge}
                      </span>
                    ) : (
                      <span className="font-clinical-mono rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-200">
                        {activeVisitsBadge}
                      </span>
                    ))}
                </NavLink>
                <NavLink
                  to="/pharmacy"
                  className={darkNavClass(collapsed)}
                  title={collapsed ? `Pharmacy Queue${pharmacyBadge > 0 ? ` (${pharmacyBadge})` : ''}` : undefined}
                  onClick={() => setMobileNavOpen(false)}
                >
                  <span className="flex items-center gap-2.5">
                    <Pill className="h-4 w-4 shrink-0" />
                    {!collapsed && <span>Pharmacy Queue</span>}
                  </span>
                  {pharmacyBadge > 0 &&
                    (collapsed ? (
                      <span className="font-clinical-mono absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 text-[9px] font-bold text-slate-950 ring-2 ring-slate-900">
                        {pharmacyBadge}
                      </span>
                    ) : (
                      <span className="font-clinical-mono rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                        {pharmacyBadge}
                      </span>
                    ))}
                </NavLink>
                <NavLink
                  to="/referrals"
                  className={darkNavClass(collapsed)}
                  title={collapsed ? `Sp.JP Referrals${referralBadge > 0 ? ` (${referralBadge})` : ''}` : undefined}
                  onClick={() => setMobileNavOpen(false)}
                >
                  <span className="flex items-center gap-2.5">
                    <Stethoscope className="h-4 w-4 shrink-0" />
                    {!collapsed && <span>Sp.JP Referrals</span>}
                  </span>
                  {referralBadge > 0 &&
                    (collapsed ? (
                      <span className="font-clinical-mono absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-400 px-1 text-[9px] font-bold text-slate-950 ring-2 ring-slate-900">
                        {referralBadge}
                      </span>
                    ) : (
                      <span className="font-clinical-mono rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
                        {referralBadge}
                      </span>
                    ))}
                </NavLink>
                <NavLink
                  to="/satusehat"
                  className={darkNavClass(collapsed)}
                  title={collapsed ? `SATUSEHAT${unsyncedBadge > 0 ? ` (${unsyncedBadge})` : ''}` : undefined}
                  onClick={() => setMobileNavOpen(false)}
                >
                  <span className="flex items-center gap-2.5">
                    <CloudUpload className="h-4 w-4 shrink-0" />
                    {!collapsed && <span>SATUSEHAT</span>}
                  </span>
                  {unsyncedBadge > 0 &&
                    (collapsed ? (
                      <span className="font-clinical-mono absolute -top-0.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-indigo-400 px-1 text-[9px] font-bold text-slate-950 ring-2 ring-slate-900">
                        {unsyncedBadge}
                      </span>
                    ) : (
                      <span className="font-clinical-mono rounded-full bg-indigo-500/20 px-2 py-0.5 text-[10px] font-semibold text-indigo-300">
                        {unsyncedBadge}
                      </span>
                    ))}
                </NavLink>
              </div>
            </div>

            <div className="border-t border-white/10 pt-4">
              {!collapsed && (
                <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                  Quality &amp; Evaluation
                </div>
              )}
              <div className="space-y-1">
                <NavLink
                  to="/validation"
                  className={darkNavClass(collapsed)}
                  title={collapsed ? 'Model Validation' : undefined}
                  onClick={() => setMobileNavOpen(false)}
                >
                  <span className="flex items-center gap-2.5">
                    <BarChart2 className="h-4 w-4 shrink-0" />
                    {!collapsed && <span>Model Validation</span>}
                  </span>
                </NavLink>
                <NavLink
                  to="/usability"
                  className={darkNavClass(collapsed)}
                  title={collapsed ? 'Usability (SUS)' : undefined}
                  onClick={() => setMobileNavOpen(false)}
                >
                  <span className="flex items-center gap-2.5">
                    <ClipboardCheck className="h-4 w-4 shrink-0" />
                    {!collapsed && <span>Usability (SUS)</span>}
                  </span>
                </NavLink>
              </div>
            </div>

            {!collapsed && activePatient && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => openPatientChart(activePatient.facts.patient_id, 'summary')}
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-left hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Last Opened Chart
                  </div>
                  <div className="mt-0.5 truncate text-xs font-bold text-white">
                    {activePatient.displayName}
                  </div>
                  <div className="font-clinical-mono text-[10px] text-teal-300/80">
                    {activePatient.facts.patient_id}
                  </div>
                </button>
              </div>
            )}
          </>
        )}
      </nav>

      {/* Pinned Bottom Active Staff Card + Quick Switch User */}
      <div ref={switchRef} className={`relative border-t border-white/10 ${collapsed ? 'p-2' : 'p-3'}`}>
        {switcherOpen && (
          <div
            className={`absolute bottom-full mb-2 overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl z-50 ${
              collapsed ? 'left-2 w-[232px]' : 'left-3 right-3'
            }`}
          >
            <div className="border-b border-white/10 px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Switch Signed-In Role
            </div>
            {CLINICIAN_ORDER.map((rKey) => {
              const p = CLINICIANS[rKey];
              const active = rKey === signedInRole;
              return (
                <button
                  key={rKey}
                  type="button"
                  onClick={() => handleSignIn(rKey)}
                  className={`flex w-full items-center gap-2.5 border-b border-white/5 px-3 py-2 text-left text-xs hover:bg-white/10 cursor-pointer ${
                    active ? 'bg-teal-500/15 text-teal-200' : 'text-slate-200'
                  }`}
                >
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br ${p.accentFrom} ${p.accentTo} text-[10px] font-bold text-white`}>
                    {p.initials}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{p.title}</div>
                    <div className="truncate text-[10px] text-slate-400">{p.name}</div>
                  </div>
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleSignOut}
              className="flex w-full items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/15 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" /> Return to Staff Login Screen
            </button>
          </div>
        )}

        {collapsed ? (
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => setSwitcherOpen((prev) => !prev)}
              title={`${activeClinician.name} (${activeClinician.title}) — Switch User`}
              className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${activeClinician.accentFrom} ${activeClinician.accentTo} text-xs font-bold text-white shadow-sm ring-1 ring-white/20 hover:ring-teal-300/60 cursor-pointer`}
            >
              {activeClinician.initials}
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign Out"
              aria-label="Sign Out"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
            <div className="flex items-center gap-2.5">
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${activeClinician.accentFrom} ${activeClinician.accentTo} text-xs font-bold text-white shadow-sm`}
              >
                {activeClinician.initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-bold text-white">{activeClinician.name}</div>
                <div className="truncate text-[10px] text-slate-400">{activeClinician.title}</div>
              </div>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setSwitcherOpen((prev) => !prev)}
                className="rounded-lg bg-white/10 py-1.5 text-[10px] font-semibold text-white hover:bg-white/20 cursor-pointer"
              >
                Switch User
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-lg border border-white/10 py-1.5 text-[10px] font-semibold text-slate-300 hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen">
      {/* Desktop Midnight Sidebar */}
      <aside
        className={`hidden shrink-0 transition-[width] duration-200 lg:fixed lg:inset-y-0 lg:z-40 lg:flex lg:flex-col no-print ${
          sidebarCollapsed ? 'w-[72px]' : 'w-[244px]'
        }`}
      >
        {renderSidebar(sidebarCollapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setMobileNavOpen(false)} />
          <div className="relative z-10 flex w-[256px] flex-col">{renderSidebar(false)}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div
        className={`flex min-w-0 flex-1 flex-col transition-[padding] duration-200 ${
          sidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-[244px]'
        }`}
      >
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-md shadow-2xs sm:px-6 no-print">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div ref={searchRef} className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={globalQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Search patient name, RM, or BPJS..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/90 py-1.5 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/15"
              />
              {searchFocused && (
                <div className="absolute left-0 right-0 top-full mt-1.5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                  {searchMatches.length === 0 ? (
                    <div className="px-4 py-3 text-xs text-slate-500">No matching patients found.</div>
                  ) : (
                    searchMatches.map((v) => (
                      <button
                        key={v.facts.patient_id}
                        type="button"
                        onClick={() => openPatientChart(v.facts.patient_id, 'summary')}
                        className="flex w-full items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5 text-left text-xs hover:bg-teal-50 last:border-b-0 cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-teal-100 text-[10px] font-bold text-teal-800">
                            {getPatientInitials(v.displayName)}
                          </span>
                          <span className="truncate font-semibold text-slate-900">{v.displayName}</span>
                        </span>
                        <span className="font-clinical-mono shrink-0 text-[10px] text-slate-500">
                          {v.facts.patient_id}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className={`hidden sm:inline-flex items-center rounded-full border px-3 py-1 text-[11px] font-semibold ${activeClinician.badgeClass}`}>
              {activeClinician.title}
            </span>
            {activeClinician.permissions.canRegister && (
              <button
                type="button"
                onClick={() => setRegisterOpen(true)}
                className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-teal-700 transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">New Patient</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <div className="mx-auto max-w-[1380px]">
            <Routes>
              <Route
                path="/"
                element={
                  <QueuePage
                    visits={visits}
                    activeClinician={activeClinician}
                    onOpenChart={openPatientChart}
                    onRegisterClick={() => setRegisterOpen(true)}
                  />
                }
              />
              <Route
                path="/pharmacy"
                element={
                  <PharmacyQueuePage
                    visits={visits}
                    activeClinician={activeClinician}
                    onDispense={handleDispenseMeds}
                    onOpenChart={openPatientChart}
                    onSwitchRole={handleSwitchRoleInPlace}
                  />
                }
              />
              <Route
                path="/referrals"
                element={
                  <ReferralsQueuePage
                    visits={visits}
                    activeClinician={activeClinician}
                    onAcceptReferral={handleAcceptReferral}
                    onOpenChart={openPatientChart}
                    onSwitchRole={handleSwitchRoleInPlace}
                  />
                }
              />
              <Route
                path="/satusehat"
                element={
                  <SatusehatQueuePage
                    visits={visits}
                    activeClinician={activeClinician}
                    onSync={handleSyncSatusehat}
                    onOpenChart={openPatientChart}
                    onSwitchRole={handleSwitchRoleInPlace}
                  />
                }
              />
              <Route
                path="/patient/:patientId"
                element={
                  <ChartRouteWrapper
                    visits={visits}
                    activeClinician={activeClinician}
                    onSelectLastChart={setLastChartId}
                    onSwitchRole={handleSwitchRoleInPlace}
                    onUpdateFacts={handleUpdateFacts}
                    onUpdateDob={handleUpdateDob}
                    onSaveVitalsToTimeline={handleSaveVitalsToTimeline}
                    onToggleAction={handleToggleAction}
                    onSaveSoapNote={handleSaveSoapNote}
                    onAddCustomMed={handleAddCustomMed}
                    onMarkReadyForGp={handleMarkReadyForGp}
                    onDispenseMeds={handleDispenseMeds}
                    onRouteReferral={handleRouteReferral}
                    onAcceptReferral={handleAcceptReferral}
                    onSyncSatusehat={handleSyncSatusehat}
                  />
                }
              />
              <Route path="/validation" element={<ValidationPage />} />
              <Route path="/usability" element={<UsabilityPage />} />
            </Routes>
          </div>
        </main>
      </div>

      <RegisterModal open={registerOpen} onClose={() => setRegisterOpen(false)} onSubmit={handleRegister} />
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

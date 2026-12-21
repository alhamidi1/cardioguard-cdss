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
  ChevronDown,
  ClipboardCheck,
  CloudUpload,
  FileText,
  LayoutDashboard,
  Menu,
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
  ClinicVisit,
  ClinicianRole,
  CustomMedOrder,
  SoapNote,
  createNewVisit,
  formatTimeWib,
  getPatientInitials,
  loadActiveClinician,
  loadVisits,
  makeTimelineEvent,
  saveActiveClinician,
  saveVisits,
} from './data/clinicStore';
import { buildGroupedActions } from './utils/clinicalActions';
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
    age: number;
    sex: 'M' | 'F';
    sbp: number;
    dbp: number;
    chiefComplaint: string;
    allergies: string;
    bpjsNo: string;
  }) => void;
}> = ({ open, onClose, onSubmit }) => {
  const [name, setName] = useState('');
  const [age, setAge] = useState(50);
  const [sex, setSex] = useState<'M' | 'F'>('M');
  const [sbp, setSbp] = useState(138);
  const [dbp, setDbp] = useState(86);
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [allergies, setAllergies] = useState('');
  const [bpjsNo, setBpjsNo] = useState('');

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSubmit({ name, age, sex, sbp, dbp, chiefComplaint, allergies, bpjsNo });
    setName('');
    setAge(50);
    setSex('M');
    setSbp(138);
    setDbp(86);
    setChiefComplaint('');
    setAllergies('');
    setBpjsNo('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
      <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#004b4d] px-5 py-3.5 text-white">
          <div>
            <h2 className="text-sm font-bold">Register New Patient</h2>
            <p className="text-[11px] text-teal-100">Check in patient to ILP Klaster 3 outpatient queue</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-teal-100 hover:bg-white/15 hover:text-white cursor-pointer"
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
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block font-medium text-slate-700">
              Age (years)
              <input
                type="number"
                min={20}
                max={85}
                value={age}
                onChange={(e) => setAge(Number(e.target.value))}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-clinical-mono focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
              />
            </label>
            <label className="block font-medium text-slate-700">
              Sex
              <select
                value={sex}
                onChange={(e) => setSex(e.target.value as 'M' | 'F')}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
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
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-clinical-mono focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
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
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-clinical-mono focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
              />
            </label>
          </div>

          <label className="block font-medium text-slate-700">
            Chief Complaint
            <input
              value={chiefComplaint}
              onChange={(e) => setChiefComplaint(e.target.value)}
              placeholder="e.g., Routine BP check, mild headache"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block font-medium text-slate-700">
              Allergies (comma-separated)
              <input
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                placeholder="No Known Drug Allergies"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
              />
            </label>
            <label className="block font-medium text-slate-700">
              BPJS Number (optional)
              <input
                value={bpjsNo}
                onChange={(e) => setBpjsNo(e.target.value)}
                placeholder="Auto-generated if empty"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-clinical-mono focus:border-[#005d5d] focus:outline-none focus:ring-1 focus:ring-[#005d5d]"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-[#005d5d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#004b4d] cursor-pointer"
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
  onUpdateFacts: (facts: PatientFacts) => void;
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
  onUpdateFacts,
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
      onUpdateFacts={onUpdateFacts}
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
  const [clinicianRole, setClinicianRole] = useState<ClinicianRole>(() => loadActiveClinician());
  const [lastChartId, setLastChartId] = useState<string>(() => loadVisits()[0]?.facts.patient_id ?? 'PKM-YOG-2026-042');
  const [registerOpen, setRegisterOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [clinicianMenuOpen, setClinicianMenuOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const searchRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const activeClinician = CLINICIANS[clinicianRole];

  useEffect(() => {
    saveVisits(visits);
  }, [visits]);

  useEffect(() => {
    saveActiveClinician(clinicianRole);
  }, [clinicianRole]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchFocused(false);
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setClinicianMenuOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const isPatientRoute = location.pathname.startsWith('/patient/');
  const routePatientId = isPatientRoute ? location.pathname.split('/')[2] : null;
  const activePatient = useMemo(
    () => visits.find((v) => v.facts.patient_id === (routePatientId ?? lastChartId)) ?? visits[0],
    [visits, routePatientId, lastChartId]
  );

  const currentChartTab = useMemo<ChartTab>(() => {
    const params = new URLSearchParams(location.search);
    const t = params.get('tab') as ChartTab | null;
    return t && VALID_TABS.includes(t) ? t : 'summary';
  }, [location.search]);

  const activePatientFiredCount = useMemo(() => {
    if (!activePatient) return 0;
    return runForwardChaining(activePatient.facts).fired_rules_count;
  }, [activePatient]);

  // Live module badges
  const activeVisitsBadge = visits.filter((v) => v.visitStatus !== 'Completed').length;
  const pharmacyBadge = visits.filter((v) => v.pharmacyStatus === 'Pending Dispense').length;
  const referralBadge = useMemo(
    () =>
      visits.filter((v) => {
        if (v.referralStatus === 'Referred') return true;
        if (v.referralStatus === 'Accepted') return false;
        const fc = runForwardChaining(v.facts);
        return fc.overall_risk_tier === 'High' || fc.fired_rules.some((r) => r.rule_id === 'R01' || r.rule_id === 'R26');
      }).length,
    [visits]
  );
  const unsyncedBadge = visits.filter((v) => !v.fhirSynced).length;

  const searchMatches = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q) return visits.slice(0, 4);
    return visits.filter(
      (v) =>
        v.displayName.toLowerCase().includes(q) ||
        v.facts.patient_id.toLowerCase().includes(q) ||
        v.bpjsNo.toLowerCase().includes(q)
    );
  }, [visits, globalQuery]);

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
    const stamp = formatTimeWib();
    setVisits((prev) =>
      prev.map((v) => {
        if (v.facts.patient_id !== patientId) return v;
        const ev = makeTimelineEvent(
          CLINICIANS.nurse,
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
          pharmacyStatus: v.pharmacyStatus === 'Dispensed' ? 'Pending Dispense' : 'Pending Dispense',
          customMedOrders: [created, ...v.customMedOrders],
          timeline: [ev, ...v.timeline],
        };
      })
    );
  };

  const handleDispenseMeds = (patientId: string) => {
    const stamp = formatTimeWib();
    setVisits((prev) =>
      prev.map((v) => {
        if (v.facts.patient_id !== patientId) return v;
        const ev = makeTimelineEvent(
          CLINICIANS.pharmacist,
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
    const stamp = formatTimeWib();
    setVisits((prev) =>
      prev.map((v) => {
        if (v.facts.patient_id !== patientId) return v;
        const ev = makeTimelineEvent(
          CLINICIANS.cardiologist,
          'Sp.JP referral accepted',
          'Patient scheduled for hospital cardiology consultation and workup.',
          'referral',
          stamp
        );
        return {
          ...v,
          referralStatus: 'Accepted',
          referralAcceptedAt: stamp,
          timeline: [ev, ...v.timeline],
        };
      })
    );
  };

  const handleSyncSatusehat = (patientId: string) => {
    const stamp = formatTimeWib();
    setVisits((prev) =>
      prev.map((v) => {
        if (v.facts.patient_id !== patientId) return v;
        const ev = makeTimelineEvent(
          CLINICIANS.admin,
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
    age: number;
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

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center justify-between gap-2 rounded-md px-3 py-2 text-[13px] font-medium transition-colors ${
      isActive
        ? 'bg-teal-50 text-[#005d5d] border-l-2 border-[#005d5d] rounded-l-none -ml-px font-semibold'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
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

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      {isPatientRoute && activePatient ? (
        <nav className="flex flex-1 flex-col overflow-y-auto px-3 py-4 space-y-5">
          <div>
            <button
              type="button"
              onClick={() => {
                navigate('/');
                setMobileNavOpen(false);
              }}
              className="mb-3 flex w-full items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Clinic Queue
            </button>

            <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Patient Chart
            </div>
            <div className="space-y-0.5">
              {chartRailItems.map((item) => {
                const isActive = currentChartTab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => openPatientChart(activePatient.facts.patient_id, item.key)}
                    className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-[13px] transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-teal-50 text-[#005d5d] border-l-2 border-[#005d5d] rounded-l-none -ml-px font-semibold'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      {item.icon}
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge && (
                      <span className="font-clinical-mono rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Clinic Modules
            </div>
            <div className="space-y-0.5">
              <NavLink to="/pharmacy" className={navClass} onClick={() => setMobileNavOpen(false)}>
                <span className="flex items-center gap-2.5">
                  <Pill className="h-4 w-4 shrink-0" /> Pharmacy Queue
                </span>
              </NavLink>
              <NavLink to="/referrals" className={navClass} onClick={() => setMobileNavOpen(false)}>
                <span className="flex items-center gap-2.5">
                  <Stethoscope className="h-4 w-4 shrink-0" /> Sp.JP Referrals
                </span>
              </NavLink>
              <NavLink to="/satusehat" className={navClass} onClick={() => setMobileNavOpen(false)}>
                <span className="flex items-center gap-2.5">
                  <CloudUpload className="h-4 w-4 shrink-0" /> SATUSEHAT Sync
                </span>
              </NavLink>
              <NavLink to="/validation" className={navClass} onClick={() => setMobileNavOpen(false)}>
                <span className="flex items-center gap-2.5">
                  <BarChart2 className="h-4 w-4 shrink-0" /> Model Validation
                </span>
              </NavLink>
            </div>
          </div>
        </nav>
      ) : (
        <nav className="flex flex-1 flex-col overflow-y-auto px-3 py-4 space-y-5">
          <div>
            <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Clinical Operations
            </div>
            <div className="space-y-0.5">
              <NavLink to="/" end className={navClass} onClick={() => setMobileNavOpen(false)}>
                <span className="flex items-center gap-2.5">
                  <Users className="h-4 w-4 shrink-0" /> Outpatient Queue
                </span>
                {activeVisitsBadge > 0 && (
                  <span className="font-clinical-mono rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                    {activeVisitsBadge}
                  </span>
                )}
              </NavLink>
              <NavLink to="/pharmacy" className={navClass} onClick={() => setMobileNavOpen(false)}>
                <span className="flex items-center gap-2.5">
                  <Pill className="h-4 w-4 shrink-0" /> Pharmacy Queue
                </span>
                {pharmacyBadge > 0 && (
                  <span className="font-clinical-mono rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                    {pharmacyBadge}
                  </span>
                )}
              </NavLink>
              <NavLink to="/referrals" className={navClass} onClick={() => setMobileNavOpen(false)}>
                <span className="flex items-center gap-2.5">
                  <Stethoscope className="h-4 w-4 shrink-0" /> Sp.JP Referrals
                </span>
                {referralBadge > 0 && (
                  <span className="font-clinical-mono rounded bg-red-50 border border-red-200 px-1.5 py-0.5 text-[10px] font-semibold text-red-700">
                    {referralBadge}
                  </span>
                )}
              </NavLink>
              <NavLink to="/satusehat" className={navClass} onClick={() => setMobileNavOpen(false)}>
                <span className="flex items-center gap-2.5">
                  <CloudUpload className="h-4 w-4 shrink-0" /> SATUSEHAT
                </span>
                {unsyncedBadge > 0 && (
                  <span className="font-clinical-mono rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                    {unsyncedBadge}
                  </span>
                )}
              </NavLink>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Quality &amp; Evaluation
            </div>
            <div className="space-y-0.5">
              <NavLink to="/validation" className={navClass} onClick={() => setMobileNavOpen(false)}>
                <span className="flex items-center gap-2.5">
                  <BarChart2 className="h-4 w-4 shrink-0" /> Model Validation
                </span>
              </NavLink>
              <NavLink to="/usability" className={navClass} onClick={() => setMobileNavOpen(false)}>
                <span className="flex items-center gap-2.5">
                  <ClipboardCheck className="h-4 w-4 shrink-0" /> Usability Survey (SUS)
                </span>
              </NavLink>
            </div>
          </div>

          {activePatient && (
            <div className="mt-auto pt-4">
              <button
                type="button"
                onClick={() => openPatientChart(activePatient.facts.patient_id, 'summary')}
                className="w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-left hover:border-[#005d5d] transition-colors cursor-pointer"
              >
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Last Opened Chart
                </div>
                <div className="mt-0.5 truncate text-xs font-semibold text-slate-900">
                  {activePatient.displayName}
                </div>
                <div className="font-clinical-mono text-[10px] text-slate-500">
                  {activePatient.facts.patient_id}
                </div>
              </button>
            </div>
          )}
        </nav>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f4f6f7] text-slate-900">
      {/* GLOBAL OPENMRS O3 DEEP CLINICAL TEAL HEADER */}
      <header className="fixed inset-x-0 top-0 z-40 flex h-12 items-center justify-between gap-3 bg-[#004b4d] px-3 sm:px-4 text-white no-print">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className="rounded p-1.5 text-teal-100 hover:bg-white/10 lg:hidden cursor-pointer"
            aria-label="Open navigation"
          >
            <Menu className="h-4.5 w-4.5" />
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2 text-left cursor-pointer"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded bg-white/15 text-white">
              <Activity className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold tracking-tight">CardioGuard EHR</span>
          </button>
          <span className="hidden h-4 w-px bg-white/20 md:block" />
          <span className="hidden truncate text-xs text-teal-100/90 md:block">
            Puskesmas Depok III &bull; Klaster 3
          </span>
        </div>

        {/* Global Patient Quick-Search */}
        <div ref={searchRef} className="relative hidden flex-1 max-w-md md:block">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-teal-200" />
          <input
            value={globalQuery}
            onFocus={() => setSearchFocused(true)}
            onChange={(e) => setGlobalQuery(e.target.value)}
            placeholder="Search patient name, RM, or BPJS..."
            className="w-full rounded border border-white/15 bg-white/10 py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-teal-200/80 focus:border-white/40 focus:bg-white/15 focus:outline-none"
          />
          {searchFocused && (
            <div className="absolute left-0 right-0 top-full mt-1 overflow-hidden rounded-md border border-slate-200 bg-white text-slate-900 shadow-lg">
              {searchMatches.length === 0 ? (
                <div className="px-3 py-2.5 text-xs text-slate-500">No matching patients found.</div>
              ) : (
                searchMatches.map((v) => (
                  <button
                    key={v.facts.patient_id}
                    type="button"
                    onClick={() => openPatientChart(v.facts.patient_id, 'summary')}
                    className="flex w-full items-center justify-between gap-2 border-b border-slate-100 px-3 py-2 text-left text-xs hover:bg-teal-50 last:border-b-0 cursor-pointer"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-teal-50 text-[10px] font-bold text-[#005d5d]">
                        {getPatientInitials(v.displayName)}
                      </span>
                      <span className="truncate font-semibold">{v.displayName}</span>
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

        {/* Right Actions: Register + Clinician Badge Switcher */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setRegisterOpen(true)}
            className="inline-flex items-center gap-1 rounded bg-white/15 border border-white/25 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/25 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Register Patient</span>
          </button>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setClinicianMenuOpen((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded bg-[#003b3d] border border-white/15 px-2.5 py-1 text-xs text-white hover:bg-white/15 cursor-pointer"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal-200 text-[10px] font-bold text-[#004b4d]">
                {activeClinician.initials}
              </span>
              <span className="hidden max-w-[140px] truncate font-medium lg:inline">
                {activeClinician.name} ({activeClinician.shortRole})
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-teal-200" />
            </button>

            {clinicianMenuOpen && (
              <div className="absolute right-0 top-full mt-1 w-64 overflow-hidden rounded-md border border-slate-200 bg-white text-slate-900 shadow-lg">
                <div className="border-b border-slate-100 bg-slate-50 px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Active Clinician Attribution
                </div>
                {(Object.keys(CLINICIANS) as ClinicianRole[]).map((roleKey) => {
                  const prof = CLINICIANS[roleKey];
                  const selected = roleKey === clinicianRole;
                  return (
                    <button
                      key={roleKey}
                      type="button"
                      onClick={() => {
                        setClinicianRole(roleKey);
                        setClinicianMenuOpen(false);
                      }}
                      className={`flex w-full items-center gap-2.5 border-b border-slate-100 px-3 py-2 text-left text-xs last:border-b-0 hover:bg-teal-50 cursor-pointer ${
                        selected ? 'bg-teal-50/70' : 'bg-white'
                      }`}
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-100 text-[10px] font-bold text-[#005d5d]">
                        {prof.initials}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-semibold text-slate-900">{prof.name}</div>
                        <div className="truncate text-[10px] text-slate-500">{prof.unit}</div>
                      </div>
                    </button>
                  );
                })}
                <div className="bg-slate-50 px-3 py-1.5 text-[10px] text-slate-500">
                  All modules stay accessible during clinical review.
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* BODY BELOW FIXED HEADER */}
      <div className="flex pt-12 min-h-screen">
        <aside className="hidden w-[228px] shrink-0 border-r border-slate-200 bg-white lg:fixed lg:bottom-0 lg:top-12 lg:flex lg:flex-col no-print">
          {sidebarContent}
        </aside>

        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileNavOpen(false)} />
            <div className="relative z-10 flex w-[248px] flex-col border-r border-slate-200 bg-white pt-12">
              {sidebarContent}
            </div>
          </div>
        )}

        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:pl-[252px]">
          <div className="mx-auto max-w-[1360px]">
            <Routes>
              <Route
                path="/"
                element={
                  <QueuePage
                    visits={visits}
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
                    onDispense={handleDispenseMeds}
                    onOpenChart={openPatientChart}
                  />
                }
              />
              <Route
                path="/referrals"
                element={
                  <ReferralsQueuePage
                    visits={visits}
                    onAcceptReferral={handleAcceptReferral}
                    onOpenChart={openPatientChart}
                  />
                }
              />
              <Route
                path="/satusehat"
                element={
                  <SatusehatQueuePage
                    visits={visits}
                    onSync={handleSyncSatusehat}
                    onOpenChart={openPatientChart}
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
                    onUpdateFacts={handleUpdateFacts}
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

import { ForwardChainingResult, PatientFacts } from '../engine/cdss';

export type ActionGroupKey = 'referral' | 'medications' | 'lifestyle' | 'monitoring';

export interface ClinicalActionItem {
  id: string;
  group: ActionGroupKey;
  title: string;
  detail: string;
  priority: 'urgent' | 'high' | 'routine';
  sourceRules: string[];
}

export const ACTION_GROUP_LABELS: Record<ActionGroupKey, { label: string; short: string }> = {
  referral: { label: 'Urgent Referral', short: 'Referral' },
  medications: { label: 'Medications', short: 'Meds' },
  lifestyle: { label: 'Lifestyle & Counseling', short: 'Lifestyle' },
  monitoring: { label: 'Monitoring & Follow-Up', short: 'Follow-Up' },
};

/**
 * Collapses the 18+ raw per-rule strings into concise, deduplicated,
 * plain-English clinical actions suitable for a busy Puskesmas consultation.
 */
export function buildGroupedActions(fc: ForwardChainingResult): ClinicalActionItem[] {
  const fired = new Set(fc.fired_rules.map((r) => r.rule_id));
  const items: ClinicalActionItem[] = [];

  // 1. Referral & Emergency Escalation
  if (fired.has('R01')) {
    items.push({
      id: 'act-bp-crisis',
      group: 'referral',
      title: 'Immediate Emergency BP Stabilisation & Hospital Referral',
      detail: 'Blood pressure is in crisis range (≥180/120 mmHg). Check for chest pain, stroke signs, or shortness of breath and refer immediately.',
      priority: 'urgent',
      sourceRules: ['R01'],
    });
  }
  if (fired.has('R26')) {
    items.push({
      id: 'act-spjp-ref',
      group: 'referral',
      title: 'Refer to Heart Specialist (SpJP)',
      detail: 'High 10-year risk or concerning chest pain / ECG findings. Send referral summary with recent ECG and lab panel.',
      priority: 'urgent',
      sourceRules: ['R26'],
    });
  }
  if (fired.has('R22') || fired.has('R23') || fired.has('R24')) {
    const src = ['R22', 'R23', 'R24'].filter((id) => fired.has(id));
    items.push({
      id: 'act-ecg-workup',
      group: 'referral',
      title: 'Perform 12-Lead ECG & Restrict Heavy Exercise',
      detail: 'Possible reduced blood flow to the heart based on chest pain or stress-test findings. Arrange cardiology checkup.',
      priority: 'urgent',
      sourceRules: src,
    });
  }

  // 2. Medications
  if (fired.has('R05')) {
    items.push({
      id: 'act-bp-stepup',
      group: 'medications',
      title: 'Review BP Medicine Adherence & Adjust Dose',
      detail: 'Blood pressure remains above target (≥140/90 mmHg) despite current medicine. Confirm daily use and consider adding a second drug.',
      priority: 'high',
      sourceRules: ['R05'],
    });
  } else if (fired.has('R02')) {
    items.push({
      id: 'act-bp-dual',
      group: 'medications',
      title: 'Start Dual Blood Pressure Therapy',
      detail: 'Stage 2 hypertension (160–179 / 100–119 mmHg). Initiate two-drug therapy (e.g., ACEi/ARB + CCB) per PERKI guideline.',
      priority: 'high',
      sourceRules: ['R02', 'R21'],
    });
  } else if (fired.has('R03') || fired.has('R21')) {
    items.push({
      id: 'act-bp-start',
      group: 'medications',
      title: 'Start / Titrate Blood Pressure Medicine',
      detail: 'Target BP below 130–140 / 80–90 mmHg based on overall heart risk level.',
      priority: 'high',
      sourceRules: ['R03', 'R21'].filter((id) => fired.has(id)),
    });
  }

  if (fired.has('R06')) {
    items.push({
      id: 'act-statin-high',
      group: 'medications',
      title: 'Start High-Intensity Statin (Cholesterol Medicine)',
      detail: 'Total cholesterol ≥280 mg/dL. Begin high-dose statin and check family history of high cholesterol.',
      priority: 'high',
      sourceRules: ['R06', 'R20'],
    });
  } else if (fired.has('R07') || fired.has('R20')) {
    items.push({
      id: 'act-statin-mod',
      group: 'medications',
      title: 'Start Moderate-Intensity Statin',
      detail: 'Indicated by elevated cholesterol, diabetes (age ≥40), or 10-year heart risk ≥10%.',
      priority: 'high',
      sourceRules: ['R07', 'R20'].filter((id) => fired.has(id)),
    });
  }

  // 3. Lifestyle & Counseling
  if (fired.has('R14')) {
    items.push({
      id: 'act-smoke',
      group: 'lifestyle',
      title: 'Smoking Cessation Counseling',
      detail: 'Provide brief quit-smoking plan and refer to the Puskesmas stop-smoking clinic (UBM).',
      priority: 'routine',
      sourceRules: ['R14'],
    });
  }
  if (fired.has('R04') || fired.has('R08') || fired.has('R09') || fired.has('R12') || fired.has('R13')) {
    const src = ['R04', 'R08', 'R09', 'R12', 'R13'].filter((id) => fired.has(id));
    items.push({
      id: 'act-diet-exercise',
      group: 'lifestyle',
      title: 'Heart-Healthy Diet, Salt Reduction & Regular Exercise',
      detail: 'Cut daily salt and saturated fat, aim for 150 min/week of light-to-moderate walking, and support gradual weight control.',
      priority: 'routine',
      sourceRules: src,
    });
  }
  if (fired.has('R10') || fired.has('R11')) {
    items.push({
      id: 'act-sugar',
      group: 'lifestyle',
      title: fired.has('R10') ? 'Enroll in Diabetes Care (Prolanis DM)' : 'Prediabetes Sugar Prevention Plan',
      detail: fired.has('R10')
        ? 'Check HbA1c and urine/kidney markers; aim for balanced meals and steady glucose control.'
        : 'Repeat fasting blood sugar in 6 months and focus on weight and diet habits.',
      priority: fired.has('R10') ? 'high' : 'routine',
      sourceRules: ['R10', 'R11'].filter((id) => fired.has(id)),
    });
  }

  // 4. Monitoring & Follow-Up
  if (fired.has('R28')) {
    items.push({
      id: 'act-stroke',
      group: 'monitoring',
      title: 'Stroke Prevention Review',
      detail: 'Age ≥60 with high BP or irregular heartbeat flag. Review pulse rhythm and stroke warning signs with family.',
      priority: 'high',
      sourceRules: ['R28'],
    });
  }
  if (fired.has('R25') || fired.has('R27')) {
    items.push({
      id: 'act-silent-cad',
      group: 'monitoring',
      title: 'Evaluate Heart Exercise Capacity & Follow-Up',
      detail: fired.has('R27')
        ? 'Low peak heart rate during exercise or silent risk signs detected. Consider stress test or medication review.'
        : 'No classic chest pain reported, but risk pattern warrants closer heart checkup.',
      priority: 'routine',
      sourceRules: ['R25', 'R27'].filter((id) => fired.has(id)),
    });
  }

  if (fired.has('R19') && items.length === 0) {
    items.push({
      id: 'act-routine-low',
      group: 'monitoring',
      title: 'Maintain Healthy Habits & Annual Screening',
      detail: 'Low 10-year cardiovascular risk (<10%). Continue balanced diet and repeat screening every 12 months.',
      priority: 'routine',
      sourceRules: ['R19'],
    });
  } else if (fired.has('R17') || fired.has('R18')) {
    items.push({
      id: 'act-recheck',
      group: 'monitoring',
      title: fired.has('R17') ? '2-Week BP Check & 3-Month Lab Follow-Up' : '3–6 Month BP & Lipid Recheck',
      detail: 'Track blood pressure, lab trends, and medicine tolerance at the next Klaster 3 visit.',
      priority: 'routine',
      sourceRules: ['R17', 'R18'].filter((id) => fired.has(id)),
    });
  }

  return items;
}

export interface VitalFlag {
  label: string;
  tone: 'normal' | 'warn' | 'critical';
}

export function getBpFlag(sbp: number, dbp: number): VitalFlag {
  if (sbp >= 180 || dbp >= 120) return { label: 'Crisis ↑↑', tone: 'critical' };
  if (sbp >= 160 || dbp >= 100) return { label: 'Stage 2 ↑', tone: 'critical' };
  if (sbp >= 140 || dbp >= 90) return { label: 'High ↑', tone: 'warn' };
  if (sbp >= 120 || dbp >= 80) return { label: 'Elevated', tone: 'warn' };
  return { label: 'Normal', tone: 'normal' };
}

export function getCholFlag(tc: number | null): VitalFlag | null {
  if (tc === null) return null;
  if (tc >= 280) return { label: 'Very High ↑↑', tone: 'critical' };
  if (tc >= 240) return { label: 'High ↑', tone: 'warn' };
  if (tc >= 200) return { label: 'Borderline', tone: 'warn' };
  return { label: 'Normal', tone: 'normal' };
}

export function getHdlFlag(hdl: number | null, sex: PatientFacts['sex']): VitalFlag | null {
  if (hdl === null) return null;
  const lowCutoff = sex === 'M' ? 40 : 50;
  if (hdl < lowCutoff) return { label: 'Low ↓', tone: 'warn' };
  return { label: 'Protective', tone: 'normal' };
}

export function getGlucoseFlag(fbg: number | null, dm: boolean): VitalFlag | null {
  if (dm) return { label: 'Diabetes', tone: 'critical' };
  if (fbg === null) return null;
  if (fbg >= 126) return { label: 'High ↑', tone: 'critical' };
  if (fbg >= 100) return { label: 'Prediabetes', tone: 'warn' };
  return { label: 'Normal', tone: 'normal' };
}

export function getBmiFlag(bmi: number): VitalFlag {
  if (bmi >= 25) return { label: 'High ↑', tone: 'warn' };
  if (bmi < 18.5) return { label: 'Low ↓', tone: 'warn' };
  return { label: 'Normal', tone: 'normal' };
}

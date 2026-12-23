/**
 * CardioGuard CDSS — TypeScript Clinical Inference Engine
 * Exact parity with Python `engine/cdss_engine.py`:
 * - Sex-specific Framingham 2008 10-Yr CVD Risk (D'Agostino et al., Circulation 2008)
 * - 28 explicit clinical IF-THEN rules (PERKI / WHO PEN / Puskesmas / ICD-10)
 * - MYCIN Certainty Factor (CF) combination
 * - Forward Chaining & Backward Chaining engines
 * - HL7 FHIR R4 / SATUSEHAT Bundle generator
 */

export type Sex = 'M' | 'F';
export type RiskTier = 'Low' | 'Moderate' | 'High';
export type HypothesisId =
  | 'H_HIGH_CVD_RISK'
  | 'H_URGENT_REFERRAL'
  | 'H_STATIN_THERAPY'
  | 'H_ANTIHYPERTENSIVE'
  | 'H_LOW_RISK';

export interface PatientFacts {
  patient_id: string;
  name: string;
  dob?: string; // ISO YYYY-MM-DD (used to auto-calculate age each year)
  age: number;
  sex: Sex;
  sbp: number;
  dbp: number;
  on_bp_meds: boolean;
  total_chol: number | null;
  hdl_chol: number | null;
  bmi: number;
  fasting_glucose: number | null;
  diabetes: boolean;
  smoker: boolean;
  chest_pain_type: number; // 0=none, 1=typical, 2=atypical, 3=non-anginal, 4=asymptomatic
  exang: boolean;
  oldpeak: number;
  slope: number;
  restecg: number;
  thalach: number | null;
  ca: number | null;
  thal: number | null;
  atrial_risk_flag: boolean;
}

export interface FraminghamResult {
  model: string;
  sex: Sex;
  linear_predictor: number;
  mean_sum: number;
  s0_10: number;
  risk_probability: number;
  risk_pct: number;
  tier: RiskTier;
}

export interface FiredRuleEntry {
  cycle: number;
  rule_id: string;
  name: string;
  category: string;
  if_text: string;
  then_text: string;
  target_hypothesis: HypothesisId;
  rule_cf: number;
  running_hypothesis_cf: number;
  icd10_codes: string[];
  recommendation: string;
}

export interface ForwardChainingResult {
  patient: PatientFacts;
  framingham_lipids: FraminghamResult;
  framingham_bmi: FraminghamResult;
  framingham_primary_pct: number;
  framingham_primary_tier: RiskTier;
  framingham_model_used: string;
  metabolic_components: number;
  fired_rules_count: number;
  fired_rules: FiredRuleEntry[];
  hypothesis_cfs: Record<HypothesisId, number>;
  composite_cvd_cf: number;
  overall_risk_tier: RiskTier;
  icd10_codes: Array<{ code: string; description: string }>;
  recommendations: string[];
}

export interface BackwardRuleTrace {
  rule_id: string;
  rule_name: string;
  if_text: string;
  required_subgoals: string[];
  satisfied: boolean;
  rule_cf: number;
  status: 'PROVEN' | 'FAILED';
}

export interface BackwardChainingResult {
  goal_id: HypothesisId;
  goal_label: string;
  proven: boolean;
  goal_cf: number;
  candidate_rules_checked: number;
  supporting_rules_count: number;
  trace: BackwardRuleTrace[];
}

export const GOAL_LABELS: Record<HypothesisId, string> = {
  H_HIGH_CVD_RISK: 'Prove: High Cardiovascular Disease Risk',
  H_URGENT_REFERRAL: 'Prove: Urgent Cardiology (SpJP) Referral',
  H_STATIN_THERAPY: 'Prove: Statin Pharmacotherapy Indication',
  H_ANTIHYPERTENSIVE: 'Prove: Antihypertensive Therapy Indication',
  H_LOW_RISK: 'Prove: Low Cardio-Metabolic Risk Profile',
};

export const ICD10_CATALOG: Record<string, string> = {
  I10: 'Essential (primary) hypertension',
  'I16.9': 'Hypertensive crisis, unspecified',
  'R03.0': 'Elevated blood-pressure reading, without diagnosis of hypertension',
  'E78.5': 'Hyperlipidemia, unspecified',
  'E78.0': 'Pure hypercholesterolemia',
  'E78.6': 'Lipoprotein deficiency (Low HDL)',
  'E11.9': 'Type 2 diabetes mellitus without complications',
  'R73.0': 'Abnormal glucose / Impaired fasting glucose',
  'E66.9': 'Obesity, unspecified',
  'E88.81': 'Metabolic syndrome',
  'Z87.891': 'Personal history of nicotine dependence / Tobacco exposure',
  'F17.2': 'Nicotine dependence',
  'I20.9': 'Angina pectoris, unspecified',
  'I25.9': 'Chronic ischemic heart disease, unspecified',
  'I63.9': 'Cerebral infarction risk advisory, unspecified',
  'Z13.6': 'Encounter for screening for cardiovascular disorders',
  'Z00.0': 'Encounter for general adult medical examination (Low risk)',
};

const FRAMINGHAM_LIPIDS_PARAMS = {
  M: {
    s0_10: 0.88936,
    mean_sum: 23.9802,
    b_age: 3.06117,
    b_tc: 1.12370,
    b_hdl: -0.93263,
    b_sbp_untreated: 1.93303,
    b_sbp_treated: 1.99881,
    b_smoker: 0.65451,
    b_diabetes: 0.57367,
  },
  F: {
    s0_10: 0.95012,
    mean_sum: 26.1931,
    b_age: 2.32888,
    b_tc: 1.20904,
    b_hdl: -0.70833,
    b_sbp_untreated: 2.76157,
    b_sbp_treated: 2.82263,
    b_smoker: 0.52873,
    b_diabetes: 0.69154,
  },
};

const FRAMINGHAM_BMI_PARAMS = {
  M: {
    s0_10: 0.88431,
    mean_sum: 23.9388,
    b_age: 3.11296,
    b_bmi: 0.79277,
    b_sbp_untreated: 1.85508,
    b_sbp_treated: 1.92672,
    b_smoker: 0.70953,
    b_diabetes: 0.53160,
  },
  F: {
    s0_10: 0.94833,
    mean_sum: 26.0145,
    b_age: 2.72107,
    b_bmi: 0.51125,
    b_sbp_untreated: 2.81291,
    b_sbp_treated: 2.88267,
    b_smoker: 0.61868,
    b_diabetes: 0.77763,
  },
};

function roundN(v: number, digits: number): number {
  const f = Math.pow(10, digits);
  return Math.round(v * f) / f;
}

export function classifyFraminghamTier(riskPct: number): RiskTier {
  if (riskPct >= 20.0) return 'High';
  if (riskPct >= 10.0) return 'Moderate';
  return 'Low';
}

export function computeFraminghamLipids(
  age: number,
  sex: Sex,
  sbp: number,
  onBpMeds: boolean,
  totalChol: number,
  hdlChol: number,
  smoker: boolean,
  diabetes: boolean
): FraminghamResult {
  const p = FRAMINGHAM_LIPIDS_PARAMS[sex];
  const safeAge = Math.max(20, Math.min(95, age));
  const safeSbp = Math.max(80, Math.min(250, sbp));
  const safeTc = Math.max(100, Math.min(600, totalChol));
  const safeHdl = Math.max(15, Math.min(150, hdlChol));
  const bSbp = onBpMeds ? p.b_sbp_treated : p.b_sbp_untreated;

  const linearSum =
    p.b_age * Math.log(safeAge) +
    p.b_tc * Math.log(safeTc) +
    p.b_hdl * Math.log(safeHdl) +
    bSbp * Math.log(safeSbp) +
    p.b_smoker * (smoker ? 1 : 0) +
    p.b_diabetes * (diabetes ? 1 : 0);

  const risk = 1.0 - Math.pow(p.s0_10, Math.exp(linearSum - p.mean_sum));
  const riskPct = roundN(Math.max(0.0, Math.min(99.9, risk * 100.0)), 2);

  return {
    model: 'Framingham 2008 Lipids',
    sex,
    linear_predictor: roundN(linearSum, 5),
    mean_sum: p.mean_sum,
    s0_10: p.s0_10,
    risk_probability: roundN(risk, 5),
    risk_pct: riskPct,
    tier: classifyFraminghamTier(riskPct),
  };
}

export function computeFraminghamBmi(
  age: number,
  sex: Sex,
  sbp: number,
  onBpMeds: boolean,
  bmi: number,
  smoker: boolean,
  diabetes: boolean
): FraminghamResult {
  const p = FRAMINGHAM_BMI_PARAMS[sex];
  const safeAge = Math.max(20, Math.min(95, age));
  const safeSbp = Math.max(80, Math.min(250, sbp));
  const safeBmi = Math.max(14, Math.min(60, bmi));
  const bSbp = onBpMeds ? p.b_sbp_treated : p.b_sbp_untreated;

  const linearSum =
    p.b_age * Math.log(safeAge) +
    p.b_bmi * Math.log(safeBmi) +
    bSbp * Math.log(safeSbp) +
    p.b_smoker * (smoker ? 1 : 0) +
    p.b_diabetes * (diabetes ? 1 : 0);

  const risk = 1.0 - Math.pow(p.s0_10, Math.exp(linearSum - p.mean_sum));
  const riskPct = roundN(Math.max(0.0, Math.min(99.9, risk * 100.0)), 2);

  return {
    model: 'Framingham 2008 BMI Office',
    sex,
    linear_predictor: roundN(linearSum, 5),
    mean_sum: p.mean_sum,
    s0_10: p.s0_10,
    risk_probability: roundN(risk, 5),
    risk_pct: riskPct,
    tier: classifyFraminghamTier(riskPct),
  };
}

export function cfCombine(cf1: number, cf2: number): number {
  if (cf1 > 0 && cf2 > 0) return roundN(cf1 + cf2 * (1 - cf1), 6);
  if (cf1 < 0 && cf2 < 0) return roundN(cf1 + cf2 * (1 + cf1), 6);
  const denom = 1 - Math.min(Math.abs(cf1), Math.abs(cf2));
  if (denom <= 1e-12) return 0;
  return roundN((cf1 + cf2) / denom, 6);
}

export function combineCfList(cfs: number[]): number {
  if (cfs.length === 0) return 0;
  let acc = cfs[0];
  for (let i = 1; i < cfs.length; i++) {
    acc = cfCombine(acc, cfs[i]);
  }
  return roundN(acc, 4);
}

interface WorkingMemory {
  patient_id: string;
  name: string;
  age: number;
  sex: Sex;
  sbp: number;
  dbp: number;
  on_bp_meds: boolean;
  total_chol: number | null;
  hdl_chol: number | null;
  effective_tc: number;
  effective_hdl: number;
  has_lipids: boolean;
  bmi: number;
  fasting_glucose: number | null;
  diabetes: boolean;
  smoker: boolean;
  chest_pain_type: number;
  exang: boolean;
  oldpeak: number;
  slope: number;
  restecg: number;
  thalach: number | null;
  ca: number | null;
  thal: number | null;
  atrial_risk_flag: boolean;
  framingham_lipids: FraminghamResult;
  framingham_bmi: FraminghamResult;
  framingham_pct: number;
  framingham_tier: RiskTier;
  framingham_model_used: string;
  metabolic_components: number;
  low_hr_reserve: boolean;
}

interface ClinicalRule {
  rule_id: string;
  name: string;
  category: string;
  if_text: string;
  then_text: string;
  target_hypothesis: HypothesisId;
  cf: number;
  icd10_codes: string[];
  recommendation: string;
  required_subgoals: string[];
  predicate: (wm: WorkingMemory) => boolean;
}

function buildWorkingMemory(patient: PatientFacts): WorkingMemory {
  const sx = patient.sex;
  const hasLipids = patient.total_chol !== null && patient.hdl_chol !== null;
  const effectiveHdl = patient.hdl_chol !== null ? patient.hdl_chol : sx === 'M' ? 45.0 : 52.0;
  const effectiveTc = patient.total_chol !== null ? patient.total_chol : 200.0;
  const dmFlag = Boolean(patient.diabetes || (patient.fasting_glucose !== null && patient.fasting_glucose >= 126));

  const framLipids = computeFraminghamLipids(
    patient.age, sx, patient.sbp, patient.on_bp_meds, effectiveTc, effectiveHdl, patient.smoker, dmFlag
  );
  const framBmi = computeFraminghamBmi(
    patient.age, sx, patient.sbp, patient.on_bp_meds, patient.bmi, patient.smoker, dmFlag
  );
  const primaryFram = hasLipids ? framLipids : framBmi;

  let metComponents = 0;
  if (patient.sbp >= 130 || patient.dbp >= 85 || patient.on_bp_meds) metComponents += 1;
  if (dmFlag || (patient.fasting_glucose !== null && patient.fasting_glucose >= 100)) metComponents += 1;
  if ((sx === 'M' && effectiveHdl < 40) || (sx === 'F' && effectiveHdl < 50)) metComponents += 1;
  if (patient.bmi >= 25.0) metComponents += 1;
  if (effectiveTc >= 240.0) metComponents += 1;

  const expectedMaxHr = 220.0 - patient.age;
  const lowHrReserve = patient.thalach !== null && patient.thalach < expectedMaxHr * 0.78;

  return {
    ...patient,
    effective_tc: effectiveTc,
    effective_hdl: effectiveHdl,
    has_lipids: hasLipids,
    diabetes: dmFlag,
    framingham_lipids: framLipids,
    framingham_bmi: framBmi,
    framingham_pct: primaryFram.risk_pct,
    framingham_tier: primaryFram.tier,
    framingham_model_used: primaryFram.model,
    metabolic_components: metComponents,
    low_hr_reserve: lowHrReserve,
  };
}

export const CLINICAL_RULES: ClinicalRule[] = [
  {
    rule_id: 'R01',
    name: 'Hypertensive Crisis Emergency',
    category: 'Blood Pressure & Hypertensive Urgency',
    if_text: 'IF SBP >= 180 mmHg OR DBP >= 120 mmHg',
    then_text: 'THEN Classify Hypertensive Crisis AND Trigger Urgent Referral [I10, I16.9]',
    target_hypothesis: 'H_URGENT_REFERRAL',
    cf: 0.90,
    icd10_codes: ['I10', 'I16.9'],
    recommendation: 'Immediate BP stabilization and urgent hospital/ED transfer.',
    required_subgoals: ['sbp >= 180 or dbp >= 120'],
    predicate: (wm) => wm.sbp >= 180 || wm.dbp >= 120,
  },
  {
    rule_id: 'R02',
    name: 'Stage 2 Hypertension',
    category: 'Blood Pressure & Hypertensive Urgency',
    if_text: 'IF (160 <= SBP < 180) OR (100 <= DBP < 120)',
    then_text: 'THEN Diagnose Stage 2 Hypertension AND Dual Antihypertensive Therapy [I10]',
    target_hypothesis: 'H_ANTIHYPERTENSIVE',
    cf: 0.72,
    icd10_codes: ['I10'],
    recommendation: 'Initiate dual-agent antihypertensive therapy (ACEi/ARB + CCB) per PERKI 2021; 2-week review.',
    required_subgoals: ['(160 <= sbp < 180) or (100 <= dbp < 120)'],
    predicate: (wm) => ((wm.sbp >= 160 && wm.sbp < 180) || (wm.dbp >= 100 && wm.dbp < 120)) && !(wm.sbp >= 180 || wm.dbp >= 120),
  },
  {
    rule_id: 'R03',
    name: 'Stage 1 Hypertension',
    category: 'Blood Pressure & Hypertensive Urgency',
    if_text: 'IF (140 <= SBP < 160) OR (90 <= DBP < 100)',
    then_text: 'THEN Diagnose Stage 1 Hypertension AND Antihypertensive Plan [I10]',
    target_hypothesis: 'H_ANTIHYPERTENSIVE',
    cf: 0.62,
    icd10_codes: ['I10'],
    recommendation: 'Start lifestyle modification (DASH, Na <2g/day) plus first-line monotherapy (CCB or ACEi).',
    required_subgoals: ['(140 <= sbp < 160) or (90 <= dbp < 100)'],
    predicate: (wm) => ((wm.sbp >= 140 && wm.sbp < 160) || (wm.dbp >= 90 && wm.dbp < 100)) && !(wm.sbp >= 160 || wm.dbp >= 100),
  },
  {
    rule_id: 'R04',
    name: 'Elevated Blood Pressure / Prehypertension',
    category: 'Blood Pressure & Hypertensive Urgency',
    if_text: 'IF (120 <= SBP < 140) OR (80 <= DBP < 90) AND NOT Hypertension',
    then_text: 'THEN Flag Elevated BP AND Lifestyle Counseling [R03.0]',
    target_hypothesis: 'H_LOW_RISK',
    cf: 0.35,
    icd10_codes: ['R03.0'],
    recommendation: 'Counsel low-sodium diet, aerobic exercise 150 min/week, and re-measure BP in 3 months.',
    required_subgoals: ['elevated_bp_range'],
    predicate: (wm) => ((wm.sbp >= 120 && wm.sbp < 140) || (wm.dbp >= 80 && wm.dbp < 90)) && wm.sbp < 140 && wm.dbp < 90,
  },
  {
    rule_id: 'R05',
    name: 'Uncontrolled Treated Hypertension',
    category: 'Blood Pressure & Hypertensive Urgency',
    if_text: 'IF On_BP_Meds == True AND (SBP >= 140 OR DBP >= 90)',
    then_text: 'THEN Flag Uncontrolled Treated Hypertension AND Step-Up Regimen [I10]',
    target_hypothesis: 'H_ANTIHYPERTENSIVE',
    cf: 0.70,
    icd10_codes: ['I10'],
    recommendation: 'Audit medication adherence and escalate dose or add second-line antihypertensive agent.',
    required_subgoals: ['on_bp_meds', 'sbp >= 140 or dbp >= 90'],
    predicate: (wm) => wm.on_bp_meds && (wm.sbp >= 140 || wm.dbp >= 90),
  },
  {
    rule_id: 'R06',
    name: 'Severe Hypercholesterolemia',
    category: 'Lipid & Dyslipidemia Management',
    if_text: 'IF Total_Cholesterol >= 280 mg/dL',
    then_text: 'THEN High-Intensity Statin Indication AND Familial Dyslipidemia Screen [E78.0]',
    target_hypothesis: 'H_STATIN_THERAPY',
    cf: 0.76,
    icd10_codes: ['E78.0', 'E78.5'],
    recommendation: 'Initiate high-intensity statin (Atorvastatin 40mg or Rosuvastatin 20mg) and recheck fasting lipids in 6–8 weeks.',
    required_subgoals: ['total_chol >= 280'],
    predicate: (wm) => wm.effective_tc >= 280,
  },
  {
    rule_id: 'R07',
    name: 'Moderate Hypercholesterolemia / Dyslipidemia',
    category: 'Lipid & Dyslipidemia Management',
    if_text: 'IF 240 <= Total_Cholesterol < 280 mg/dL',
    then_text: 'THEN Diagnose Dyslipidemia AND Moderate Statin Consideration [E78.5]',
    target_hypothesis: 'H_STATIN_THERAPY',
    cf: 0.60,
    icd10_codes: ['E78.5'],
    recommendation: 'Prescribe moderate-intensity statin (Simvastatin 20mg or Atorvastatin 10–20mg) alongside low-saturated-fat diet.',
    required_subgoals: ['240 <= total_chol < 280'],
    predicate: (wm) => wm.effective_tc >= 240 && wm.effective_tc < 280,
  },
  {
    rule_id: 'R08',
    name: 'Borderline Elevated Cholesterol',
    category: 'Lipid & Dyslipidemia Management',
    if_text: 'IF 200 <= Total_Cholesterol < 240 mg/dL',
    then_text: 'THEN Flag Borderline Hypercholesterolemia [E78.5]',
    target_hypothesis: 'H_HIGH_CVD_RISK',
    cf: 0.08,
    icd10_codes: ['E78.5'],
    recommendation: 'Therapeutic lifestyle change (reduce trans/saturated fats, increase soluble fiber) and recheck in 6 months.',
    required_subgoals: ['200 <= total_chol < 240'],
    predicate: (wm) => wm.effective_tc >= 200 && wm.effective_tc < 240,
  },
  {
    rule_id: 'R09',
    name: 'Low Protective HDL Cholesterol',
    category: 'Lipid & Dyslipidemia Management',
    if_text: "IF (Sex=='M' AND HDL < 40) OR (Sex=='F' AND HDL < 50)",
    then_text: 'THEN Cardiometabolic Risk Enhancer: Low HDL [E78.6]',
    target_hypothesis: 'H_HIGH_CVD_RISK',
    cf: 0.18,
    icd10_codes: ['E78.6'],
    recommendation: 'Prescribe structured aerobic exercise and smoking cessation to raise protective HDL-C.',
    required_subgoals: ['low_hdl_threshold'],
    predicate: (wm) => (wm.sex === 'M' && wm.effective_hdl < 40) || (wm.sex === 'F' && wm.effective_hdl < 50),
  },
  {
    rule_id: 'R10',
    name: 'Type 2 Diabetes Mellitus Risk Amplifier',
    category: 'Diabetes & Metabolic Syndrome',
    if_text: 'IF Diabetes == True OR Fasting_Glucose >= 126 mg/dL',
    then_text: 'THEN Diagnose/Confirm T2DM Risk Amplifier [E11.9]',
    target_hypothesis: 'H_HIGH_CVD_RISK',
    cf: 0.22,
    icd10_codes: ['E11.9'],
    recommendation: 'Enroll in Prolanis DM program, target HbA1c <7.0%, check eGFR/urine albumin, and evaluate statin + ACEi.',
    required_subgoals: ['diabetes_or_fpg_ge_126'],
    predicate: (wm) => wm.diabetes,
  },
  {
    rule_id: 'R11',
    name: 'Impaired Fasting Glucose (Prediabetes)',
    category: 'Diabetes & Metabolic Syndrome',
    if_text: 'IF NOT Diabetes AND 100 <= Fasting_Glucose < 126 mg/dL',
    then_text: 'THEN Flag Impaired Fasting Glucose [R73.0]',
    target_hypothesis: 'H_HIGH_CVD_RISK',
    cf: 0.10,
    icd10_codes: ['R73.0'],
    recommendation: 'Order 2-hour OGTT / HbA1c and initiate intensive dietary carbohydrate control + 5–7% weight loss.',
    required_subgoals: ['100 <= fasting_glucose < 126'],
    predicate: (wm) => !wm.diabetes && wm.fasting_glucose !== null && wm.fasting_glucose >= 100 && wm.fasting_glucose < 126,
  },
  {
    rule_id: 'R12',
    name: 'Obesity (Asia-Pacific Cutoff)',
    category: 'Diabetes & Metabolic Syndrome',
    if_text: 'IF BMI >= 25.0 kg/m^2',
    then_text: 'THEN Flag Obesity / Adiposity Risk [E66.9]',
    target_hypothesis: 'H_HIGH_CVD_RISK',
    cf: 0.10,
    icd10_codes: ['E66.9'],
    recommendation: 'Target caloric deficit of 500 kcal/day and structured physical activity per Kemenkes PTM protocol.',
    required_subgoals: ['bmi >= 25.0'],
    predicate: (wm) => wm.bmi >= 25.0,
  },
  {
    rule_id: 'R13',
    name: 'Metabolic Syndrome Cluster',
    category: 'Diabetes & Metabolic Syndrome',
    if_text: 'IF Metabolic_Syndrome_Components >= 3',
    then_text: 'THEN Diagnose Metabolic Syndrome Cluster [E88.81]',
    target_hypothesis: 'H_HIGH_CVD_RISK',
    cf: 0.24,
    icd10_codes: ['E88.81'],
    recommendation: 'Initiate multi-domain Prolanis metabolic protocol targeting BP, lipids, glycemia, and waist circumference.',
    required_subgoals: ['metabolic_components >= 3'],
    predicate: (wm) => wm.metabolic_components >= 3,
  },
  {
    rule_id: 'R14',
    name: 'Active Tobacco Smoking',
    category: 'Behavioral & Baseline Modifiers',
    if_text: 'IF Smoker == True',
    then_text: 'THEN Tobacco Cardiovascular Risk Amplifier [Z87.891, F17.2]',
    target_hypothesis: 'H_HIGH_CVD_RISK',
    cf: 0.20,
    icd10_codes: ['Z87.891', 'F17.2'],
    recommendation: 'Deliver 5A smoking cessation counseling and refer to Puskesmas Upaya Berhenti Merokok (UBM) clinic.',
    required_subgoals: ['smoker == True'],
    predicate: (wm) => wm.smoker,
  },
  {
    rule_id: 'R15',
    name: 'Age-Related Vascular Risk Threshold',
    category: 'Behavioral & Baseline Modifiers',
    if_text: "IF (Sex=='M' AND Age >= 55) OR (Sex=='F' AND Age >= 65)",
    then_text: 'THEN Age-Elevated Cardiovascular Baseline [Z13.6]',
    target_hypothesis: 'H_HIGH_CVD_RISK',
    cf: 0.14,
    icd10_codes: ['Z13.6'],
    recommendation: 'Maintain semi-annual cardiovascular and renal biomarker screening.',
    required_subgoals: ['age_risk_threshold'],
    predicate: (wm) => (wm.sex === 'M' && wm.age >= 55) || (wm.sex === 'F' && wm.age >= 65),
  },
  {
    rule_id: 'R16',
    name: 'Combined Hypertensive-Lipid Synergy',
    category: 'Behavioral & Baseline Modifiers',
    if_text: 'IF Age >= 45 AND SBP >= 140 AND Total_Cholesterol >= 240',
    then_text: 'THEN Multiplicative Atherosclerotic Risk [I25.9]',
    target_hypothesis: 'H_HIGH_CVD_RISK',
    cf: 0.22,
    icd10_codes: ['I25.9'],
    recommendation: 'Combine antihypertensive and statin therapy to address synergistic endothelial risk.',
    required_subgoals: ['age >= 45', 'sbp >= 140', 'total_chol >= 240'],
    predicate: (wm) => wm.age >= 45 && wm.sbp >= 140 && wm.effective_tc >= 240,
  },
  {
    rule_id: 'R17',
    name: 'Framingham High 10-Year CVD Risk',
    category: 'Framingham Risk Stratification',
    if_text: 'IF Framingham_10Yr_Risk >= 20.0%',
    then_text: 'THEN High 10-Year CVD Risk Tier [Z13.6, I25.9]',
    target_hypothesis: 'H_HIGH_CVD_RISK',
    cf: 0.28,
    icd10_codes: ['Z13.6', 'I25.9'],
    recommendation: 'Aggressive primary prevention: statin therapy, BP target <130/80 mmHg, 12-lead ECG, and 1-month review.',
    required_subgoals: ['framingham_pct >= 20.0'],
    predicate: (wm) => wm.framingham_pct >= 20.0,
  },
  {
    rule_id: 'R18',
    name: 'Framingham Moderate 10-Year CVD Risk',
    category: 'Framingham Risk Stratification',
    if_text: 'IF 10.0% <= Framingham_10Yr_Risk < 20.0%',
    then_text: 'THEN Moderate 10-Year CVD Risk Tier [Z13.6]',
    target_hypothesis: 'H_HIGH_CVD_RISK',
    cf: 0.12,
    icd10_codes: ['Z13.6'],
    recommendation: 'Review risk enhancers (family history, BMI, HDL), intensify lifestyle intervention, consider moderate statin.',
    required_subgoals: ['10.0 <= framingham_pct < 20.0'],
    predicate: (wm) => wm.framingham_pct >= 10.0 && wm.framingham_pct < 20.0,
  },
  {
    rule_id: 'R19',
    name: 'Framingham Low 10-Year CVD Risk',
    category: 'Framingham Risk Stratification',
    if_text: 'IF Framingham_10Yr_Risk < 10.0% AND No_Acute_Ischemic_Signs',
    then_text: 'THEN Low 10-Year CVD Risk Tier [Z00.0]',
    target_hypothesis: 'H_LOW_RISK',
    cf: 0.65,
    icd10_codes: ['Z00.0'],
    recommendation: 'Continue preventive nutrition, physical activity, and annual Puskesmas Posbindu PTM check-up.',
    required_subgoals: ['framingham_pct < 10.0', 'no_acute_signs'],
    predicate: (wm) => wm.framingham_pct < 10.0 && wm.chest_pain_type !== 1 && wm.chest_pain_type !== 4 && !wm.exang && wm.oldpeak < 1.0,
  },
  {
    rule_id: 'R20',
    name: 'PERKI / ACC-AHA Statin Therapy Indication',
    category: 'Pharmacotherapy Decision',
    if_text: 'IF Framingham_Risk >= 10.0% OR Total_Chol >= 240 OR (Diabetes AND Age >= 40)',
    then_text: 'THEN Statin Therapy Indicated [E78.5]',
    target_hypothesis: 'H_STATIN_THERAPY',
    cf: 0.72,
    icd10_codes: ['E78.5'],
    recommendation: 'Initiate statin therapy (moderate-to-high intensity based on Framingham tier) after baseline ALT check.',
    required_subgoals: ['framingham >= 10 or tc >= 240 or (dm and age >= 40)'],
    predicate: (wm) => wm.framingham_pct >= 10.0 || wm.effective_tc >= 240 || (wm.diabetes && wm.age >= 40),
  },
  {
    rule_id: 'R21',
    name: 'PERKI Antihypertensive Therapy Indication',
    category: 'Pharmacotherapy Decision',
    if_text: 'IF SBP >= 140 OR DBP >= 90 OR (Framingham_Risk >= 10.0% AND SBP >= 130)',
    then_text: 'THEN Antihypertensive Pharmacotherapy Indicated [I10]',
    target_hypothesis: 'H_ANTIHYPERTENSIVE',
    cf: 0.68,
    icd10_codes: ['I10'],
    recommendation: 'Start or titrate antihypertensive therapy targeting SBP <130–140 mmHg depending on CVD risk tier.',
    required_subgoals: ['bp_treatment_threshold'],
    predicate: (wm) => wm.sbp >= 140 || wm.dbp >= 90 || (wm.framingham_pct >= 10.0 && wm.sbp >= 130),
  },
  {
    rule_id: 'R22',
    name: 'Typical Angina Pectoris Presentation',
    category: 'Ischemic & ECG Evaluation',
    if_text: 'IF Chest_Pain_Type == Typical_Angina (1)',
    then_text: 'THEN Suspected Angina Pectoris / Myocardial Ischemia [I20.9]',
    target_hypothesis: 'H_HIGH_CVD_RISK',
    cf: 0.28,
    icd10_codes: ['I20.9'],
    recommendation: 'Perform immediate 12-lead ECG, assess troponin/symptom duration, and evaluate for acute coronary syndrome.',
    required_subgoals: ['chest_pain_type == 1'],
    predicate: (wm) => wm.chest_pain_type === 1,
  },
  {
    rule_id: 'R23',
    name: 'Exercise-Induced Angina',
    category: 'Ischemic & ECG Evaluation',
    if_text: 'IF Exercise_Induced_Angina == True',
    then_text: 'THEN High Probability of Obstructive CAD [I20.9, I25.9]',
    target_hypothesis: 'H_HIGH_CVD_RISK',
    cf: 0.38,
    icd10_codes: ['I20.9', 'I25.9'],
    recommendation: 'Restrict strenuous exertion, initiate antianginal evaluation, and arrange cardiology stress/angiography workup.',
    required_subgoals: ['exang == True'],
    predicate: (wm) => wm.exang,
  },
  {
    rule_id: 'R24',
    name: 'Ischemic ST-Segment Depression / Flat-Down Slope',
    category: 'Ischemic & ECG Evaluation',
    if_text: 'IF ST_Oldpeak >= 1.2 mm OR (ST_Oldpeak >= 0.6 mm AND ST_Slope >= 2)',
    then_text: 'THEN Objective ECG Ischemic Burden [I25.9]',
    target_hypothesis: 'H_HIGH_CVD_RISK',
    cf: 0.40,
    icd10_codes: ['I25.9'],
    recommendation: 'High suspicion of myocardial ischemia; prioritize cardiology (SpJP) diagnostic referral.',
    required_subgoals: ['ischemic_st_depression'],
    predicate: (wm) => wm.oldpeak >= 1.2 || (wm.oldpeak >= 0.6 && wm.slope >= 2),
  },
  {
    rule_id: 'R25',
    name: 'Asymptomatic / Silent Ischemic Pattern',
    category: 'Ischemic & ECG Evaluation',
    if_text: 'IF Chest_Pain_Type == Asymptomatic (4) AND (Exang OR Oldpeak >= 0.5 OR RestECG == 2 OR Age >= 50)',
    then_text: 'THEN Silent Myocardial Ischemia Risk [I25.9]',
    target_hypothesis: 'H_HIGH_CVD_RISK',
    cf: 0.42,
    icd10_codes: ['I25.9'],
    recommendation: 'Do not rely on absence of chest pain; perform resting ECG and risk-stratified specialist evaluation.',
    required_subgoals: ['cp == 4', 'ischemic_or_ecg_cofactor'],
    predicate: (wm) => wm.chest_pain_type === 4 && (wm.exang || wm.oldpeak >= 0.5 || wm.restecg === 2 || wm.age >= 50),
  },
  {
    rule_id: 'R26',
    name: 'Urgent Cardiology (SpJP) Referral Trigger',
    category: 'Referral & Escalation',
    if_text: 'IF Crisis_BP OR Framingham >= 30% OR (Angina AND Ischemic_ECG) OR Fluoroscopy_Vessels >= 1 OR Reversible_Thal_Defect',
    then_text: 'THEN Urgent Secondary Cardiology (SpJP) Referral [I25.9]',
    target_hypothesis: 'H_URGENT_REFERRAL',
    cf: 0.65,
    icd10_codes: ['I25.9'],
    recommendation: 'Issue BPJS/SATUSEHAT FKRTL referral letter to Cardiology (SpJP) with ECG & lipid panel attachments.',
    required_subgoals: ['urgent_referral_criteria'],
    predicate: (wm) =>
      wm.sbp >= 180 ||
      wm.dbp >= 120 ||
      wm.framingham_pct >= 30.0 ||
      ((wm.chest_pain_type === 1 || wm.chest_pain_type === 4) && (wm.exang || wm.oldpeak >= 1.2)) ||
      (wm.ca !== null && wm.ca >= 1) ||
      (wm.thal !== null && (wm.thal === 6 || wm.thal === 7)),
  },
  {
    rule_id: 'R27',
    name: 'Reduced Chronotropic / Exercise Heart Rate Reserve',
    category: 'Ischemic & ECG Evaluation',
    if_text: 'IF Max_HR < 78% of Predicted_Max_HR (220 - Age)',
    then_text: 'THEN Chronotropic Incompetence / Functional Risk Indicator [I25.9]',
    target_hypothesis: 'H_HIGH_CVD_RISK',
    cf: 0.22,
    icd10_codes: ['I25.9'],
    recommendation: 'Assess for chronotropic incompetence, beta-blocker effect, or underlying ischemic heart disease.',
    required_subgoals: ['low_hr_reserve'],
    predicate: (wm) => wm.low_hr_reserve,
  },
  {
    rule_id: 'R28',
    name: 'Cerebrovascular / Stroke Risk Advisory',
    category: 'Referral & Escalation',
    if_text: 'IF Age >= 60 AND (SBP >= 160 OR Atrial_Risk_Flag)',
    then_text: 'THEN Elevated Cerebrovascular / Stroke Risk Advisory [I63.9]',
    target_hypothesis: 'H_URGENT_REFERRAL',
    cf: 0.48,
    icd10_codes: ['I63.9'],
    recommendation: 'Screen pulse rhythm for atrial fibrillation, intensify BP control, and educate patient on FAST stroke signs.',
    required_subgoals: ['age >= 60', 'sbp >= 160 or atrial_risk_flag'],
    predicate: (wm) => wm.age >= 60 && (wm.sbp >= 160 || wm.atrial_risk_flag),
  },
];

export function runForwardChaining(patient: PatientFacts): ForwardChainingResult {
  const wm = buildWorkingMemory(patient);
  const firedRules: FiredRuleEntry[] = [];
  const hypothesisCfs: Record<HypothesisId, number[]> = {
    H_HIGH_CVD_RISK: [],
    H_URGENT_REFERRAL: [],
    H_STATIN_THERAPY: [],
    H_ANTIHYPERTENSIVE: [],
    H_LOW_RISK: [],
  };
  const icd10Map = new Map<string, string>();
  const recommendations: string[] = [];

  for (const rule of CLINICAL_RULES) {
    if (rule.predicate(wm)) {
      hypothesisCfs[rule.target_hypothesis].push(rule.cf);
      const runningCf = combineCfList(hypothesisCfs[rule.target_hypothesis]);
      for (const code of rule.icd10_codes) {
        icd10Map.set(code, ICD10_CATALOG[code] || code);
      }
      if (!recommendations.includes(rule.recommendation)) {
        recommendations.push(rule.recommendation);
      }
      firedRules.push({
        cycle: 1,
        rule_id: rule.rule_id,
        name: rule.name,
        category: rule.category,
        if_text: rule.if_text,
        then_text: rule.then_text,
        target_hypothesis: rule.target_hypothesis,
        rule_cf: rule.cf,
        running_hypothesis_cf: runningCf,
        icd10_codes: rule.icd10_codes,
        recommendation: rule.recommendation,
      });
    }
  }

  const combinedCfs: Record<HypothesisId, number> = {
    H_HIGH_CVD_RISK: combineCfList(hypothesisCfs.H_HIGH_CVD_RISK),
    H_URGENT_REFERRAL: combineCfList(hypothesisCfs.H_URGENT_REFERRAL),
    H_STATIN_THERAPY: combineCfList(hypothesisCfs.H_STATIN_THERAPY),
    H_ANTIHYPERTENSIVE: combineCfList(hypothesisCfs.H_ANTIHYPERTENSIVE),
    H_LOW_RISK: combineCfList(hypothesisCfs.H_LOW_RISK),
  };

  const highCf = combinedCfs.H_HIGH_CVD_RISK;
  const urgentCf = combinedCfs.H_URGENT_REFERRAL;
  const lowCf = combinedCfs.H_LOW_RISK;

  const posCf = cfCombine(highCf, 0.45 * urgentCf);
  const framCf = Math.min(0.25, roundN((wm.framingham_pct / 100.0) * 0.35, 4));
  const posWithFram = cfCombine(posCf, framCf);
  const netCf = lowCf > 0 ? cfCombine(posWithFram, -0.35 * lowCf) : posWithFram;
  const compositeCvdCf = roundN(Math.max(0.0, Math.min(0.99, netCf)), 4);

  let overallTier: RiskTier = 'Low';
  if (urgentCf >= 0.60 || compositeCvdCf >= 0.58 || wm.framingham_pct >= 20.0) {
    overallTier = 'High';
  } else if (compositeCvdCf >= 0.32 || wm.framingham_pct >= 10.0) {
    overallTier = 'Moderate';
  }

  return {
    patient,
    framingham_lipids: wm.framingham_lipids,
    framingham_bmi: wm.framingham_bmi,
    framingham_primary_pct: wm.framingham_pct,
    framingham_primary_tier: wm.framingham_tier,
    framingham_model_used: wm.framingham_model_used,
    metabolic_components: wm.metabolic_components,
    fired_rules_count: firedRules.length,
    fired_rules: firedRules,
    hypothesis_cfs: combinedCfs,
    composite_cvd_cf: compositeCvdCf,
    overall_risk_tier: overallTier,
    icd10_codes: Array.from(icd10Map.entries()).map(([code, description]) => ({ code, description })),
    recommendations,
  };
}

export function runBackwardChaining(patient: PatientFacts, targetGoal: HypothesisId): BackwardChainingResult {
  const wm = buildWorkingMemory(patient);
  const candidateRules = CLINICAL_RULES.filter((r) => r.target_hypothesis === targetGoal);
  const trace: BackwardRuleTrace[] = [];
  const supportingCfs: number[] = [];

  for (const rule of candidateRules) {
    const satisfied = rule.predicate(wm);
    if (satisfied) supportingCfs.push(rule.cf);
    trace.push({
      rule_id: rule.rule_id,
      rule_name: rule.name,
      if_text: rule.if_text,
      required_subgoals: rule.required_subgoals,
      satisfied,
      rule_cf: rule.cf,
      status: satisfied ? 'PROVEN' : 'FAILED',
    });
  }

  const goalCf = combineCfList(supportingCfs);
  const proven = supportingCfs.length > 0 && goalCf >= 0.45;

  return {
    goal_id: targetGoal,
    goal_label: GOAL_LABELS[targetGoal],
    proven,
    goal_cf: goalCf,
    candidate_rules_checked: trace.length,
    supporting_rules_count: supportingCfs.length,
    trace,
  };
}

export function generateFhirBundle(patient: PatientFacts, fc: ForwardChainingResult) {
  return {
    resourceType: 'Bundle',
    type: 'collection',
    meta: {
      profile: ['https://fhir.kemkes.go.id/r4/StructureDefinition/CardioGuardCDSS'],
      system: 'CardioGuard-CDSS-v1.0',
    },
    entry: [
      {
        resource: {
          resourceType: 'Patient',
          id: patient.patient_id,
          name: [{ text: patient.name }],
          gender: patient.sex === 'M' ? 'male' : 'female',
          ...(patient.dob ? { birthDate: patient.dob } : {}),
        },
      },
      {
        resource: {
          resourceType: 'Observation',
          status: 'final',
          code: {
            coding: [
              { system: 'http://loinc.org', code: '85354-9', display: 'Blood pressure panel' },
              { system: 'http://loinc.org', code: '65853-4', display: 'Framingham 10-year CVD risk' },
            ],
          },
          component: [
            { code: { text: 'Systolic BP' }, valueQuantity: { value: patient.sbp, unit: 'mmHg' } },
            { code: { text: 'Diastolic BP' }, valueQuantity: { value: patient.dbp, unit: 'mmHg' } },
            { code: { text: 'Total Cholesterol' }, valueQuantity: { value: patient.total_chol, unit: 'mg/dL' } },
            { code: { text: 'HDL Cholesterol' }, valueQuantity: { value: patient.hdl_chol, unit: 'mg/dL' } },
            { code: { text: 'Framingham 10-Yr CVD Risk' }, valueQuantity: { value: fc.framingham_primary_pct, unit: '%' } },
            { code: { text: 'CDSS Composite CF' }, valueQuantity: { value: fc.composite_cvd_cf, unit: 'CF' } },
          ],
        },
      },
      {
        resource: {
          resourceType: 'RiskAssessment',
          status: 'final',
          prediction: [
            {
              outcome: { text: '10-Year Cardiovascular Event' },
              probabilityDecimal: roundN(fc.framingham_primary_pct / 100.0, 4),
              qualitativeRisk: { text: fc.overall_risk_tier },
            },
          ],
        },
      },
      ...fc.icd10_codes.map((item) => ({
        resource: {
          resourceType: 'Condition',
          clinicalStatus: { coding: [{ code: 'provisional' }] },
          code: {
            coding: [
              {
                system: 'http://hl7.org/fhir/sid/icd-10',
                code: item.code,
                display: item.description,
              },
            ],
          },
        },
      })),
    ],
  };
}

export const PRESET_PATIENTS: PatientFacts[] = [
  {
    patient_id: 'PKM-YOG-2026-042',
    name: 'Tn. Budi Santoso (Worked Case)',
    dob: '1968-04-12',
    age: 58,
    sex: 'M',
    sbp: 164,
    dbp: 98,
    on_bp_meds: true,
    total_chol: 262,
    hdl_chol: 36,
    bmi: 28.4,
    fasting_glucose: 134,
    diabetes: true,
    smoker: true,
    chest_pain_type: 1,
    exang: true,
    oldpeak: 1.8,
    slope: 2,
    restecg: 2,
    thalach: 112,
    ca: 1,
    thal: 7,
    atrial_risk_flag: false,
  },
  {
    patient_id: 'PKM-YOG-2026-019',
    name: 'Ny. Siti Rahmawati (Moderate Risk)',
    dob: '1974-08-24',
    age: 52,
    sex: 'F',
    sbp: 146,
    dbp: 92,
    on_bp_meds: false,
    total_chol: 245,
    hdl_chol: 46,
    bmi: 26.8,
    fasting_glucose: 114,
    diabetes: false,
    smoker: false,
    chest_pain_type: 2,
    exang: false,
    oldpeak: 0.3,
    slope: 1,
    restecg: 0,
    thalach: 144,
    ca: null,
    thal: null,
    atrial_risk_flag: false,
  },
  {
    patient_id: 'PKM-YOG-2026-007',
    name: 'Sdr. Andi Pratama (Low Risk)',
    dob: '1992-11-03',
    age: 34,
    sex: 'M',
    sbp: 116,
    dbp: 74,
    on_bp_meds: false,
    total_chol: 178,
    hdl_chol: 54,
    bmi: 22.3,
    fasting_glucose: 90,
    diabetes: false,
    smoker: false,
    chest_pain_type: 0,
    exang: false,
    oldpeak: 0.0,
    slope: 1,
    restecg: 0,
    thalach: 172,
    ca: null,
    thal: null,
    atrial_risk_flag: false,
  },
  {
    patient_id: 'PKM-YOG-2026-088',
    name: 'Ny. Kartini Wijaya (Hypertensive Crisis)',
    dob: '1962-01-19',
    age: 64,
    sex: 'F',
    sbp: 188,
    dbp: 116,
    on_bp_meds: true,
    total_chol: 230,
    hdl_chol: 42,
    bmi: 27.5,
    fasting_glucose: 129,
    diabetes: true,
    smoker: false,
    chest_pain_type: 4,
    exang: false,
    oldpeak: 1.1,
    slope: 2,
    restecg: 2,
    thalach: 120,
    ca: null,
    thal: null,
    atrial_risk_flag: true,
  },
];

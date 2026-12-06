"""CardioGuard CDSS Core Clinical Inference Engine.

Implements:
1. Sex-specific Framingham 2008 10-Year General CVD Risk equations
   (D'Agostino et al., Circulation 2008): both Lipids model and BMI Office model.
2. 28 explicit clinical IF-THEN rules aligned with PERKI, WHO PEN, Kemenkes
   Puskesmas primary-care guidelines, and ICD-10 / HL7 FHIR SATUSEHAT coding.
3. MYCIN-style Certainty Factor (CF) combination (`cf_combine`), combining both
   risk-elevating evidence (+CF) and protective/normal-finding evidence (-CF).
4. Forward Chaining (data-driven) and Backward Chaining (goal-driven) inference.
5. Worked patient case export (`engine/results/worked_case_trace.json`).
"""

from __future__ import annotations

import json
import math
from dataclasses import dataclass, asdict
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional


# ---------------------------------------------------------------------------
# 1. Framingham 2008 General CVD Risk Coefficients (D'Agostino et al., 2008)
# ---------------------------------------------------------------------------

FRAMINGHAM_LIPIDS_PARAMS = {
    "M": {
        "s0_10": 0.88936,
        "mean_sum": 23.9802,
        "b_age": 3.06117,
        "b_tc": 1.12370,
        "b_hdl": -0.93263,
        "b_sbp_untreated": 1.93303,
        "b_sbp_treated": 1.99881,
        "b_smoker": 0.65451,
        "b_diabetes": 0.57367,
    },
    "F": {
        "s0_10": 0.95012,
        "mean_sum": 26.1931,
        "b_age": 2.32888,
        "b_tc": 1.20904,
        "b_hdl": -0.70833,
        "b_sbp_untreated": 2.76157,
        "b_sbp_treated": 2.82263,
        "b_smoker": 0.52873,
        "b_diabetes": 0.69154,
    },
}

FRAMINGHAM_BMI_PARAMS = {
    "M": {
        "s0_10": 0.88431,
        "mean_sum": 23.9388,
        "b_age": 3.11296,
        "b_bmi": 0.79277,
        "b_sbp_untreated": 1.85508,
        "b_sbp_treated": 1.92672,
        "b_smoker": 0.70953,
        "b_diabetes": 0.53160,
    },
    "F": {
        "s0_10": 0.94833,
        "mean_sum": 26.0145,
        "b_age": 2.72107,
        "b_bmi": 0.51125,
        "b_sbp_untreated": 2.81291,
        "b_sbp_treated": 2.88267,
        "b_smoker": 0.61868,
        "b_diabetes": 0.77763,
    },
}


def normalize_sex(sex: str | int | float) -> str:
    """Normalize sex representation ('M'/'F', 1/0, 'male'/'female') to 'M' or 'F'."""
    if isinstance(sex, (int, float)):
        return "M" if int(sex) == 1 else "F"
    s = str(sex).strip().upper()
    if s in {"M", "MALE", "1", "L", "LAKI-LAKI"}:
        return "M"
    return "F"


def classify_framingham_tier(risk_pct: float) -> str:
    """Classify 10-year CVD risk percentage into standard clinical tiers."""
    if risk_pct >= 20.0:
        return "High"
    if risk_pct >= 10.0:
        return "Moderate"
    return "Low"


def compute_framingham_lipids(
    age: float,
    sex: str | int,
    sbp: float,
    on_bp_meds: bool,
    total_chol: float,
    hdl_chol: float,
    smoker: bool,
    diabetes: bool,
) -> Dict[str, Any]:
    """Compute Framingham 2008 10-Year CVD Risk using the Lipid-based Cox model."""
    sx = normalize_sex(sex)
    p = FRAMINGHAM_LIPIDS_PARAMS[sx]
    safe_age = max(20.0, min(95.0, float(age)))
    safe_sbp = max(80.0, min(250.0, float(sbp)))
    safe_tc = max(100.0, min(600.0, float(total_chol)))
    safe_hdl = max(15.0, min(150.0, float(hdl_chol)))

    b_sbp = p["b_sbp_treated"] if on_bp_meds else p["b_sbp_untreated"]
    linear_sum = (
        p["b_age"] * math.log(safe_age)
        + p["b_tc"] * math.log(safe_tc)
        + p["b_hdl"] * math.log(safe_hdl)
        + b_sbp * math.log(safe_sbp)
        + p["b_smoker"] * (1.0 if smoker else 0.0)
        + p["b_diabetes"] * (1.0 if diabetes else 0.0)
    )
    risk = 1.0 - (p["s0_10"] ** math.exp(linear_sum - p["mean_sum"]))
    risk_pct = round(max(0.0, min(99.9, risk * 100.0)), 2)
    return {
        "model": "Framingham 2008 Lipids",
        "sex": sx,
        "linear_predictor": round(linear_sum, 5),
        "mean_sum": p["mean_sum"],
        "s0_10": p["s0_10"],
        "risk_probability": round(risk, 5),
        "risk_pct": risk_pct,
        "tier": classify_framingham_tier(risk_pct),
    }


def compute_framingham_bmi(
    age: float,
    sex: str | int,
    sbp: float,
    on_bp_meds: bool,
    bmi: float,
    smoker: bool,
    diabetes: bool,
) -> Dict[str, Any]:
    """Compute Framingham 2008 10-Year CVD Risk using the BMI Office-based model."""
    sx = normalize_sex(sex)
    p = FRAMINGHAM_BMI_PARAMS[sx]
    safe_age = max(20.0, min(95.0, float(age)))
    safe_sbp = max(80.0, min(250.0, float(sbp)))
    safe_bmi = max(14.0, min(60.0, float(bmi)))

    b_sbp = p["b_sbp_treated"] if on_bp_meds else p["b_sbp_untreated"]
    linear_sum = (
        p["b_age"] * math.log(safe_age)
        + p["b_bmi"] * math.log(safe_bmi)
        + b_sbp * math.log(safe_sbp)
        + p["b_smoker"] * (1.0 if smoker else 0.0)
        + p["b_diabetes"] * (1.0 if diabetes else 0.0)
    )
    risk = 1.0 - (p["s0_10"] ** math.exp(linear_sum - p["mean_sum"]))
    risk_pct = round(max(0.0, min(99.9, risk * 100.0)), 2)
    return {
        "model": "Framingham 2008 BMI Office",
        "sex": sx,
        "linear_predictor": round(linear_sum, 5),
        "mean_sum": p["mean_sum"],
        "s0_10": p["s0_10"],
        "risk_probability": round(risk, 5),
        "risk_pct": risk_pct,
        "tier": classify_framingham_tier(risk_pct),
    }


# ---------------------------------------------------------------------------
# 2. Certainty Factor (MYCIN CF) Combination
# ---------------------------------------------------------------------------

def cf_combine(cf1: float, cf2: float) -> float:
    """Combine two Certainty Factors using standard MYCIN combination rules."""
    if cf1 > 0.0 and cf2 > 0.0:
        return round(cf1 + cf2 * (1.0 - cf1), 6)
    if cf1 < 0.0 and cf2 < 0.0:
        return round(cf1 + cf2 * (1.0 + cf1), 6)
    denom = 1.0 - min(abs(cf1), abs(cf2))
    if denom <= 1e-12:
        return 0.0
    return round((cf1 + cf2) / denom, 6)


def combine_cf_list(cfs: List[float]) -> float:
    """Sequentially combine a list of Certainty Factors."""
    if not cfs:
        return 0.0
    acc = cfs[0]
    for cf in cfs[1:]:
        acc = cf_combine(acc, cf)
    return round(acc, 4)


# ---------------------------------------------------------------------------
# 3. Clinical Patient Fact Model & 28 Explicit IF-THEN Knowledge Base Rules
# ---------------------------------------------------------------------------

@dataclass
class PatientFacts:
    """Structured clinical intake facts for a Puskesmas / primary-care patient."""
    patient_id: str = "PAT-001"
    name: str = "Clinical Case"
    age: float = 55.0
    sex: str = "M"
    sbp: float = 130.0
    dbp: float = 82.0
    on_bp_meds: bool = False
    total_chol: Optional[float] = 210.0
    hdl_chol: Optional[float] = 45.0
    bmi: float = 25.0
    fasting_glucose: Optional[float] = 98.0
    diabetes: bool = False
    smoker: bool = False
    chest_pain_type: int = 0          # 0=none, 1=typical angina, 2=atypical, 3=non-anginal, 4=asymptomatic
    exang: bool = False               # exercise-induced angina
    oldpeak: float = 0.0              # ST depression (mm)
    slope: int = 1                    # 1=upsloping, 2=flat, 3=downsloping
    restecg: int = 0                  # 0=normal, 1=ST-T wave abn, 2=LVH
    thalach: Optional[float] = None   # max heart rate
    ca: Optional[int] = None          # major vessels colored (0-3)
    thal: Optional[int] = None        # 3=normal, 6=fixed defect, 7=reversible defect
    atrial_risk_flag: bool = False    # palpitations / AFib suspicion


@dataclass
class ClinicalRule:
    """Declarative clinical IF-THEN rule with CF, ICD-10 mapping, and goal tags."""
    rule_id: str
    name: str
    category: str
    if_text: str
    then_text: str
    target_hypothesis: str
    cf: float
    icd10_codes: List[str]
    recommendation: str
    required_subgoals: List[str]
    predicate: Callable[[Dict[str, Any]], bool]


ICD10_CATALOG = {
    "I10": "Essential (primary) hypertension",
    "I16.9": "Hypertensive crisis, unspecified",
    "R03.0": "Elevated blood-pressure reading, without diagnosis of hypertension",
    "E78.5": "Hyperlipidemia, unspecified",
    "E78.0": "Pure hypercholesterolemia",
    "E78.6": "Lipoprotein deficiency (Low HDL)",
    "E11.9": "Type 2 diabetes mellitus without complications",
    "R73.0": "Abnormal glucose / Impaired fasting glucose",
    "E66.9": "Obesity, unspecified",
    "E88.81": "Metabolic syndrome",
    "Z87.891": "Personal history of nicotine dependence / Tobacco exposure",
    "F17.2": "Nicotine dependence",
    "I20.9": "Angina pectoris, unspecified",
    "I25.9": "Chronic ischemic heart disease, unspecified",
    "I63.9": "Cerebral infarction risk advisory, unspecified",
    "Z13.6": "Encounter for screening for cardiovascular disorders",
    "Z00.0": "Encounter for general adult medical examination (Low risk)",
}


def build_working_memory(patient: PatientFacts) -> Dict[str, Any]:
    """Derive baseline Framingham metrics and normalized clinical flags into WM."""
    sx = normalize_sex(patient.sex)
    has_lipids = patient.total_chol is not None and patient.hdl_chol is not None
    effective_hdl = patient.hdl_chol if patient.hdl_chol is not None else (45.0 if sx == "M" else 52.0)
    effective_tc = patient.total_chol if patient.total_chol is not None else 200.0
    dm_flag = bool(patient.diabetes or (patient.fasting_glucose is not None and patient.fasting_glucose >= 126.0))

    fram_lipids = compute_framingham_lipids(
        age=patient.age,
        sex=sx,
        sbp=patient.sbp,
        on_bp_meds=patient.on_bp_meds,
        total_chol=effective_tc,
        hdl_chol=effective_hdl,
        smoker=patient.smoker,
        diabetes=dm_flag,
    )
    fram_bmi = compute_framingham_bmi(
        age=patient.age,
        sex=sx,
        sbp=patient.sbp,
        on_bp_meds=patient.on_bp_meds,
        bmi=patient.bmi,
        smoker=patient.smoker,
        diabetes=dm_flag,
    )
    primary_fram = fram_lipids if has_lipids else fram_bmi

    met_components = 0
    if patient.sbp >= 130 or patient.dbp >= 85 or patient.on_bp_meds:
        met_components += 1
    if dm_flag or (patient.fasting_glucose is not None and patient.fasting_glucose >= 100):
        met_components += 1
    if (sx == "M" and effective_hdl < 40) or (sx == "F" and effective_hdl < 50):
        met_components += 1
    if patient.bmi >= 25.0:
        met_components += 1
    if effective_tc >= 240.0:
        met_components += 1

    expected_max_hr = 220.0 - patient.age
    low_hr_reserve = (
        patient.thalach is not None and patient.thalach < (expected_max_hr * 0.78)
    )

    wm: Dict[str, Any] = {
        "patient_id": patient.patient_id,
        "name": patient.name,
        "age": patient.age,
        "sex": sx,
        "sbp": patient.sbp,
        "dbp": patient.dbp,
        "on_bp_meds": patient.on_bp_meds,
        "total_chol": patient.total_chol,
        "hdl_chol": patient.hdl_chol,
        "effective_tc": effective_tc,
        "effective_hdl": effective_hdl,
        "has_lipids": has_lipids,
        "bmi": patient.bmi,
        "fasting_glucose": patient.fasting_glucose,
        "diabetes": dm_flag,
        "smoker": patient.smoker,
        "chest_pain_type": patient.chest_pain_type,
        "exang": patient.exang,
        "oldpeak": patient.oldpeak,
        "slope": patient.slope,
        "restecg": patient.restecg,
        "thalach": patient.thalach,
        "ca": patient.ca,
        "thal": patient.thal,
        "atrial_risk_flag": patient.atrial_risk_flag,
        "framingham_lipids": fram_lipids,
        "framingham_bmi": fram_bmi,
        "framingham_pct": primary_fram["risk_pct"],
        "framingham_tier": primary_fram["tier"],
        "framingham_model_used": primary_fram["model"],
        "metabolic_components": met_components,
        "low_hr_reserve": low_hr_reserve,
        "assertions": set(),
    }
    return wm


def get_clinical_rules() -> List[ClinicalRule]:
    """Return all 28 explicit clinical IF-THEN rules for CardioGuard CDSS."""
    return [
        # --- BP Staging & Hypertension (R01-R05) ---
        ClinicalRule(
            rule_id="R01",
            name="Hypertensive Crisis Emergency",
            category="Blood Pressure & Hypertensive Urgency",
            if_text="IF SBP >= 180 mmHg OR DBP >= 120 mmHg",
            then_text="THEN Classify Hypertensive Crisis AND Trigger Urgent Referral [I10, I16.9]",
            target_hypothesis="H_URGENT_REFERRAL",
            cf=0.90,
            icd10_codes=["I10", "I16.9"],
            recommendation="Immediate BP stabilization and urgent hospital/ED transfer.",
            required_subgoals=["sbp >= 180 or dbp >= 120"],
            predicate=lambda wm: wm["sbp"] >= 180 or wm["dbp"] >= 120,
        ),
        ClinicalRule(
            rule_id="R02",
            name="Stage 2 Hypertension",
            category="Blood Pressure & Hypertensive Urgency",
            if_text="IF (160 <= SBP < 180) OR (100 <= DBP < 120)",
            then_text="THEN Diagnose Stage 2 Hypertension AND Dual Antihypertensive Therapy [I10]",
            target_hypothesis="H_ANTIHYPERTENSIVE",
            cf=0.72,
            icd10_codes=["I10"],
            recommendation="Initiate dual-agent antihypertensive therapy (ACEi/ARB + CCB) per PERKI 2021; 2-week review.",
            required_subgoals=["(160 <= sbp < 180) or (100 <= dbp < 120)"],
            predicate=lambda wm: (160 <= wm["sbp"] < 180 or 100 <= wm["dbp"] < 120) and not (wm["sbp"] >= 180 or wm["dbp"] >= 120),
        ),
        ClinicalRule(
            rule_id="R03",
            name="Stage 1 Hypertension",
            category="Blood Pressure & Hypertensive Urgency",
            if_text="IF (140 <= SBP < 160) OR (90 <= DBP < 100)",
            then_text="THEN Diagnose Stage 1 Hypertension AND Antihypertensive Plan [I10]",
            target_hypothesis="H_ANTIHYPERTENSIVE",
            cf=0.62,
            icd10_codes=["I10"],
            recommendation="Start lifestyle modification (DASH, Na <2g/day) plus first-line monotherapy (CCB or ACEi).",
            required_subgoals=["(140 <= sbp < 160) or (90 <= dbp < 100)"],
            predicate=lambda wm: (140 <= wm["sbp"] < 160 or 90 <= wm["dbp"] < 100) and not (wm["sbp"] >= 160 or wm["dbp"] >= 100),
        ),
        ClinicalRule(
            rule_id="R04",
            name="Elevated Blood Pressure / Prehypertension",
            category="Blood Pressure & Hypertensive Urgency",
            if_text="IF (120 <= SBP < 140) OR (80 <= DBP < 90) AND NOT Hypertension",
            then_text="THEN Flag Elevated BP AND Lifestyle Counseling [R03.0]",
            target_hypothesis="H_LOW_RISK",
            cf=0.35,
            icd10_codes=["R03.0"],
            recommendation="Counsel low-sodium diet, aerobic exercise 150 min/week, and re-measure BP in 3 months.",
            required_subgoals=["elevated_bp_range"],
            predicate=lambda wm: (120 <= wm["sbp"] < 140 or 80 <= wm["dbp"] < 90) and wm["sbp"] < 140 and wm["dbp"] < 90,
        ),
        ClinicalRule(
            rule_id="R05",
            name="Uncontrolled Treated Hypertension",
            category="Blood Pressure & Hypertensive Urgency",
            if_text="IF On_BP_Meds == True AND (SBP >= 140 OR DBP >= 90)",
            then_text="THEN Flag Uncontrolled Treated Hypertension AND Step-Up Regimen [I10]",
            target_hypothesis="H_ANTIHYPERTENSIVE",
            cf=0.70,
            icd10_codes=["I10"],
            recommendation="Audit medication adherence and escalate dose or add second-line antihypertensive agent.",
            required_subgoals=["on_bp_meds", "sbp >= 140 or dbp >= 90"],
            predicate=lambda wm: wm["on_bp_meds"] and (wm["sbp"] >= 140 or wm["dbp"] >= 90),
        ),

        # --- Lipid Risk & Dyslipidemia (R06-R09) ---
        ClinicalRule(
            rule_id="R06",
            name="Severe Hypercholesterolemia",
            category="Lipid & Dyslipidemia Management",
            if_text="IF Total_Cholesterol >= 280 mg/dL",
            then_text="THEN High-Intensity Statin Indication AND Familial Dyslipidemia Screen [E78.0]",
            target_hypothesis="H_STATIN_THERAPY",
            cf=0.76,
            icd10_codes=["E78.0", "E78.5"],
            recommendation="Initiate high-intensity statin (Atorvastatin 40mg or Rosuvastatin 20mg) and recheck fasting lipids in 6–8 weeks.",
            required_subgoals=["total_chol >= 280"],
            predicate=lambda wm: wm["effective_tc"] >= 280.0,
        ),
        ClinicalRule(
            rule_id="R07",
            name="Moderate Hypercholesterolemia / Dyslipidemia",
            category="Lipid & Dyslipidemia Management",
            if_text="IF 240 <= Total_Cholesterol < 280 mg/dL",
            then_text="THEN Diagnose Dyslipidemia AND Moderate Statin Consideration [E78.5]",
            target_hypothesis="H_STATIN_THERAPY",
            cf=0.60,
            icd10_codes=["E78.5"],
            recommendation="Prescribe moderate-intensity statin (Simvastatin 20mg or Atorvastatin 10–20mg) alongside low-saturated-fat diet.",
            required_subgoals=["240 <= total_chol < 280"],
            predicate=lambda wm: 240.0 <= wm["effective_tc"] < 280.0,
        ),
        ClinicalRule(
            rule_id="R08",
            name="Borderline Elevated Cholesterol",
            category="Lipid & Dyslipidemia Management",
            if_text="IF 200 <= Total_Cholesterol < 240 mg/dL",
            then_text="THEN Flag Borderline Hypercholesterolemia [E78.5]",
            target_hypothesis="H_HIGH_CVD_RISK",
            cf=0.08,
            icd10_codes=["E78.5"],
            recommendation="Therapeutic lifestyle change (reduce trans/saturated fats, increase soluble fiber) and recheck in 6 months.",
            required_subgoals=["200 <= total_chol < 240"],
            predicate=lambda wm: 200.0 <= wm["effective_tc"] < 240.0,
        ),
        ClinicalRule(
            rule_id="R09",
            name="Low Protective HDL Cholesterol",
            category="Lipid & Dyslipidemia Management",
            if_text="IF (Sex=='M' AND HDL < 40) OR (Sex=='F' AND HDL < 50)",
            then_text="THEN Cardiometabolic Risk Enhancer: Low HDL [E78.6]",
            target_hypothesis="H_HIGH_CVD_RISK",
            cf=0.18,
            icd10_codes=["E78.6"],
            recommendation="Prescribe structured aerobic exercise and smoking cessation to raise protective HDL-C.",
            required_subgoals=["low_hdl_threshold"],
            predicate=lambda wm: (wm["sex"] == "M" and wm["effective_hdl"] < 40.0) or (wm["sex"] == "F" and wm["effective_hdl"] < 50.0),
        ),

        # --- Diabetes & Metabolic Syndrome (R10-R13) ---
        ClinicalRule(
            rule_id="R10",
            name="Type 2 Diabetes Mellitus Risk Amplifier",
            category="Diabetes & Metabolic Syndrome",
            if_text="IF Diabetes == True OR Fasting_Glucose >= 126 mg/dL",
            then_text="THEN Diagnose/Confirm T2DM Risk Amplifier [E11.9]",
            target_hypothesis="H_HIGH_CVD_RISK",
            cf=0.22,
            icd10_codes=["E11.9"],
            recommendation="Enroll in Prolanis DM program, target HbA1c <7.0%, check eGFR/urine albumin, and evaluate statin + ACEi.",
            required_subgoals=["diabetes_or_fpg_ge_126"],
            predicate=lambda wm: wm["diabetes"],
        ),
        ClinicalRule(
            rule_id="R11",
            name="Impaired Fasting Glucose (Prediabetes)",
            category="Diabetes & Metabolic Syndrome",
            if_text="IF NOT Diabetes AND 100 <= Fasting_Glucose < 126 mg/dL",
            then_text="THEN Flag Impaired Fasting Glucose [R73.0]",
            target_hypothesis="H_HIGH_CVD_RISK",
            cf=0.10,
            icd10_codes=["R73.0"],
            recommendation="Order 2-hour OGTT / HbA1c and initiate intensive dietary carbohydrate control + 5–7% weight loss.",
            required_subgoals=["100 <= fasting_glucose < 126"],
            predicate=lambda wm: (not wm["diabetes"]) and wm["fasting_glucose"] is not None and 100.0 <= wm["fasting_glucose"] < 126.0,
        ),
        ClinicalRule(
            rule_id="R12",
            name="Obesity (Asia-Pacific Cutoff)",
            category="Diabetes & Metabolic Syndrome",
            if_text="IF BMI >= 25.0 kg/m^2",
            then_text="THEN Flag Obesity / Adiposity Risk [E66.9]",
            target_hypothesis="H_HIGH_CVD_RISK",
            cf=0.10,
            icd10_codes=["E66.9"],
            recommendation="Target caloric deficit of 500 kcal/day and structured physical activity per Kemenkes PTM protocol.",
            required_subgoals=["bmi >= 25.0"],
            predicate=lambda wm: wm["bmi"] >= 25.0,
        ),
        ClinicalRule(
            rule_id="R13",
            name="Metabolic Syndrome Cluster",
            category="Diabetes & Metabolic Syndrome",
            if_text="IF Metabolic_Syndrome_Components >= 3",
            then_text="THEN Diagnose Metabolic Syndrome Cluster [E88.81]",
            target_hypothesis="H_HIGH_CVD_RISK",
            cf=0.24,
            icd10_codes=["E88.81"],
            recommendation="Initiate multi-domain Prolanis metabolic protocol targeting BP, lipids, glycemia, and waist circumference.",
            required_subgoals=["metabolic_components >= 3"],
            predicate=lambda wm: wm["metabolic_components"] >= 3,
        ),

        # --- Behavioral & Age/Sex Modifiers (R14-R16) ---
        ClinicalRule(
            rule_id="R14",
            name="Active Tobacco Smoking",
            category="Behavioral & Baseline Modifiers",
            if_text="IF Smoker == True",
            then_text="THEN Tobacco Cardiovascular Risk Amplifier [Z87.891, F17.2]",
            target_hypothesis="H_HIGH_CVD_RISK",
            cf=0.20,
            icd10_codes=["Z87.891", "F17.2"],
            recommendation="Deliver 5A smoking cessation counseling and refer to Puskesmas Upaya Berhenti Merokok (UBM) clinic.",
            required_subgoals=["smoker == True"],
            predicate=lambda wm: wm["smoker"],
        ),
        ClinicalRule(
            rule_id="R15",
            name="Age-Related Vascular Risk Threshold",
            category="Behavioral & Baseline Modifiers",
            if_text="IF (Sex=='M' AND Age >= 55) OR (Sex=='F' AND Age >= 65)",
            then_text="THEN Age-Elevated Cardiovascular Baseline [Z13.6]",
            target_hypothesis="H_HIGH_CVD_RISK",
            cf=0.14,
            icd10_codes=["Z13.6"],
            recommendation="Maintain semi-annual cardiovascular and renal biomarker screening.",
            required_subgoals=["age_risk_threshold"],
            predicate=lambda wm: (wm["sex"] == "M" and wm["age"] >= 55) or (wm["sex"] == "F" and wm["age"] >= 65),
        ),
        ClinicalRule(
            rule_id="R16",
            name="Combined Hypertensive-Lipid Synergy",
            category="Behavioral & Baseline Modifiers",
            if_text="IF Age >= 45 AND SBP >= 140 AND Total_Cholesterol >= 240",
            then_text="THEN Multiplicative Atherosclerotic Risk [I25.9]",
            target_hypothesis="H_HIGH_CVD_RISK",
            cf=0.22,
            icd10_codes=["I25.9"],
            recommendation="Combine antihypertensive and statin therapy to address synergistic endothelial risk.",
            required_subgoals=["age >= 45", "sbp >= 140", "total_chol >= 240"],
            predicate=lambda wm: wm["age"] >= 45 and wm["sbp"] >= 140 and wm["effective_tc"] >= 240.0,
        ),

        # --- Framingham Risk Tier & Therapy Indications (R17-R21) ---
        ClinicalRule(
            rule_id="R17",
            name="Framingham High 10-Year CVD Risk",
            category="Framingham Risk Stratification",
            if_text="IF Framingham_10Yr_Risk >= 20.0%",
            then_text="THEN High 10-Year CVD Risk Tier [Z13.6, I25.9]",
            target_hypothesis="H_HIGH_CVD_RISK",
            cf=0.28,
            icd10_codes=["Z13.6", "I25.9"],
            recommendation="Aggressive primary prevention: statin therapy, BP target <130/80 mmHg, 12-lead ECG, and 1-month review.",
            required_subgoals=["framingham_pct >= 20.0"],
            predicate=lambda wm: wm["framingham_pct"] >= 20.0,
        ),
        ClinicalRule(
            rule_id="R18",
            name="Framingham Moderate 10-Year CVD Risk",
            category="Framingham Risk Stratification",
            if_text="IF 10.0% <= Framingham_10Yr_Risk < 20.0%",
            then_text="THEN Moderate 10-Year CVD Risk Tier [Z13.6]",
            target_hypothesis="H_HIGH_CVD_RISK",
            cf=0.12,
            icd10_codes=["Z13.6"],
            recommendation="Review risk enhancers (family history, BMI, HDL), intensify lifestyle intervention, consider moderate statin.",
            required_subgoals=["10.0 <= framingham_pct < 20.0"],
            predicate=lambda wm: 10.0 <= wm["framingham_pct"] < 20.0,
        ),
        ClinicalRule(
            rule_id="R19",
            name="Framingham Low 10-Year CVD Risk",
            category="Framingham Risk Stratification",
            if_text="IF Framingham_10Yr_Risk < 10.0% AND No_Acute_Ischemic_Signs",
            then_text="THEN Low 10-Year CVD Risk Tier [Z00.0]",
            target_hypothesis="H_LOW_RISK",
            cf=0.65,
            icd10_codes=["Z00.0"],
            recommendation="Continue preventive nutrition, physical activity, and annual Puskesmas Posbindu PTM check-up.",
            required_subgoals=["framingham_pct < 10.0", "no_acute_signs"],
            predicate=lambda wm: wm["framingham_pct"] < 10.0 and wm["chest_pain_type"] not in (1, 4) and not wm["exang"] and wm["oldpeak"] < 1.0,
        ),
        ClinicalRule(
            rule_id="R20",
            name="PERKI / ACC-AHA Statin Therapy Indication",
            category="Pharmacotherapy Decision",
            if_text="IF Framingham_Risk >= 10.0% OR Total_Chol >= 240 OR (Diabetes AND Age >= 40)",
            then_text="THEN Statin Therapy Indicated [E78.5]",
            target_hypothesis="H_STATIN_THERAPY",
            cf=0.72,
            icd10_codes=["E78.5"],
            recommendation="Initiate statin therapy (moderate-to-high intensity based on Framingham tier) after baseline ALT check.",
            required_subgoals=["framingham >= 10 or tc >= 240 or (dm and age >= 40)"],
            predicate=lambda wm: wm["framingham_pct"] >= 10.0 or wm["effective_tc"] >= 240.0 or (wm["diabetes"] and wm["age"] >= 40),
        ),
        ClinicalRule(
            rule_id="R21",
            name="PERKI Antihypertensive Therapy Indication",
            category="Pharmacotherapy Decision",
            if_text="IF SBP >= 140 OR DBP >= 90 OR (Framingham_Risk >= 10.0% AND SBP >= 130)",
            then_text="THEN Antihypertensive Pharmacotherapy Indicated [I10]",
            target_hypothesis="H_ANTIHYPERTENSIVE",
            cf=0.68,
            icd10_codes=["I10"],
            recommendation="Start or titrate antihypertensive therapy targeting SBP <130–140 mmHg depending on CVD risk tier.",
            required_subgoals=["bp_treatment_threshold"],
            predicate=lambda wm: wm["sbp"] >= 140 or wm["dbp"] >= 90 or (wm["framingham_pct"] >= 10.0 and wm["sbp"] >= 130),
        ),

        # --- Acute / Ischemic Symptoms, ECG & Urgent Referral (R22-R28) ---
        ClinicalRule(
            rule_id="R22",
            name="Typical Angina Pectoris Presentation",
            category="Ischemic & ECG Evaluation",
            if_text="IF Chest_Pain_Type == Typical_Angina (1)",
            then_text="THEN Suspected Angina Pectoris / Myocardial Ischemia [I20.9]",
            target_hypothesis="H_HIGH_CVD_RISK",
            cf=0.28,
            icd10_codes=["I20.9"],
            recommendation="Perform immediate 12-lead ECG, assess troponin/symptom duration, and evaluate for acute coronary syndrome.",
            required_subgoals=["chest_pain_type == 1"],
            predicate=lambda wm: wm["chest_pain_type"] == 1,
        ),
        ClinicalRule(
            rule_id="R23",
            name="Exercise-Induced Angina",
            category="Ischemic & ECG Evaluation",
            if_text="IF Exercise_Induced_Angina == True",
            then_text="THEN High Probability of Obstructive CAD [I20.9, I25.9]",
            target_hypothesis="H_HIGH_CVD_RISK",
            cf=0.38,
            icd10_codes=["I20.9", "I25.9"],
            recommendation="Restrict strenuous exertion, initiate antianginal evaluation, and arrange cardiology stress/angiography workup.",
            required_subgoals=["exang == True"],
            predicate=lambda wm: wm["exang"],
        ),
        ClinicalRule(
            rule_id="R24",
            name="Ischemic ST-Segment Depression / Flat-Down Slope",
            category="Ischemic & ECG Evaluation",
            if_text="IF ST_Oldpeak >= 1.2 mm OR (ST_Oldpeak >= 0.6 mm AND ST_Slope >= 2)",
            then_text="THEN Objective ECG Ischemic Burden [I25.9]",
            target_hypothesis="H_HIGH_CVD_RISK",
            cf=0.40,
            icd10_codes=["I25.9"],
            recommendation="High suspicion of myocardial ischemia; prioritize cardiology (SpJP) diagnostic referral.",
            required_subgoals=["ischemic_st_depression"],
            predicate=lambda wm: wm["oldpeak"] >= 1.2 or (wm["oldpeak"] >= 0.6 and wm["slope"] >= 2),
        ),
        ClinicalRule(
            rule_id="R25",
            name="Asymptomatic / Silent Ischemic Pattern",
            category="Ischemic & ECG Evaluation",
            if_text="IF Chest_Pain_Type == Asymptomatic (4) AND (Exang OR Oldpeak >= 0.5 OR RestECG == 2 OR Age >= 50)",
            then_text="THEN Silent Myocardial Ischemia Risk [I25.9]",
            target_hypothesis="H_HIGH_CVD_RISK",
            cf=0.42,
            icd10_codes=["I25.9"],
            recommendation="Do not rely on absence of chest pain; perform resting ECG and risk-stratified specialist evaluation.",
            required_subgoals=["cp == 4", "ischemic_or_ecg_cofactor"],
            predicate=lambda wm: wm["chest_pain_type"] == 4 and (wm["exang"] or wm["oldpeak"] >= 0.5 or wm["restecg"] == 2 or wm["age"] >= 50),
        ),
        ClinicalRule(
            rule_id="R26",
            name="Urgent Cardiology (SpJP) Referral Trigger",
            category="Referral & Escalation",
            if_text="IF Crisis_BP OR Framingham >= 30% OR (Angina AND Ischemic_ECG) OR Fluoroscopy_Vessels >= 1 OR Reversible_Thal_Defect",
            then_text="THEN Urgent Secondary Cardiology (SpJP) Referral [I25.9]",
            target_hypothesis="H_URGENT_REFERRAL",
            cf=0.65,
            icd10_codes=["I25.9"],
            recommendation="Issue BPJS/SATUSEHAT FKRTL referral letter to Cardiology (SpJP) with ECG & lipid panel attachments.",
            required_subgoals=["urgent_referral_criteria"],
            predicate=lambda wm: (
                wm["sbp"] >= 180
                or wm["dbp"] >= 120
                or wm["framingham_pct"] >= 30.0
                or (wm["chest_pain_type"] in (1, 4) and (wm["exang"] or wm["oldpeak"] >= 1.2))
                or (wm["ca"] is not None and wm["ca"] >= 1)
                or (wm["thal"] is not None and wm["thal"] in (6, 7))
            ),
        ),
        ClinicalRule(
            rule_id="R27",
            name="Reduced Chronotropic / Exercise Heart Rate Reserve",
            category="Ischemic & ECG Evaluation",
            if_text="IF Max_HR < 78% of Predicted_Max_HR (220 - Age)",
            then_text="THEN Chronotropic Incompetence / Functional Risk Indicator [I25.9]",
            target_hypothesis="H_HIGH_CVD_RISK",
            cf=0.22,
            icd10_codes=["I25.9"],
            recommendation="Assess for chronotropic incompetence, beta-blocker effect, or underlying ischemic heart disease.",
            required_subgoals=["low_hr_reserve"],
            predicate=lambda wm: wm["low_hr_reserve"],
        ),
        ClinicalRule(
            rule_id="R28",
            name="Cerebrovascular / Stroke Risk Advisory",
            category="Referral & Escalation",
            if_text="IF Age >= 60 AND (SBP >= 160 OR Atrial_Risk_Flag)",
            then_text="THEN Elevated Cerebrovascular / Stroke Risk Advisory [I63.9]",
            target_hypothesis="H_URGENT_REFERRAL",
            cf=0.48,
            icd10_codes=["I63.9"],
            recommendation="Screen pulse rhythm for atrial fibrillation, intensify BP control, and educate patient on FAST stroke signs.",
            required_subgoals=["age >= 60", "sbp >= 160 or atrial_risk_flag"],
            predicate=lambda wm: wm["age"] >= 60 and (wm["sbp"] >= 160 or wm["atrial_risk_flag"]),
        ),
    ]


# ---------------------------------------------------------------------------
# 4. Forward Chaining & Backward Chaining Inference Engines
# ---------------------------------------------------------------------------

def run_forward_chaining(patient: PatientFacts) -> Dict[str, Any]:
    """Execute data-driven forward chaining across all 28 clinical rules."""
    wm = build_working_memory(patient)
    rules = get_clinical_rules()

    fired_rules: List[Dict[str, Any]] = []
    hypothesis_cfs: Dict[str, List[float]] = {
        "H_HIGH_CVD_RISK": [],
        "H_URGENT_REFERRAL": [],
        "H_STATIN_THERAPY": [],
        "H_ANTIHYPERTENSIVE": [],
        "H_LOW_RISK": [],
    }
    icd10_set: Dict[str, str] = {}
    recommendations: List[str] = []

    fired_ids = set()
    cycle_logs: List[Dict[str, Any]] = []

    for cycle in (1, 2):
        cycle_fired = []
        for rule in rules:
            if rule.rule_id in fired_ids:
                continue
            if rule.predicate(wm):
                fired_ids.add(rule.rule_id)
                wm["assertions"].add(rule.target_hypothesis)
                hypothesis_cfs[rule.target_hypothesis].append(rule.cf)
                running_cf = combine_cf_list(hypothesis_cfs[rule.target_hypothesis])

                for code in rule.icd10_codes:
                    icd10_set[code] = ICD10_CATALOG.get(code, code)
                if rule.recommendation not in recommendations:
                    recommendations.append(rule.recommendation)

                entry = {
                    "cycle": cycle,
                    "rule_id": rule.rule_id,
                    "name": rule.name,
                    "category": rule.category,
                    "if_text": rule.if_text,
                    "then_text": rule.then_text,
                    "target_hypothesis": rule.target_hypothesis,
                    "rule_cf": rule.cf,
                    "running_hypothesis_cf": running_cf,
                    "icd10_codes": rule.icd10_codes,
                    "recommendation": rule.recommendation,
                }
                fired_rules.append(entry)
                cycle_fired.append(rule.rule_id)
        if cycle_fired:
            cycle_logs.append({"cycle": cycle, "fired_rule_ids": cycle_fired})

    combined_cfs = {
        hyp: combine_cf_list(cfs) for hyp, cfs in hypothesis_cfs.items()
    }

    # Combine risk-elevating evidence with urgent referral & Framingham signal,
    # tempered by protective H_LOW_RISK evidence via MYCIN opposing CF combination.
    high_cf = combined_cfs["H_HIGH_CVD_RISK"]
    urgent_cf = combined_cfs["H_URGENT_REFERRAL"]
    low_cf = combined_cfs["H_LOW_RISK"]

    pos_cf = cf_combine(high_cf, 0.45 * urgent_cf)
    # Add continuous clinical evidence from Framingham 10-yr probability (capped at 0.25 weight)
    fram_cf = min(0.25, round((wm["framingham_pct"] / 100.0) * 0.35, 4))
    pos_with_fram = cf_combine(pos_cf, fram_cf)

    # Apply opposing low-risk evidence when protective rules fire
    if low_cf > 0.0:
        net_cf = cf_combine(pos_with_fram, -0.35 * low_cf)
    else:
        net_cf = pos_with_fram
    composite_cvd_cf = round(max(0.0, min(0.99, net_cf)), 4)

    if urgent_cf >= 0.60 or composite_cvd_cf >= 0.58 or wm["framingham_pct"] >= 20.0:
        overall_tier = "High"
    elif composite_cvd_cf >= 0.32 or wm["framingham_pct"] >= 10.0:
        overall_tier = "Moderate"
    else:
        overall_tier = "Low"

    return {
        "patient": asdict(patient),
        "framingham_lipids": wm["framingham_lipids"],
        "framingham_bmi": wm["framingham_bmi"],
        "framingham_primary_pct": wm["framingham_pct"],
        "framingham_primary_tier": wm["framingham_tier"],
        "framingham_model_used": wm["framingham_model_used"],
        "metabolic_components": wm["metabolic_components"],
        "fired_rules_count": len(fired_rules),
        "fired_rules": fired_rules,
        "cycle_logs": cycle_logs,
        "hypothesis_cfs": combined_cfs,
        "composite_cvd_cf": composite_cvd_cf,
        "overall_risk_tier": overall_tier,
        "icd10_codes": [
            {"code": k, "description": v} for k, v in icd10_set.items()
        ],
        "recommendations": recommendations,
    }


GOAL_MAP = {
    "H_HIGH_CVD_RISK": "Prove: High Cardiovascular Disease Risk",
    "H_URGENT_REFERRAL": "Prove: Urgent Cardiology (SpJP) Referral",
    "H_STATIN_THERAPY": "Prove: Statin Pharmacotherapy Indication",
    "H_ANTIHYPERTENSIVE": "Prove: Antihypertensive Therapy Indication",
    "H_LOW_RISK": "Prove: Low Cardio-Metabolic Risk Profile",
}


def run_backward_chaining(patient: PatientFacts, target_goal: str = "H_HIGH_CVD_RISK") -> Dict[str, Any]:
    """Execute goal-driven backward chaining to prove or refute a clinical goal."""
    if target_goal not in GOAL_MAP:
        raise ValueError(f"Unknown target_goal: {target_goal}. Must be one of {list(GOAL_MAP.keys())}")

    wm = build_working_memory(patient)
    rules = [r for r in get_clinical_rules() if r.target_hypothesis == target_goal]

    subgoal_evaluations: List[Dict[str, Any]] = []
    supporting_cfs: List[float] = []

    for rule in rules:
        satisfied = bool(rule.predicate(wm))
        if satisfied:
            supporting_cfs.append(rule.cf)
        subgoal_evaluations.append({
            "rule_id": rule.rule_id,
            "rule_name": rule.name,
            "if_text": rule.if_text,
            "required_subgoals": rule.required_subgoals,
            "satisfied": satisfied,
            "rule_cf": rule.cf,
            "status": "PROVEN" if satisfied else "FAILED",
        })

    combined_goal_cf = combine_cf_list(supporting_cfs)
    proven = len(supporting_cfs) > 0 and combined_goal_cf >= 0.45

    return {
        "goal_id": target_goal,
        "goal_label": GOAL_MAP[target_goal],
        "proven": proven,
        "goal_cf": combined_goal_cf,
        "candidate_rules_checked": len(subgoal_evaluations),
        "supporting_rules_count": len(supporting_cfs),
        "trace": subgoal_evaluations,
    }


def generate_fhir_bundle(patient: PatientFacts, fc_result: Dict[str, Any]) -> Dict[str, Any]:
    """Generate an HL7 FHIR R4 / SATUSEHAT-aligned clinical Bundle JSON."""
    return {
        "resourceType": "Bundle",
        "type": "collection",
        "meta": {
            "profile": ["https://fhir.kemkes.go.id/r4/StructureDefinition/CardioGuardCDSS"],
            "system": "CardioGuard-CDSS-v1.0",
        },
        "entry": [
            {
                "resource": {
                    "resourceType": "Patient",
                    "id": patient.patient_id,
                    "name": [{"text": patient.name}],
                    "gender": "male" if normalize_sex(patient.sex) == "M" else "female",
                }
            },
            {
                "resource": {
                    "resourceType": "Observation",
                    "status": "final",
                    "code": {
                        "coding": [
                            {"system": "http://loinc.org", "code": "85354-9", "display": "Blood pressure panel"},
                            {"system": "http://loinc.org", "code": "65853-4", "display": "Framingham 10-year CVD risk"},
                        ]
                    },
                    "component": [
                        {"code": {"text": "Systolic BP"}, "valueQuantity": {"value": patient.sbp, "unit": "mmHg"}},
                        {"code": {"text": "Diastolic BP"}, "valueQuantity": {"value": patient.dbp, "unit": "mmHg"}},
                        {"code": {"text": "Total Cholesterol"}, "valueQuantity": {"value": patient.total_chol, "unit": "mg/dL"}},
                        {"code": {"text": "HDL Cholesterol"}, "valueQuantity": {"value": patient.hdl_chol, "unit": "mg/dL"}},
                        {"code": {"text": "Framingham 10-Yr CVD Risk"}, "valueQuantity": {"value": fc_result["framingham_primary_pct"], "unit": "%"}},
                        {"code": {"text": "CDSS Composite CF"}, "valueQuantity": {"value": fc_result["composite_cvd_cf"], "unit": "CF"}},
                    ],
                }
            },
            {
                "resource": {
                    "resourceType": "RiskAssessment",
                    "status": "final",
                    "prediction": [
                        {
                            "outcome": {"text": "10-Year Cardiovascular Event"},
                            "probabilityDecimal": round(fc_result["framingham_primary_pct"] / 100.0, 4),
                            "qualitativeRisk": {"text": fc_result["overall_risk_tier"]},
                        }
                    ],
                }
            },
            *[
                {
                    "resource": {
                        "resourceType": "Condition",
                        "clinicalStatus": {"coding": [{"code": "provisional"}]},
                        "code": {
                            "coding": [
                                {
                                    "system": "http://hl7.org/fhir/sid/icd-10",
                                    "code": item["code"],
                                    "display": item["description"],
                                }
                            ]
                        },
                    }
                }
                for item in fc_result["icd10_codes"]
            ],
        ],
    }


# ---------------------------------------------------------------------------
# 5. Worked Clinical Case Trace Export
# ---------------------------------------------------------------------------

def build_worked_case() -> PatientFacts:
    """Representative high-risk Indonesian Puskesmas patient (Tn. Budi Santoso, 58M)."""
    return PatientFacts(
        patient_id="PKM-YOG-2026-042",
        name="Tn. Budi Santoso (Worked Case)",
        age=58,
        sex="M",
        sbp=164,
        dbp=98,
        on_bp_meds=True,
        total_chol=262,
        hdl_chol=36,
        bmi=28.4,
        fasting_glucose=134,
        diabetes=True,
        smoker=True,
        chest_pain_type=1,
        exang=True,
        oldpeak=1.8,
        slope=2,
        restecg=2,
        thalach=112,
        ca=1,
        thal=7,
    )


def export_worked_case_trace(output_path: Optional[Path] = None) -> Dict[str, Any]:
    """Run forward & backward chaining on the worked case and export JSON trace."""
    patient = build_worked_case()
    fc = run_forward_chaining(patient)
    bc_all = {
        goal_id: run_backward_chaining(patient, goal_id)
        for goal_id in GOAL_MAP
    }
    fhir_bundle = generate_fhir_bundle(patient, fc)

    payload = {
        "worked_case_id": patient.patient_id,
        "rules_count_in_kb": len(get_clinical_rules()),
        "forward_chaining": fc,
        "backward_chaining_all_goals": bc_all,
        "fhir_r4_bundle": fhir_bundle,
    }
    if output_path is None:
        output_path = Path(__file__).resolve().parent / "results" / "worked_case_trace.json"
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return payload


if __name__ == "__main__":
    trace = export_worked_case_trace()
    fc = trace["forward_chaining"]
    print(f"Rules in KB: {trace['rules_count_in_kb']}")
    print(f"Worked Case: {fc['patient']['name']}")
    print(f"Framingham Lipids 10-Yr Risk: {fc['framingham_lipids']['risk_pct']}% ({fc['framingham_lipids']['tier']})")
    print(f"Framingham BMI 10-Yr Risk: {fc['framingham_bmi']['risk_pct']}% ({fc['framingham_bmi']['tier']})")
    print(f"Fired Rules: {fc['fired_rules_count']} -> {[r['rule_id'] for r in fc['fired_rules']]}")
    print(f"Composite CVD CF: {fc['composite_cvd_cf']} | Overall Tier: {fc['overall_risk_tier']}")
    print(f"ICD-10 Codes: {[c['code'] for c in fc['icd10_codes']]}")

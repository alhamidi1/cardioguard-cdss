"""CardioGuard CDSS Credibility Testing & Visualization Suite.

Strictly implements Dr. Sri Kusumadewi's Lecture 19 & 20 (CDSS Credibility Testing):
- Evaluates the hybrid CDSS (Framingham 2008 + 28 rules + MYCIN CF) on the real
  UCI Heart Disease Cleveland dataset (n=303 total; n=297 complete, n=303 imputed).
- Computes the complete 2x2 Confusion Matrix (A=TP, B=FP, C=FN, D=TN) and every
  lecture metric: TPR, TNR, FNR, FPR, PPV, NPV, FOR, FDR, Prevalence-Adjusted
  PPV/NPV (at 12% and 20% Puskesmas prevalence), Accuracy, Misclassification Rate,
  Youden Index, LR+, LR-, DOR, and full ROC Curve + AUC.
- Evaluates the 5x6 Multiple Diseases KxL Confusion Matrix (including unmodeled
  non-cardiac condition R) on all n=303 UCI Cleveland records.
- Saves verified JSON results and generates 6 crisp 300 DPI clinical diagrams/charts.
"""

from __future__ import annotations

import json
from collections import Counter
from pathlib import Path
from typing import Any, Dict, List, Tuple

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.patches as patches
from matplotlib.patches import FancyBboxPatch
import numpy as np

from cdss_engine import (
    PatientFacts,
    run_forward_chaining,
    compute_framingham_lipids,
    export_worked_case_trace,
)


ROOT_DIR = Path(__file__).resolve().parent
DATA_PATH = ROOT_DIR / "data" / "processed.cleveland.data"
RESULTS_DIR = ROOT_DIR / "results"
FIGURES_DIR = ROOT_DIR / "figures"


# ---------------------------------------------------------------------------
# 1. Dataset Loader (n=297 Complete & n=303 Mode-Imputed)
# ---------------------------------------------------------------------------

def load_uci_cleveland(path: Path = DATA_PATH) -> Dict[str, Any]:
    """Load all 303 UCI Cleveland rows, tracking missing '?' values honestly."""
    raw_rows: List[List[str]] = []
    with path.open("r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                raw_rows.append(line.split(","))

    complete_indices = [i for i, r in enumerate(raw_rows) if "?" not in r]
    missing_indices = [i for i, r in enumerate(raw_rows) if "?" in r]

    # Mode imputation strictly computed from complete records for ca (idx 11) and thal (idx 12)
    ca_mode = float(Counter(raw_rows[i][11] for i in complete_indices).most_common(1)[0][0])
    thal_mode = float(Counter(raw_rows[i][12] for i in complete_indices).most_common(1)[0][0])

    def row_to_record(idx: int, r: List[str], impute: bool) -> Dict[str, Any]:
        ca_val = ca_mode if (r[11] == "?" and impute) else float(r[11])
        thal_val = thal_mode if (r[12] == "?" and impute) else float(r[12])
        patient = PatientFacts(
            patient_id=f"UCI-{idx + 1:03d}",
            name=f"UCI Cleveland Patient #{idx + 1}",
            age=float(r[0]),
            sex="M" if float(r[1]) == 1.0 else "F",
            chest_pain_type=int(float(r[2])),
            sbp=float(r[3]),
            dbp=80.0,
            on_bp_meds=False,
            total_chol=float(r[4]),
            hdl_chol=None,  # Not recorded in UCI Cleveland; engine uses sex baseline
            bmi=25.0,       # Not recorded in UCI Cleveland
            fasting_glucose=130.0 if float(r[5]) == 1.0 else 95.0,
            diabetes=(float(r[5]) == 1.0),
            smoker=False,   # Not recorded in UCI Cleveland
            restecg=int(float(r[6])),
            thalach=float(r[7]),
            exang=(float(r[8]) == 1.0),
            oldpeak=float(r[9]),
            slope=int(float(r[10])),
            ca=int(ca_val),
            thal=int(thal_val),
        )
        num_label = int(r[13])
        return {
            "index": idx,
            "patient": patient,
            "num": num_label,
            "cad_present": 1 if num_label > 0 else 0,
            "had_missing": ("?" in r),
        }

    records_complete = [row_to_record(i, raw_rows[i], impute=False) for i in complete_indices]
    records_all_imputed = [row_to_record(i, raw_rows[i], impute=True) for i in range(len(raw_rows))]

    return {
        "total_rows": len(raw_rows),
        "complete_rows": len(records_complete),
        "missing_rows": len(missing_indices),
        "missing_row_indices": missing_indices,
        "imputation_modes": {"ca_mode": int(ca_mode), "thal_mode": int(thal_mode)},
        "records_complete": records_complete,
        "records_all_imputed": records_all_imputed,
    }


# ---------------------------------------------------------------------------
# 2. Exact Lecture 19 & 20 Credibility Formulas
# ---------------------------------------------------------------------------

def compute_2x2_metrics(
    y_true: List[int],
    scores: List[float],
    threshold: float,
    adjusted_prevalences: Tuple[float, ...] = (0.12, 0.20),
) -> Dict[str, Any]:
    """Compute every Lecture 19 & 20 2x2 credibility metric at a given cutoff."""
    a = b = c = d = 0
    for yt, sc in zip(y_true, scores):
        pred = 1 if sc >= threshold else 0
        if pred == 1 and yt == 1:
            a += 1  # TP
        elif pred == 1 and yt == 0:
            b += 1  # FP
        elif pred == 0 and yt == 1:
            c += 1  # FN
        else:
            d += 1  # TN

    n = a + b + c + d
    tpr = a / (a + c) if (a + c) > 0 else 0.0
    tnr = d / (b + d) if (b + d) > 0 else 0.0
    fnr = c / (a + c) if (a + c) > 0 else 0.0
    fpr = b / (b + d) if (b + d) > 0 else 0.0
    ppv = a / (a + b) if (a + b) > 0 else 0.0
    npv = d / (c + d) if (c + d) > 0 else 0.0
    fdr = b / (a + b) if (a + b) > 0 else 0.0
    for_val = c / (c + d) if (c + d) > 0 else 0.0

    prevalence = (a + c) / n if n > 0 else 0.0
    accuracy = (a + d) / n if n > 0 else 0.0
    misclassification = (b + c) / n if n > 0 else 0.0
    youden = tpr + tnr - 1.0

    lr_pos = (tpr / fpr) if fpr > 0 else None
    lr_neg = (fnr / tnr) if tnr > 0 else None
    dor = (lr_pos / lr_neg) if (lr_pos is not None and lr_neg is not None and lr_neg > 0) else None

    adj_bayes = {}
    for p in adjusted_prevalences:
        denom_ppv = tpr * p + fpr * (1.0 - p)
        denom_npv = fnr * p + tnr * (1.0 - p)
        adj_ppv = (tpr * p / denom_ppv) if denom_ppv > 0 else 0.0
        adj_npv = (tnr * (1.0 - p) / denom_npv) if denom_npv > 0 else 0.0
        adj_bayes[f"prevalence_{int(round(p * 100))}pct"] = {
            "prevalence": p,
            "adjusted_ppv": round(adj_ppv, 6),
            "adjusted_npv": round(adj_npv, 6),
        }

    return {
        "threshold": round(float(threshold), 4),
        "N": n,
        "matrix": {"A_TP": a, "B_FP": b, "C_FN": c, "D_TN": d},
        "sensitivity_tpr": round(tpr, 6),
        "specificity_tnr": round(tnr, 6),
        "miss_rate_fnr": round(fnr, 6),
        "fall_out_fpr": round(fpr, 6),
        "precision_ppv": round(ppv, 6),
        "npv": round(npv, 6),
        "fdr": round(fdr, 6),
        "false_omission_rate_for": round(for_val, 6),
        "prevalence": round(prevalence, 6),
        "accuracy": round(accuracy, 6),
        "misclassification_rate": round(misclassification, 6),
        "youden_index": round(youden, 6),
        "lr_plus": round(lr_pos, 6) if lr_pos is not None else None,
        "lr_minus": round(lr_neg, 6) if lr_neg is not None else None,
        "dor": round(dor, 6) if dor is not None else None,
        "prevalence_adjusted": adj_bayes,
    }


def compute_roc_curve_data(y_true: List[int], scores: List[float]) -> Dict[str, Any]:
    """Compute ROC curve points across all unique score cutoffs and trapezoidal AUC."""
    unique_thresholds = sorted(set(scores), reverse=True)
    thresholds = [1.01] + unique_thresholds + [0.0]

    points = []
    best_youden = -2.0
    best_threshold = 0.5
    for th in thresholds:
        m = compute_2x2_metrics(y_true, scores, th)
        fpr = m["fall_out_fpr"]
        tpr = m["sensitivity_tpr"]
        youden = m["youden_index"]
        points.append({
            "threshold": round(float(th), 4),
            "fpr": round(fpr, 6),
            "tpr": round(tpr, 6),
            "specificity": round(m["specificity_tnr"], 6),
            "youden": round(youden, 6),
        })
        if 0.0 < th <= 1.0 and youden > best_youden:
            best_youden = youden
            best_threshold = th

    # Sort by FPR ascending (then TPR ascending) for trapezoidal AUC
    sorted_pts = sorted(points, key=lambda p: (p["fpr"], p["tpr"]))
    auc = 0.0
    for i in range(1, len(sorted_pts)):
        dx = sorted_pts[i]["fpr"] - sorted_pts[i - 1]["fpr"]
        avg_y = 0.5 * (sorted_pts[i]["tpr"] + sorted_pts[i - 1]["tpr"])
        auc += dx * avg_y

    return {
        "auc": round(auc, 6),
        "optimal_youden_threshold": round(float(best_threshold), 4),
        "optimal_youden_index": round(float(best_youden), 6),
        "points": sorted_pts,
    }


# ---------------------------------------------------------------------------
# 3. Multiple Diseases K x L Confusion Matrix (5 CDSS Classes x 6 Actual)
# ---------------------------------------------------------------------------

KL_CDSS_CLASSES = [
    "Normal / Low Risk",
    "Hypertension (I10)",
    "Dyslipidemia (E78.5)",
    "Metabolic Risk (E11.9)",
    "High-Risk CAD (I25.9)",
]

KL_ACTUAL_CONDITIONS = [
    "Normal",
    "Hypertension",
    "Dyslipidemia",
    "Metabolic/T2DM",
    "CAD/CVD",
    "Non-Cardiac Mimic (R)",
]


def classify_actual_condition(rec: Dict[str, Any]) -> str:
    """Deterministic clinical condition stratification for UCI Cleveland (L=6)."""
    p: PatientFacts = rec["patient"]
    if rec["num"] >= 1:
        return "CAD/CVD"
    if p.sbp >= 140.0:
        return "Hypertension"
    if (p.total_chol or 0.0) >= 240.0:
        return "Dyslipidemia"
    if p.diabetes:
        return "Metabolic/T2DM"
    if p.chest_pain_type == 3:
        # Non-anginal chest pain with negative angiogram & normotensive/normolipidemic
        return "Non-Cardiac Mimic (R)"
    return "Normal"


def classify_cdss_diagnosis(fc_res: Dict[str, Any], youden_cutoff: float) -> str:
    """Map forward-chaining CDSS output to one of K=5 primary diagnostic classes."""
    fired_ids = {r["rule_id"] for r in fc_res["fired_rules"]}
    cf = fc_res["composite_cvd_cf"]
    if cf >= youden_cutoff or ("R26" in fired_ids and cf >= 0.65):
        return "High-Risk CAD (I25.9)"
    if any(r in fired_ids for r in ("R01", "R02", "R03", "R05")):
        return "Hypertension (I10)"
    if any(r in fired_ids for r in ("R06", "R07")):
        return "Dyslipidemia (E78.5)"
    if any(r in fired_ids for r in ("R10", "R11", "R13")):
        return "Metabolic Risk (E11.9)"
    return "Normal / Low Risk"


def compute_kl_matrix(records: List[Dict[str, Any]], fc_results: List[Dict[str, Any]], cutoff: float) -> Dict[str, Any]:
    """Compute the 5x6 KxL confusion matrix (Lecture 19&20 Slides 25-28)."""
    matrix = [[0 for _ in KL_ACTUAL_CONDITIONS] for _ in KL_CDSS_CLASSES]
    for rec, fc in zip(records, fc_results):
        actual = classify_actual_condition(rec)
        pred = classify_cdss_diagnosis(fc, cutoff)
        row_i = KL_CDSS_CLASSES.index(pred)
        col_j = KL_ACTUAL_CONDITIONS.index(actual)
        matrix[row_i][col_j] += 1

    total_n = sum(sum(r) for r in matrix)
    diag_correct = sum(matrix[i][i] for i in range(len(KL_CDSS_CLASSES)))
    modeled_n = total_n - sum(matrix[r][5] for r in range(len(KL_CDSS_CLASSES)))

    col_totals = [sum(matrix[r][c] for r in range(len(KL_CDSS_CLASSES))) for c in range(len(KL_ACTUAL_CONDITIONS))]
    row_totals = [sum(matrix[r]) for r in range(len(KL_CDSS_CLASSES))]

    per_class_recall = {
        KL_ACTUAL_CONDITIONS[c]: round(matrix[c][c] / col_totals[c], 4) if col_totals[c] > 0 else 0.0
        for c in range(len(KL_CDSS_CLASSES))
    }

    return {
        "rows_cdss_diagnoses": KL_CDSS_CLASSES,
        "cols_actual_conditions": KL_ACTUAL_CONDITIONS,
        "matrix_counts": matrix,
        "row_totals": row_totals,
        "col_totals": col_totals,
        "total_n": total_n,
        "modeled_5_class_n": modeled_n,
        "unmodeled_R_n": col_totals[5],
        "correct_diagonal": diag_correct,
        "accuracy_modeled_5_classes": round(diag_correct / modeled_n, 6) if modeled_n > 0 else 0.0,
        "accuracy_all_6_conditions": round(diag_correct / total_n, 6) if total_n > 0 else 0.0,
        "per_class_recall": per_class_recall,
    }


# ---------------------------------------------------------------------------
# 4. Crisp 300 DPI Diagrams & Analytical Charts (6 Figures)
# ---------------------------------------------------------------------------

PALETTE = {
    "navy": "#0F2942",
    "teal": "#0D9488",
    "teal_light": "#CCFBF1",
    "blue": "#2563EB",
    "blue_light": "#DBEAFE",
    "amber": "#D97706",
    "amber_light": "#FEF3C7",
    "red": "#DC2626",
    "red_light": "#FEE2E2",
    "slate": "#475569",
    "bg": "#F8FAFC",
    "border": "#CBD5E1",
}


def _draw_box(ax, x, y, w, h, title, subtitle="", fc="#FFFFFF", ec="#0F2942", title_color="#0F2942", lw=1.6):
    box = FancyBboxPatch(
        (x, y), w, h,
        boxstyle="round,pad=0.015,rounding_size=0.02",
        facecolor=fc, edgecolor=ec, linewidth=lw,
    )
    ax.add_patch(box)
    if subtitle:
        ax.text(x + w / 2, y + h * 0.64, title, ha="center", va="center", fontsize=10, fontweight="bold", color=title_color)
        ax.text(x + w / 2, y + h * 0.30, subtitle, ha="center", va="center", fontsize=8, color="#334155")
    else:
        ax.text(x + w / 2, y + h / 2, title, ha="center", va="center", fontsize=10, fontweight="bold", color=title_color)


def _draw_arrow(ax, x1, y1, x2, y2, color="#0F2942", label=""):
    ax.annotate(
        "", xy=(x2, y2), xytext=(x1, y1),
        arrowprops=dict(arrowstyle="-|>,head_width=0.35,head_length=0.55", color=color, lw=1.6),
    )
    if label:
        mx, my = (x1 + x2) / 2, (y1 + y2) / 2
        ax.text(mx, my + 0.02, label, ha="center", va="bottom", fontsize=7.5, fontweight="bold", color=color,
                bbox=dict(boxstyle="round,pad=0.15", facecolor="white", edgecolor="none", alpha=0.85))


def generate_system_workflow_diagram(out_path: Path) -> None:
    fig, ax = plt.subplots(figsize=(13, 6.2), dpi=300)
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")
    fig.patch.set_facecolor("white")

    ax.text(0.5, 0.94, "CardioGuard CDSS — End-to-End Puskesmas Primary-Care Clinical Workflow",
            ha="center", va="center", fontsize=14, fontweight="bold", color=PALETTE["navy"])
    ax.text(0.5, 0.89, "Aligned with Kemenkes Posbindu PTM, PERKI Guidelines, BPJS FKRTL Referral & SATUSEHAT FHIR R4",
            ha="center", va="center", fontsize=9.5, color=PALETTE["slate"])

    # Row 1: Primary intake flow
    _draw_box(ax, 0.03, 0.56, 0.16, 0.20, "1. Patient Triage\n& Registration", "NIK / BPJS ID\nVitals & History", fc=PALETTE["blue_light"], ec=PALETTE["blue"])
    _draw_box(ax, 0.23, 0.56, 0.17, 0.20, "2. Vitals & Lab\nIntake", "BP, BMI, Lipids,\nFBG, Smoking, ECG", fc=PALETTE["teal_light"], ec=PALETTE["teal"])
    _draw_box(ax, 0.44, 0.56, 0.18, 0.20, "3. Hybrid CDSS\nInference", "Framingham 2008 +\n28 Rules + MYCIN CF", fc="#EEF2FF", ec="#4338CA")
    _draw_box(ax, 0.66, 0.56, 0.15, 0.20, "4. Risk Tier &\nExplanation", "Forward & Backward\nChaining Trace", fc=PALETTE["amber_light"], ec=PALETTE["amber"])
    _draw_box(ax, 0.85, 0.56, 0.12, 0.20, "5. Clinician\nDecision", "Verify ICD-10 &\nPERKI Plan", fc="#F1F5F9", ec=PALETTE["navy"])

    _draw_arrow(ax, 0.19, 0.66, 0.23, 0.66)
    _draw_arrow(ax, 0.40, 0.66, 0.44, 0.66)
    _draw_arrow(ax, 0.62, 0.66, 0.66, 0.66)
    _draw_arrow(ax, 0.81, 0.66, 0.85, 0.66)

    # Row 2: Three branching clinical pathways
    _draw_box(ax, 0.10, 0.14, 0.23, 0.22, "Low Risk (<10%, CF <0.38)", "ICD-10: Z00.0\nLifestyle + Annual Posbindu Screening", fc="#ECFDF5", ec="#059669", title_color="#065F46")
    _draw_box(ax, 0.39, 0.14, 0.23, 0.22, "Moderate Risk (10–20%)", "ICD-10: I10 / E78.5 / E11.9\nProlanis Statin / Antihypertensive", fc=PALETTE["amber_light"], ec=PALETTE["amber"], title_color="#92400E")
    _draw_box(ax, 0.68, 0.14, 0.27, 0.22, "High / Urgent Referral (>=20%)", "ICD-10: I25.9 / I20.9 / I16.9\nUrgent SpJP Cardiology FKRTL + FHIR", fc=PALETTE["red_light"], ec=PALETTE["red"], title_color="#991B1B")

    _draw_arrow(ax, 0.91, 0.56, 0.215, 0.36, color="#059669", label="Low Risk")
    _draw_arrow(ax, 0.91, 0.56, 0.505, 0.36, color=PALETTE["amber"], label="")
    ax.text(0.58, 0.44, "Moderate", ha="center", va="center", fontsize=7.8, fontweight="bold", color=PALETTE["amber"],
            bbox=dict(boxstyle="round,pad=0.18", facecolor="white", edgecolor=PALETTE["amber"], lw=0.8))
    _draw_arrow(ax, 0.91, 0.56, 0.815, 0.36, color=PALETTE["red"], label="High / Crisis")

    ax.text(0.5, 0.04, "SATUSEHAT HL7 FHIR R4 Bundle Sync (Patient, Observation, RiskAssessment, Condition)  •  Audit Trail Logged",
            ha="center", va="center", fontsize=9, style="italic", color=PALETTE["slate"])

    plt.tight_layout()
    fig.savefig(out_path, dpi=300, bbox_inches="tight")
    plt.close(fig)


def generate_cdss_architecture_diagram(out_path: Path) -> None:
    fig, ax = plt.subplots(figsize=(13, 7.0), dpi=300)
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")
    fig.patch.set_facecolor("white")

    ax.text(0.5, 0.95, "CardioGuard CDSS — Hybrid Knowledge-Based & Quantitative Architecture",
            ha="center", va="center", fontsize=14, fontweight="bold", color=PALETTE["navy"])
    ax.text(0.5, 0.905, "Classic Expert System Architecture Extended with Framingham 2008 Cox Engine & HL7 FHIR Interoperability",
            ha="center", va="center", fontsize=9.5, color=PALETTE["slate"])

    # Outer container for CDSS Core
    core_rect = FancyBboxPatch((0.23, 0.24), 0.54, 0.60, boxstyle="round,pad=0.015,rounding_size=0.02",
                               facecolor="#F8FAFC", edgecolor=PALETTE["navy"], linewidth=1.8, linestyle="--")
    ax.add_patch(core_rect)
    ax.text(0.50, 0.815, "CardioGuard Hybrid CDSS Core", ha="center", va="center", fontsize=11, fontweight="bold", color=PALETTE["navy"])

    # Left: User & Clinical Interface
    _draw_box(ax, 0.02, 0.55, 0.17, 0.22, "Puskesmas Clinician\n& Nurse UI", "React + Vite + TS\nTriage & Intake Form", fc=PALETTE["blue_light"], ec=PALETTE["blue"])
    _draw_box(ax, 0.02, 0.26, 0.17, 0.20, "External Testing\n& Validation", "UCI Cleveland (n=303)\nSUS Usability Scale", fc="#F1F5F9", ec=PALETTE["slate"])

    # Inside Core
    _draw_box(ax, 0.26, 0.58, 0.22, 0.18, "Working Memory", "PatientFacts + Derived\nFramingham & MetS Flags", fc="#FFFFFF", ec=PALETTE["teal"])
    _draw_box(ax, 0.52, 0.58, 0.22, 0.18, "Knowledge Base", "28 Explicit IF-THEN Rules\n+ PERKI / WHO Thresholds", fc=PALETTE["teal_light"], ec=PALETTE["teal"])
    _draw_box(ax, 0.26, 0.30, 0.22, 0.20, "Framingham 2008\nRisk Engine", "Sex-Specific Cox Models:\nLipids + BMI Office", fc="#EEF2FF", ec="#4338CA")
    _draw_box(ax, 0.52, 0.30, 0.22, 0.20, "Inference & CF\nEngine", "Forward & Backward Chaining\nMYCIN CF_combine", fc=PALETTE["amber_light"], ec=PALETTE["amber"])

    # Right: Explanation & Interoperability
    _draw_box(ax, 0.81, 0.56, 0.17, 0.22, "Explanation\nFacility", "Fired Rules Trace\nGoal Proof Tree", fc="#ECFDF5", ec="#059669")
    _draw_box(ax, 0.81, 0.26, 0.17, 0.22, "SATUSEHAT /\nHL7 FHIR R4", "ICD-10 Auto-Coder\nFHIR Bundle Export", fc=PALETTE["red_light"], ec=PALETTE["red"])

    # Bottom: Relational DB
    _draw_box(ax, 0.23, 0.04, 0.54, 0.13, "Puskesmas Clinical PostgreSQL / Relational Data Store",
              "patients  •  encounters  •  vital_labs  •  cdss_assessments  •  rule_audit_logs  •  referrals",
              fc="#E2E8F0", ec=PALETTE["navy"])

    _draw_arrow(ax, 0.19, 0.66, 0.26, 0.66, label="Intake")
    _draw_arrow(ax, 0.19, 0.36, 0.26, 0.40)
    _draw_arrow(ax, 0.48, 0.67, 0.52, 0.67)
    _draw_arrow(ax, 0.37, 0.58, 0.37, 0.50)
    _draw_arrow(ax, 0.48, 0.40, 0.52, 0.40)
    _draw_arrow(ax, 0.63, 0.58, 0.63, 0.50)
    _draw_arrow(ax, 0.74, 0.67, 0.81, 0.67, label="Trace")
    _draw_arrow(ax, 0.74, 0.38, 0.81, 0.38, label="FHIR")
    _draw_arrow(ax, 0.50, 0.24, 0.50, 0.17, label="Persist")

    plt.tight_layout()
    fig.savefig(out_path, dpi=300, bbox_inches="tight")
    plt.close(fig)


def generate_database_erd(out_path: Path) -> None:
    fig, ax = plt.subplots(figsize=(13.5, 7.6), dpi=300)
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")
    fig.patch.set_facecolor("white")

    ax.text(0.5, 0.96, "CardioGuard CDSS — Relational Entity-Relationship Diagram (ERD)",
            ha="center", va="center", fontsize=14, fontweight="bold", color=PALETTE["navy"])
    ax.text(0.5, 0.92, "Normalized 3NF Clinical Schema Aligned with SATUSEHAT Patient, Observation, RiskAssessment & Condition Resources",
            ha="center", va="center", fontsize=9, color=PALETTE["slate"])

    def draw_entity(x, y, w, h, name, fields, header_color="#0F2942"):
        body = patches.Rectangle((x, y), w, h, facecolor="white", edgecolor=header_color, linewidth=1.6)
        ax.add_patch(body)
        hdr_h = 0.045
        hdr = patches.Rectangle((x, y + h - hdr_h), w, hdr_h, facecolor=header_color, edgecolor=header_color)
        ax.add_patch(hdr)
        ax.text(x + w / 2, y + h - hdr_h / 2, name, ha="center", va="center", fontsize=9.5, fontweight="bold", color="white")
        line_y = y + h - hdr_h - 0.025
        step = (h - hdr_h - 0.02) / max(1, len(fields))
        for fld in fields:
            ax.text(x + 0.012, line_y, fld, ha="left", va="center", fontsize=7.6, family="monospace", color="#1E293B")
            line_y -= step

    draw_entity(0.03, 0.56, 0.26, 0.29, "PATIENT", [
        "PK patient_id      VARCHAR(24)",
        "   nik_hash        CHAR(64) UNIQUE",
        "   bpjs_no         VARCHAR(20)",
        "   full_name       VARCHAR(120)",
        "   sex             CHAR(1)",
        "   birth_date      DATE",
        "   puskesmas_code  VARCHAR(16)",
    ], "#0F2942")

    draw_entity(0.37, 0.56, 0.27, 0.29, "CLINICAL_ENCOUNTER", [
        "PK encounter_id    VARCHAR(28)",
        "FK patient_id      VARCHAR(24)",
        "   visit_timestamp TIMESTAMP",
        "   clinician_id    VARCHAR(24)",
        "   triage_priority VARCHAR(16)",
        "   chief_complaint TEXT",
        "   fhir_sync_stat  VARCHAR(16)",
    ], "#0D9488")

    draw_entity(0.71, 0.56, 0.26, 0.29, "VITALS_AND_LABS", [
        "PK obs_id       VARCHAR(28)",
        "FK encounter_id VARCHAR(28)",
        "   sbp / dbp    SMALLINT",
        "   tc / hdl     DECIMAL(5,1)",
        "   fast_glucose DECIMAL(5,1)",
        "   bmi          DECIMAL(4,1)",
        "   smoke / dm   BOOLEAN",
    ], "#2563EB")

    draw_entity(0.03, 0.12, 0.27, 0.30, "CDSS_ASSESSMENT", [
        "PK assessment_id   VARCHAR(28)",
        "FK encounter_id    VARCHAR(28)",
        "   fram_lipids_pct DECIMAL(5,2)",
        "   fram_bmi_pct    DECIMAL(5,2)",
        "   composite_cf    DECIMAL(5,4)",
        "   risk_tier       VARCHAR(12)",
        "   icd10_codes     JSONB",
    ], "#4338CA")

    draw_entity(0.37, 0.12, 0.27, 0.30, "RULE_FIRE_AUDIT", [
        "PK audit_id        SERIAL",
        "FK assessment_id   VARCHAR(28)",
        "FK rule_id         VARCHAR(8)",
        "   inference_mode  VARCHAR(12)",
        "   cycle_num       SMALLINT",
        "   rule_cf         DECIMAL(4,3)",
        "   running_cf      DECIMAL(5,4)",
    ], "#D97706")

    draw_entity(0.71, 0.12, 0.26, 0.30, "KNOWLEDGE_RULE", [
        "PK rule_id         VARCHAR(8)",
        "   category        VARCHAR(48)",
        "   if_condition    TEXT",
        "   then_action     TEXT",
        "   target_hyp      VARCHAR(24)",
        "   expert_cf       DECIMAL(4,3)",
        "   icd10_mapping   VARCHAR(32)",
    ], "#DC2626")

    # Relationship lines with cardinalities
    def rel(x1, y1, x2, y2, c1, c2):
        ax.plot([x1, x2], [y1, y2], color="#334155", lw=1.6)
        ax.text(x1 + (x2 - x1) * 0.14, y1 + (y2 - y1) * 0.14 + 0.015, c1, fontsize=8.5, fontweight="bold", color="#0F2942", ha="center")
        ax.text(x1 + (x2 - x1) * 0.86, y1 + (y2 - y1) * 0.86 + 0.015, c2, fontsize=8.5, fontweight="bold", color="#0F2942", ha="center")

    rel(0.29, 0.70, 0.37, 0.70, "1", "0..N")
    rel(0.64, 0.70, 0.71, 0.70, "1", "1..N")
    # Clean orthogonal elbow connector from CLINICAL_ENCOUNTER bottom to CDSS_ASSESSMENT top
    ax.plot([0.505, 0.505, 0.165, 0.165], [0.56, 0.49, 0.49, 0.42], color="#334155", lw=1.6)
    ax.text(0.518, 0.53, "1", fontsize=8.5, fontweight="bold", color="#0F2942")
    ax.text(0.178, 0.445, "1", fontsize=8.5, fontweight="bold", color="#0F2942")
    rel(0.30, 0.27, 0.37, 0.27, "1", "1..N")
    rel(0.71, 0.27, 0.64, 0.27, "1", "0..N")

    ax.text(0.5, 0.04, "Cardinalities: PATIENT (1) -> (0..N) CLINICAL_ENCOUNTER -> (1..N) VITALS_AND_LABS & (1) CDSS_ASSESSMENT -> (1..N) RULE_FIRE_AUDIT <- (1) KNOWLEDGE_RULE",
            ha="center", va="center", fontsize=8.5, color=PALETTE["slate"])

    plt.tight_layout()
    fig.savefig(out_path, dpi=300, bbox_inches="tight")
    plt.close(fig)


def generate_roc_curve_chart(roc_297: Dict[str, Any], roc_303: Dict[str, Any], opt_metrics_297: Dict[str, Any], out_path: Path) -> None:
    fig, ax = plt.subplots(figsize=(7.6, 6.2), dpi=300)
    fig.patch.set_facecolor("white")

    fprs_297 = [p["fpr"] for p in roc_297["points"]]
    tprs_297 = [p["tpr"] for p in roc_297["points"]]
    fprs_303 = [p["fpr"] for p in roc_303["points"]]
    tprs_303 = [p["tpr"] for p in roc_303["points"]]

    ax.plot(fprs_297, tprs_297, color=PALETTE["teal"], lw=2.6,
            label=f"Complete UCI Cohort (n=297) — AUC = {roc_297['auc']:.4f}")
    ax.plot(fprs_303, tprs_303, color=PALETTE["blue"], lw=1.8, linestyle="--",
            label=f"Full Imputed UCI Cohort (n=303) — AUC = {roc_303['auc']:.4f}")
    ax.plot([0, 1], [0, 1], color="#94A3B8", lw=1.3, linestyle=":", label="Random Classifier (AUC = 0.5000)")

    opt_fpr = opt_metrics_297["fall_out_fpr"]
    opt_tpr = opt_metrics_297["sensitivity_tpr"]
    ax.scatter([opt_fpr], [opt_tpr], color=PALETTE["red"], s=90, zorder=5,
               label=f"Optimal Youden Cutoff (CF >= {opt_metrics_297['threshold']:.4f})")
    ax.annotate(
        f"Optimal Youden J = {opt_metrics_297['youden_index']:.4f}\n"
        f"Sens = {opt_tpr*100:.1f}%, Spec = {opt_metrics_297['specificity_tnr']*100:.1f}%\n"
        f"LR+ = {opt_metrics_297['lr_plus']:.2f}, DOR = {opt_metrics_297['dor']:.2f}",
        xy=(opt_fpr, opt_tpr),
        xytext=(min(0.55, opt_fpr + 0.14), max(0.35, opt_tpr - 0.18)),
        fontsize=8.5,
        bbox=dict(boxstyle="round,pad=0.35", facecolor="#FFFBEB", edgecolor=PALETTE["amber"]),
        arrowprops=dict(arrowstyle="->", color=PALETTE["red"], lw=1.3),
    )

    ax.set_title("CardioGuard CDSS ROC Curve on Real UCI Heart Disease (Cleveland)", fontsize=12.5, fontweight="bold", color=PALETTE["navy"], pad=12)
    ax.set_xlabel("False Positive Rate (1 − Specificity / Fall-out)", fontsize=10.5, fontweight="bold", color=PALETTE["navy"])
    ax.set_ylabel("True Positive Rate (Sensitivity)", fontsize=10.5, fontweight="bold", color=PALETTE["navy"])
    ax.set_xlim(-0.02, 1.02)
    ax.set_ylim(-0.02, 1.02)
    ax.grid(True, linestyle="--", alpha=0.35)
    ax.legend(loc="lower right", fontsize=8.8, frameon=True, facecolor="white")

    plt.tight_layout()
    fig.savefig(out_path, dpi=300, bbox_inches="tight")
    plt.close(fig)


def generate_confusion_2x2_and_kl_chart(opt_297: Dict[str, Any], kl_303: Dict[str, Any], out_path: Path) -> None:
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(14.5, 6.0), dpi=300, gridspec_kw={"width_ratios": [1.0, 1.55]})
    fig.patch.set_facecolor("white")

    # Left: 2x2 Matrix (Lecture 19&20 A, B, C, D)
    m = opt_297["matrix"]
    mat_2x2 = np.array([[m["A_TP"], m["B_FP"]], [m["C_FN"], m["D_TN"]]])
    total = opt_297["N"]
    im1 = ax1.imshow(mat_2x2, cmap="Blues", aspect="auto")

    labels_2x2 = [
        [f"A (TP)\n{m['A_TP']}\n({m['A_TP']/total*100:.1f}%)", f"B (FP)\n{m['B_FP']}\n({m['B_FP']/total*100:.1f}%)"],
        [f"C (FN)\n{m['C_FN']}\n({m['C_FN']/total*100:.1f}%)", f"D (TN)\n{m['D_TN']}\n({m['D_TN']/total*100:.1f}%)"],
    ]
    for i in range(2):
        for j in range(2):
            val = mat_2x2[i, j]
            color = "white" if val > mat_2x2.max() * 0.55 else PALETTE["navy"]
            ax1.text(j, i, labels_2x2[i][j], ha="center", va="center", fontsize=11, fontweight="bold", color=color)

    ax1.set_xticks([0, 1])
    ax1.set_xticklabels(["Actual: CAD (+)", "Actual: No CAD (−)"], fontsize=9.5, fontweight="bold")
    ax1.set_yticks([0, 1])
    ax1.set_yticklabels(["CDSS: High Risk (+)", "CDSS: Low/Mod (−)"], fontsize=9.5, fontweight="bold")
    ax1.set_title(
        f"2×2 Matrix (UCI Complete n={total}, Cutoff >= {opt_297['threshold']:.4f})\n"
        f"Acc={opt_297['accuracy']*100:.1f}% | Sens={opt_297['sensitivity_tpr']*100:.1f}% | Spec={opt_297['specificity_tnr']*100:.1f}% | J={opt_297['youden_index']:.3f}",
        fontsize=10.5, fontweight="bold", color=PALETTE["navy"], pad=10,
    )

    # Right: 5x6 KxL Matrix (Lecture 19&20 Slides 25-28)
    mat_kl = np.array(kl_303["matrix_counts"])
    col_sums = mat_kl.sum(axis=0, keepdims=True)
    pct_kl = np.where(col_sums > 0, (mat_kl / col_sums) * 100.0, 0.0)
    ax2.imshow(pct_kl, cmap="YlGnBu", aspect="auto", vmin=0, vmax=100)

    for i in range(mat_kl.shape[0]):
        for j in range(mat_kl.shape[1]):
            cnt = mat_kl[i, j]
            pct = pct_kl[i, j]
            color = "white" if pct > 52 else PALETTE["navy"]
            ax2.text(j, i, f"{cnt}\n({pct:.0f}%)", ha="center", va="center", fontsize=8.5, fontweight="bold", color=color)

    short_cols = ["Normal", "HTN", "Dyslip", "Metab", "CAD", "Unmodeled\nMimic (R)"]
    short_rows = ["Normal", "HTN (I10)", "Dyslip (E78.5)", "Metab (E11.9)", "CAD (I25.9)"]
    ax2.set_xticks(range(6))
    ax2.set_xticklabels(short_cols, fontsize=8.8, fontweight="bold")
    ax2.set_yticks(range(5))
    ax2.set_yticklabels(short_rows, fontsize=8.8, fontweight="bold")
    ax2.set_xlabel("Actual Clinical Condition (L = 6, including Non-Cardiac R)", fontsize=9.5, fontweight="bold", color=PALETTE["navy"])
    ax2.set_ylabel("CDSS Predicted Class (K = 5)", fontsize=9.5, fontweight="bold", color=PALETTE["navy"])
    ax2.set_title(
        f"5×6 Multi-Disease K×L Matrix (UCI n={kl_303['total_n']})\n"
        f"5-Class Modeled Acc={kl_303['accuracy_modeled_5_classes']*100:.1f}% | All-6 Open-World Acc={kl_303['accuracy_all_6_conditions']*100:.1f}%",
        fontsize=10.5, fontweight="bold", color=PALETTE["navy"], pad=10,
    )

    plt.tight_layout()
    fig.savefig(out_path, dpi=300, bbox_inches="tight")
    plt.close(fig)


def generate_framingham_sensitivity_chart(out_path: Path) -> None:
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(13.2, 5.4), dpi=300)
    fig.patch.set_facecolor("white")

    # Panel A: Age x Risk Factor trajectories (Male, TC=220, HDL=42)
    ages = np.arange(35, 76, 2)
    profiles = [
        ("Optimal (SBP 115, Non-Smoker, No DM)", 115, False, False, "#059669"),
        ("Stage 1 HTN (SBP 145, Non-Smoker, No DM)", 145, False, False, "#2563EB"),
        ("HTN + Smoker (SBP 145, Smoker)", 145, True, False, "#D97706"),
        ("HTN + Smoker + Diabetes (SBP 160)", 160, True, True, "#DC2626"),
    ]
    for label, sbp, smk, dm, col in profiles:
        risks = [
            compute_framingham_lipids(a, "M", sbp, False, 220, 42, smk, dm)["risk_pct"]
            for a in ages
        ]
        ax1.plot(ages, risks, lw=2.3, color=col, label=label)

    ax1.axhline(10.0, color="#D97706", linestyle="--", lw=1.1, alpha=0.8)
    ax1.axhline(20.0, color="#DC2626", linestyle="--", lw=1.1, alpha=0.8)
    ax1.text(63, 11.2, "Moderate (10%)", fontsize=8, color="#B45309", fontweight="bold",
             bbox=dict(boxstyle="round,pad=0.15", facecolor="white", edgecolor="none", alpha=0.85))
    ax1.text(63, 21.4, "High Risk (20%)", fontsize=8, color="#B91C1C", fontweight="bold",
             bbox=dict(boxstyle="round,pad=0.15", facecolor="white", edgecolor="none", alpha=0.85))
    ax1.set_title("Framingham 2008 10-Yr CVD Risk vs. Age (Male, TC=220, HDL=42)", fontsize=10.5, fontweight="bold", color=PALETTE["navy"])
    ax1.set_xlabel("Patient Age (Years)", fontsize=9.5, fontweight="bold")
    ax1.set_ylabel("10-Year CVD Risk (%)", fontsize=9.5, fontweight="bold")
    ax1.set_ylim(0, 75)
    ax1.grid(True, linestyle="--", alpha=0.3)
    ax1.legend(loc="upper left", fontsize=8, frameon=True)

    # Panel B: Worked Case (Tn. Budi, 58M) Sensitivity Tornado / Risk Factor Attribution
    base = compute_framingham_lipids(58, "M", 164, True, 262, 36, True, True)["risk_pct"]
    scenarios = [
        ("Normalize BP (164 -> 120 mmHg)", compute_framingham_lipids(58, "M", 120, True, 262, 36, True, True)["risk_pct"]),
        ("Smoking Cessation (Yes -> No)", compute_framingham_lipids(58, "M", 164, True, 262, 36, False, True)["risk_pct"]),
        ("Glycemic Control / No DM", compute_framingham_lipids(58, "M", 164, True, 262, 36, True, False)["risk_pct"]),
        ("Statin Lipid Control (TC 262 -> 170)", compute_framingham_lipids(58, "M", 164, True, 170, 36, True, True)["risk_pct"]),
        ("Raise HDL (36 -> 55 mg/dL)", compute_framingham_lipids(58, "M", 164, True, 262, 55, True, True)["risk_pct"]),
        ("Combined Intensive Intervention", compute_framingham_lipids(58, "M", 120, True, 170, 55, False, False)["risk_pct"]),
    ]
    names = [s[0] for s in scenarios]
    deltas = [round(base - s[1], 2) for s in scenarios]
    colors = [PALETTE["teal"] if i < 5 else PALETTE["navy"] for i in range(len(scenarios))]

    y_pos = np.arange(len(names))
    bars = ax2.barh(y_pos, deltas, color=colors, height=0.58)
    ax2.set_yticks(y_pos)
    ax2.set_yticklabels(names, fontsize=8.8, fontweight="bold")
    ax2.invert_yaxis()
    ax2.set_xlabel("Absolute 10-Yr CVD Risk Reduction (Percentage Points)", fontsize=9.5, fontweight="bold")
    ax2.set_title(f"Worked Case (Tn. Budi, Baseline {base:.1f}%) — Modifiable Risk Sensitivity", fontsize=10.5, fontweight="bold", color=PALETTE["navy"])
    ax2.set_xlim(0, 102)
    ax2.grid(True, axis="x", linestyle="--", alpha=0.3)

    for bar, d, (_, new_r) in zip(bars, deltas, scenarios):
        ax2.text(bar.get_width() + 0.8, bar.get_y() + bar.get_height() / 2,
                 f"−{d:.1f}% (→ {new_r:.1f}%)", va="center", fontsize=8.2, fontweight="bold", color=PALETTE["navy"])

    plt.tight_layout()
    fig.savefig(out_path, dpi=300, bbox_inches="tight")
    plt.close(fig)


# ---------------------------------------------------------------------------
# 5. Main Runner
# ---------------------------------------------------------------------------

def run_full_credibility_suite() -> Dict[str, Any]:
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    FIGURES_DIR.mkdir(parents=True, exist_ok=True)

    # Ensure worked case trace is fresh
    export_worked_case_trace(RESULTS_DIR / "worked_case_trace.json")

    dataset = load_uci_cleveland()

    def eval_cohort(records: List[Dict[str, Any]]) -> Dict[str, Any]:
        y_true = [r["cad_present"] for r in records]
        fc_results = [run_forward_chaining(r["patient"]) for r in records]
        scores = [fc["composite_cvd_cf"] for fc in fc_results]
        roc = compute_roc_curve_data(y_true, scores)
        opt_th = roc["optimal_youden_threshold"]
        thresholds_eval = {
            "optimal_youden": compute_2x2_metrics(y_true, scores, opt_th),
            "cutoff_0_50": compute_2x2_metrics(y_true, scores, 0.50),
            "cutoff_0_65": compute_2x2_metrics(y_true, scores, 0.65),
            "cutoff_0_75": compute_2x2_metrics(y_true, scores, 0.75),
        }
        return {
            "n": len(records),
            "y_true": y_true,
            "scores": scores,
            "fc_results": fc_results,
            "roc": roc,
            "thresholds": thresholds_eval,
        }

    eval_297 = eval_cohort(dataset["records_complete"])
    eval_303 = eval_cohort(dataset["records_all_imputed"])

    kl_303 = compute_kl_matrix(
        dataset["records_all_imputed"],
        eval_303["fc_results"],
        eval_303["roc"]["optimal_youden_threshold"],
    )

    metrics_payload = {
        "dataset": {
            "name": "UCI Machine Learning Repository — Heart Disease (Cleveland)",
            "url": "https://archive.ics.uci.edu/ml/machine-learning-databases/heart-disease/processed.cleveland.data",
            "total_records": dataset["total_rows"],
            "complete_records": dataset["complete_rows"],
            "missing_records_count": dataset["missing_rows"],
            "missing_row_indices_0based": dataset["missing_row_indices"],
            "imputation_policy": "Complete-case primary evaluation (n=297) plus mode-imputed full cohort (n=303) using complete-case modes for ca and thal.",
            "imputation_modes": dataset["imputation_modes"],
        },
        "cohort_297_complete": {
            "n": eval_297["n"],
            "roc_auc": eval_297["roc"]["auc"],
            "optimal_youden_threshold": eval_297["roc"]["optimal_youden_threshold"],
            "optimal_youden_index": eval_297["roc"]["optimal_youden_index"],
            "metrics_by_threshold": eval_297["thresholds"],
            "roc_curve_points": eval_297["roc"]["points"],
        },
        "cohort_303_imputed": {
            "n": eval_303["n"],
            "roc_auc": eval_303["roc"]["auc"],
            "optimal_youden_threshold": eval_303["roc"]["optimal_youden_threshold"],
            "optimal_youden_index": eval_303["roc"]["optimal_youden_index"],
            "metrics_by_threshold": eval_303["thresholds"],
            "roc_curve_points": eval_303["roc"]["points"],
        },
        "multiple_diseases_kl_matrix_303": kl_303,
    }

    (RESULTS_DIR / "credibility_metrics.json").write_text(
        json.dumps(metrics_payload, indent=2), encoding="utf-8"
    )

    # Export compact per-patient score array for interactive threshold slider in React prototype
    patient_scores_payload = [
        {
            "id": rec["patient"].patient_id,
            "age": int(rec["patient"].age),
            "sex": rec["patient"].sex,
            "sbp": int(rec["patient"].sbp),
            "chol": int(rec["patient"].total_chol or 0),
            "actual_cad": rec["cad_present"],
            "actual_condition": classify_actual_condition(rec),
            "cdss_cf": round(score, 4),
            "framingham_pct": fc["framingham_primary_pct"],
            "cdss_class": classify_cdss_diagnosis(fc, eval_303["roc"]["optimal_youden_threshold"]),
        }
        for rec, score, fc in zip(dataset["records_all_imputed"], eval_303["scores"], eval_303["fc_results"])
    ]
    (RESULTS_DIR / "uci_patient_scores.json").write_text(
        json.dumps(patient_scores_payload, indent=2), encoding="utf-8"
    )

    # Generate all 6 crisp 300 DPI figures
    generate_system_workflow_diagram(FIGURES_DIR / "system_workflow.png")
    generate_cdss_architecture_diagram(FIGURES_DIR / "cdss_architecture.png")
    generate_database_erd(FIGURES_DIR / "database_erd.png")
    generate_roc_curve_chart(
        eval_297["roc"],
        eval_303["roc"],
        eval_297["thresholds"]["optimal_youden"],
        FIGURES_DIR / "roc_curve_uci.png",
    )
    generate_confusion_2x2_and_kl_chart(
        eval_297["thresholds"]["optimal_youden"],
        kl_303,
        FIGURES_DIR / "confusion_2x2_and_kl.png",
    )
    generate_framingham_sensitivity_chart(FIGURES_DIR / "framingham_sensitivity.png")

    return metrics_payload


if __name__ == "__main__":
    summary = run_full_credibility_suite()
    c297 = summary["cohort_297_complete"]
    opt = c297["metrics_by_threshold"]["optimal_youden"]
    print(f"UCI Complete n={c297['n']} | AUC={c297['roc_auc']} | Optimal Cutoff={c297['optimal_youden_threshold']}")
    print(f"2x2 Matrix: TP={opt['matrix']['A_TP']}, FP={opt['matrix']['B_FP']}, FN={opt['matrix']['C_FN']}, TN={opt['matrix']['D_TN']}")
    print(f"Sens={opt['sensitivity_tpr']:.4f}, Spec={opt['specificity_tnr']:.4f}, PPV={opt['precision_ppv']:.4f}, NPV={opt['npv']:.4f}")
    print(f"Youden={opt['youden_index']:.4f}, LR+={opt['lr_plus']:.4f}, LR-={opt['lr_minus']:.4f}, DOR={opt['dor']:.4f}")
    c303 = summary["cohort_303_imputed"]
    print(f"UCI Imputed n={c303['n']} | AUC={c303['roc_auc']} | Optimal Cutoff={c303['optimal_youden_threshold']}")
    kl = summary["multiple_diseases_kl_matrix_303"]
    print(f"KxL Matrix (n={kl['total_n']}): 5-Class Acc={kl['accuracy_modeled_5_classes']:.4f}, All-6 Acc={kl['accuracy_all_6_conditions']:.4f}")

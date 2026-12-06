"""Automated unit & credibility verification tests for CardioGuard CDSS.

Compatible with both `python3 -m unittest` and `pytest`.
"""

import json
import math
import unittest
from pathlib import Path

from cdss_engine import (
    PatientFacts,
    cf_combine,
    combine_cf_list,
    compute_framingham_bmi,
    compute_framingham_lipids,
    get_clinical_rules,
    run_backward_chaining,
    run_forward_chaining,
)
from credibility_testing import (
    compute_2x2_metrics,
    compute_kl_matrix,
    load_uci_cleveland,
)


class TestFraminghamEquations(unittest.TestCase):
    def test_lipids_male_and_female_bounds(self):
        # D'Agostino 2008 published reference profile check (treated vs untreated, smoker vs non-smoker)
        m_low = compute_framingham_lipids(38, "M", 115, False, 170, 55, False, False)
        m_high = compute_framingham_lipids(58, "M", 164, True, 262, 36, True, True)
        f_low = compute_framingham_lipids(38, "F", 115, False, 170, 62, False, False)
        f_high = compute_framingham_lipids(62, "F", 164, True, 262, 36, True, True)

        self.assertLess(m_low["risk_pct"], 5.0)
        self.assertGreater(m_high["risk_pct"], 70.0)
        self.assertLess(f_low["risk_pct"], 5.0)
        self.assertGreater(f_high["risk_pct"], 40.0)
        self.assertEqual(m_low["tier"], "Low")
        self.assertEqual(m_high["tier"], "High")

    def test_bmi_office_model_monotonicity(self):
        r1 = compute_framingham_bmi(50, "M", 130, False, 22.0, False, False)
        r2 = compute_framingham_bmi(50, "M", 130, False, 32.0, False, False)
        r3 = compute_framingham_bmi(50, "F", 150, True, 30.0, True, True)
        self.assertGreater(r2["risk_pct"], r1["risk_pct"])
        self.assertGreater(r3["risk_pct"], 15.0)


class TestCertaintyFactorAndChaining(unittest.TestCase):
    def test_mycin_cf_combine(self):
        # Positive + Positive
        self.assertAlmostEqual(cf_combine(0.6, 0.5), 0.8, places=6)
        # Negative + Negative
        self.assertAlmostEqual(cf_combine(-0.6, -0.5), -0.8, places=6)
        # Opposing signs
        self.assertAlmostEqual(cf_combine(0.6, -0.3), (0.6 - 0.3) / (1.0 - 0.3), places=6)
        self.assertAlmostEqual(combine_cf_list([0.4, 0.5]), 0.7, places=4)

    def test_28_rules_present(self):
        rules = get_clinical_rules()
        self.assertEqual(len(rules), 28)
        self.assertEqual(len({r.rule_id for r in rules}), 28)

    def test_forward_and_backward_chaining_high_and_low_cases(self):
        high_pt = PatientFacts(
            patient_id="TEST-HIGH",
            age=60,
            sex="M",
            sbp=182,
            dbp=112,
            on_bp_meds=True,
            total_chol=285,
            hdl_chol=35,
            bmi=29.0,
            fasting_glucose=140,
            diabetes=True,
            smoker=True,
            chest_pain_type=1,
            exang=True,
            oldpeak=2.0,
            slope=2,
        )
        fc_high = run_forward_chaining(high_pt)
        self.assertEqual(fc_high["overall_risk_tier"], "High")
        codes = {c["code"] for c in fc_high["icd10_codes"]}
        self.assertTrue({"I10", "I16.9", "E11.9", "I20.9", "I25.9"}.issubset(codes))

        bc_urgent = run_backward_chaining(high_pt, "H_URGENT_REFERRAL")
        self.assertTrue(bc_urgent["proven"])
        self.assertGreater(bc_urgent["goal_cf"], 0.80)

        low_pt = PatientFacts(
            patient_id="TEST-LOW",
            age=34,
            sex="F",
            sbp=112,
            dbp=72,
            total_chol=175,
            hdl_chol=62,
            bmi=21.5,
            fasting_glucose=88,
            diabetes=False,
            smoker=False,
        )
        fc_low = run_forward_chaining(low_pt)
        self.assertEqual(fc_low["overall_risk_tier"], "Low")
        bc_low = run_backward_chaining(low_pt, "H_LOW_RISK")
        self.assertTrue(bc_low["proven"])
        bc_ref_low = run_backward_chaining(low_pt, "H_URGENT_REFERRAL")
        self.assertFalse(bc_ref_low["proven"])


class TestLecture19And20Formulas(unittest.TestCase):
    def test_exact_2x2_formulas_and_bayes_adjusted(self):
        # Synthetic known 2x2: A=80, B=20, C=10, D=90 (N=200)
        y_true = [1] * 80 + [0] * 20 + [1] * 10 + [0] * 90
        scores = [0.8] * 100 + [0.2] * 100
        m = compute_2x2_metrics(y_true, scores, threshold=0.5, adjusted_prevalences=(0.12,))
        self.assertEqual(m["matrix"], {"A_TP": 80, "B_FP": 20, "C_FN": 10, "D_TN": 90})

        sens = 80 / 90
        spec = 90 / 110
        fpr = 20 / 110
        fnr = 10 / 90
        lr_pos = sens / fpr
        lr_neg = fnr / spec
        dor = lr_pos / lr_neg

        self.assertAlmostEqual(m["sensitivity_tpr"], sens, places=5)
        self.assertAlmostEqual(m["specificity_tnr"], spec, places=5)
        self.assertAlmostEqual(m["miss_rate_fnr"], fnr, places=5)
        self.assertAlmostEqual(m["fall_out_fpr"], fpr, places=5)
        self.assertAlmostEqual(m["precision_ppv"], 80 / 100, places=5)
        self.assertAlmostEqual(m["npv"], 90 / 100, places=5)
        self.assertAlmostEqual(m["fdr"], 20 / 100, places=5)
        self.assertAlmostEqual(m["false_omission_rate_for"], 10 / 100, places=5)
        self.assertAlmostEqual(m["accuracy"], 170 / 200, places=5)
        self.assertAlmostEqual(m["youden_index"], sens + spec - 1.0, places=5)
        self.assertAlmostEqual(m["lr_plus"], lr_pos, places=4)
        self.assertAlmostEqual(m["lr_minus"], lr_neg, places=4)
        self.assertAlmostEqual(m["dor"], dor, places=4)

        p = 0.12
        exp_adj_ppv = (sens * p) / (sens * p + fpr * (1 - p))
        exp_adj_npv = (spec * (1 - p)) / (fnr * p + spec * (1 - p))
        self.assertAlmostEqual(m["prevalence_adjusted"]["prevalence_12pct"]["adjusted_ppv"], exp_adj_ppv, places=5)
        self.assertAlmostEqual(m["prevalence_adjusted"]["prevalence_12pct"]["adjusted_npv"], exp_adj_npv, places=5)

    def test_real_uci_dataset_and_saved_artifacts(self):
        ds = load_uci_cleveland()
        self.assertEqual(ds["total_rows"], 303)
        self.assertEqual(ds["complete_rows"], 297)
        self.assertEqual(ds["missing_rows"], 6)

        metrics_path = Path(__file__).resolve().parent / "results" / "credibility_metrics.json"
        self.assertTrue(metrics_path.exists())
        data = json.loads(metrics_path.read_text(encoding="utf-8"))
        self.assertGreater(data["cohort_297_complete"]["roc_auc"], 0.80)
        self.assertEqual(data["multiple_diseases_kl_matrix_303"]["total_n"], 303)


if __name__ == "__main__":
    unittest.main()

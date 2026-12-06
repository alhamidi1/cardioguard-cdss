import { describe, expect, it } from 'vitest';
import {
  CLINICAL_RULES,
  PRESET_PATIENTS,
  cfCombine,
  computeFraminghamBmi,
  computeFraminghamLipids,
  runBackwardChaining,
  runForwardChaining,
} from './cdss';
import workedTrace from '../../../engine/results/worked_case_trace.json';

describe('CardioGuard TypeScript CDSS Engine Parity with Python Engine', () => {
  it('contains exactly 28 explicit clinical rules', () => {
    expect(CLINICAL_RULES).toHaveLength(28);
  });

  it('matches Python Framingham 2008 Lipids & BMI calculations on worked case', () => {
    const budi = PRESET_PATIENTS[0];
    const fc = runForwardChaining(budi);

    expect(fc.framingham_lipids.risk_pct).toBeCloseTo(
      workedTrace.forward_chaining.framingham_lipids.risk_pct,
      2
    );
    expect(fc.framingham_bmi.risk_pct).toBeCloseTo(
      workedTrace.forward_chaining.framingham_bmi.risk_pct,
      2
    );
    expect(fc.fired_rules_count).toBe(workedTrace.forward_chaining.fired_rules_count);
    expect(fc.composite_cvd_cf).toBeCloseTo(
      workedTrace.forward_chaining.composite_cvd_cf,
      3
    );
    expect(fc.overall_risk_tier).toBe(workedTrace.forward_chaining.overall_risk_tier);
  });

  it('matches MYCIN CF combination rules', () => {
    expect(cfCombine(0.6, 0.5)).toBeCloseTo(0.8, 5);
    expect(cfCombine(-0.6, -0.5)).toBeCloseTo(-0.8, 5);
    expect(cfCombine(0.6, -0.3)).toBeCloseTo((0.6 - 0.3) / 0.7, 5);
  });

  it('proves urgent referral on worked case and refutes on low-risk patient', () => {
    const budi = PRESET_PATIENTS[0];
    const low = PRESET_PATIENTS[2];

    const bcHigh = runBackwardChaining(budi, 'H_URGENT_REFERRAL');
    expect(bcHigh.proven).toBe(true);
    expect(bcHigh.goal_cf).toBeCloseTo(
      workedTrace.backward_chaining_all_goals.H_URGENT_REFERRAL.goal_cf,
      3
    );

    const bcLow = runBackwardChaining(low, 'H_URGENT_REFERRAL');
    expect(bcLow.proven).toBe(false);
    expect(runBackwardChaining(low, 'H_LOW_RISK').proven).toBe(true);
  });

  it('computes Framingham Lipids & BMI consistently for females', () => {
    const lip = computeFraminghamLipids(52, 'F', 146, false, 245, 46, false, false);
    const bmi = computeFraminghamBmi(52, 'F', 146, false, 26.8, false, false);
    expect(lip.risk_pct).toBeGreaterThan(5);
    expect(bmi.risk_pct).toBeGreaterThan(5);
  });
});

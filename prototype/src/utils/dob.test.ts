import { describe, expect, it } from 'vitest';
import {
  PRESET_PATIENTS,
  generateFhirBundle,
  runForwardChaining,
} from '../engine/cdss';
import {
  calculateAgeFromDob,
  defaultDobForAge,
  formatDobDisplay,
  normalizeDobToIso,
} from './dob';

describe('Date of Birth (DOB) automatic age calculation', () => {
  it('calculates age accurately before, on, and after birthday across years', () => {
    const dob = '1968-04-12';
    // Day before 58th birthday
    expect(calculateAgeFromDob(dob, new Date(2026, 3, 11))).toBe(57);
    // On 58th birthday
    expect(calculateAgeFromDob(dob, new Date(2026, 3, 12))).toBe(58);
    // After 58th birthday
    expect(calculateAgeFromDob(dob, new Date(2026, 11, 23))).toBe(58);
    // Next year before birthday
    expect(calculateAgeFromDob(dob, new Date(2027, 3, 11))).toBe(58);
    // Next year on birthday — automatically increments!
    expect(calculateAgeFromDob(dob, new Date(2027, 3, 12))).toBe(59);
  });

  it('handles leap-year birthdays consistently in leap and non-leap years', () => {
    const leapDob = '1980-02-29';
    expect(calculateAgeFromDob(leapDob, new Date(2024, 1, 28))).toBe(43);
    expect(calculateAgeFromDob(leapDob, new Date(2024, 1, 29))).toBe(44);
    expect(calculateAgeFromDob(leapDob, new Date(2026, 1, 28))).toBe(45);
    expect(calculateAgeFromDob(leapDob, new Date(2026, 2, 1))).toBe(46);
  });

  it('normalizes legacy date formats and formats display strings cleanly', () => {
    expect(normalizeDobToIso('12-Apr-1968')).toBe('1968-04-12');
    expect(normalizeDobToIso('1974-08-24')).toBe('1974-08-24');
    expect(formatDobDisplay('1968-04-12')).toBe('12 Apr 1968');
    expect(defaultDobForAge(50, new Date(2026, 11, 23))).toBe('1976-06-15');
  });

  it('updates Framingham 10-year risk and FHIR R4 birthDate from DOB', () => {
    const base = { ...PRESET_PATIENTS[0] };
    const youngerDob = '1986-04-12';
    const olderDob = '1956-04-12';
    const refDate = new Date(2026, 11, 23);

    const youngerPatient = {
      ...base,
      dob: youngerDob,
      age: calculateAgeFromDob(youngerDob, refDate),
    };
    const olderPatient = {
      ...base,
      dob: olderDob,
      age: calculateAgeFromDob(olderDob, refDate),
    };

    const fcYounger = runForwardChaining(youngerPatient);
    const fcOlder = runForwardChaining(olderPatient);

    expect(youngerPatient.age).toBe(40);
    expect(olderPatient.age).toBe(70);
    expect(fcOlder.framingham_primary_pct).toBeGreaterThan(fcYounger.framingham_primary_pct);

    const fhir = generateFhirBundle(olderPatient, fcOlder);
    const patientResource = fhir.entry[0].resource as { birthDate?: string };
    expect(patientResource.birthDate).toBe(olderDob);
  });
});

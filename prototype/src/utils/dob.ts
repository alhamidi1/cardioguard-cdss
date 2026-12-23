const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const MONTH_LOOKUP: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getTodayIso(referenceDate: Date = new Date()): string {
  const y = referenceDate.getFullYear();
  const m = referenceDate.getMonth() + 1;
  const d = referenceDate.getDate();
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

export function defaultDobForAge(age: number, referenceDate: Date = new Date()): string {
  const safeAge = Math.max(0, Math.min(120, Math.round(Number.isFinite(age) ? age : 50)));
  const birthYear = referenceDate.getFullYear() - safeAge;
  return `${birthYear}-06-15`;
}

function parseIsoParts(dobIso: string): [number, number, number] | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dobIso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return [year, month, day];
}

export function normalizeDobToIso(
  raw: string | undefined,
  fallbackAge = 50,
  referenceDate: Date = new Date()
): string {
  if (raw) {
    const trimmed = raw.trim();
    if (parseIsoParts(trimmed)) return trimmed;

    // Support legacy "12-Apr-1968" or "12 Apr 1968" format
    const legacy = /^(\d{1,2})[-\s]([A-Za-z]{3})[-\s](\d{4})$/.exec(trimmed);
    if (legacy) {
      const day = Number(legacy[1]);
      const month = MONTH_LOOKUP[legacy[2].toLowerCase()];
      const year = Number(legacy[3]);
      if (month && day >= 1 && day <= 31 && year >= 1900 && year <= referenceDate.getFullYear()) {
        return `${year}-${pad2(month)}-${pad2(day)}`;
      }
    }
  }
  return defaultDobForAge(fallbackAge, referenceDate);
}

export function calculateAgeFromDob(dobIso: string, referenceDate: Date = new Date()): number {
  const parts = parseIsoParts(dobIso);
  if (!parts) return 0;
  const [birthYear, birthMonth, birthDay] = parts;
  const refYear = referenceDate.getFullYear();
  const refMonth = referenceDate.getMonth() + 1;
  const refDay = referenceDate.getDate();

  let age = refYear - birthYear;
  if (refMonth < birthMonth || (refMonth === birthMonth && refDay < birthDay)) {
    age -= 1;
  }
  return Math.max(0, Math.min(120, age));
}

export function formatDobDisplay(dobIso: string): string {
  const normalized = normalizeDobToIso(dobIso);
  const parts = parseIsoParts(normalized);
  if (!parts) return dobIso;
  const [year, month, day] = parts;
  return `${pad2(day)} ${MONTH_NAMES[month - 1]} ${year}`;
}

const SUPERSCRIPT: Record<string, string> = {
  '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
};

/** 39840 -> "3.98 × 10⁴"; values between 0.01 and 10000 stay in plain notation. */
export function formatScientific(value: number, significant = 3): string {
  if (!Number.isFinite(value)) return 'not available';
  if (value === 0) return '0';
  const magnitude = Math.abs(value);
  if (magnitude >= 0.01 && magnitude < 10_000) return String(Number(value.toPrecision(significant)));
  const [mantissa, exponent] = value.toExponential(significant - 1).split('e') as [string, string];
  const power = String(Number(exponent))
    .split('')
    .map((char) => SUPERSCRIPT[char] ?? char)
    .join('');
  return `${mantissa} × 10${power}`;
}

const DURATION_UNITS: [number, string][] = [
  [365.25 * 86_400, 'years'],
  [86_400, 'days'],
  [3_600, 'h'],
  [60, 'min'],
  [1, 's'],
  [1e-3, 'ms'],
  [1e-6, 'µs'],
  [1e-9, 'ns'],
  [1e-12, 'ps'],
  [1e-15, 'fs'],
];

/** Express a duration given in seconds in the largest unit that keeps the number at or above 1. */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return 'not available';
  if (seconds === 0) return '0 s';
  const [size, unit] = DURATION_UNITS.find(([unitSize]) => seconds >= unitSize) ?? DURATION_UNITS[DURATION_UNITS.length - 1]!;
  return `${formatScientific(seconds / size)} ${unit}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * "12 Dec 2026, 20:40 UTC". Always UTC and always labelled, so the same text
 * is rendered on the server and in every browser, whatever its time zone.
 */
export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'unknown time';
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}, ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())} UTC`;
}

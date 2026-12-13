import { describe, expect, it } from 'vitest';
import { formatDuration, formatScientific, formatTimestamp } from './format';

describe('formatScientific', () => {
  it('keeps ordinary numbers plain', () => {
    expect(formatScientific(19.3407)).toBe('19.3');
    expect(formatScientific(0.0259)).toBe('0.0259');
    expect(formatScientific(0)).toBe('0');
  });

  it('uses powers of ten for large and small numbers', () => {
    expect(formatScientific(39840)).toBe('3.98 × 10⁴');
    expect(formatScientific(1e13)).toBe('1.00 × 10¹³');
    expect(formatScientific(2.51e-5)).toBe('2.51 × 10⁻⁵');
  });

  it('does not print NaN or Infinity', () => {
    expect(formatScientific(Number.NaN)).toBe('not available');
    expect(formatScientific(Number.POSITIVE_INFINITY)).toBe('not available');
  });
});

describe('formatDuration', () => {
  it('picks a readable unit', () => {
    expect(formatDuration(2.51e-5)).toBe('25.1 µs');
    expect(formatDuration(0.0693)).toBe('69.3 ms');
    expect(formatDuration(90)).toBe('1.5 min');
    expect(formatDuration(3.2e9)).toBe('101 years');
  });

  it('handles the extremes', () => {
    expect(formatDuration(0)).toBe('0 s');
    expect(formatDuration(1e-18)).toBe('1.00 × 10⁻³ fs');
    expect(formatDuration(-1)).toBe('not available');
  });
});

describe('formatTimestamp', () => {
  it('prints UTC with the zone spelled out, independent of the local time zone', () => {
    expect(formatTimestamp('2026-12-12T20:40:05.123Z')).toBe('12 Dec 2026, 20:40 UTC');
    expect(formatTimestamp('2027-01-03T04:05:00-06:00')).toBe('3 Jan 2027, 10:05 UTC');
  });

  it('does not print an invalid date', () => {
    expect(formatTimestamp('not a date')).toBe('unknown time');
  });
});

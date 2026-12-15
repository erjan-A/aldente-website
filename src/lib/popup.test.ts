import { describe, expect, it } from 'vitest';
import { POPUP_SEEN_KEY, popupActive } from './popup';

const days = { from: '2026-12-11T00:00:00Z', until: '2026-12-22T08:00:00Z' };
const at = (iso: string) => Date.parse(iso);

describe('popupActive', () => {
  it('is on from its first moment', () => {
    expect(popupActive(days, at('2026-12-10T23:59:59Z'))).toBe(false);
    expect(popupActive(days, at('2026-12-11T00:00:00Z'))).toBe(true);
    expect(popupActive(days, at('2026-12-17T12:00:00Z'))).toBe(true);
  });

  it('switches off by itself at its end', () => {
    expect(popupActive(days, at('2026-12-22T07:59:59Z'))).toBe(true);
    expect(popupActive(days, at('2026-12-22T08:00:00Z'))).toBe(false);
    expect(popupActive(days, at('2027-02-01T00:00:00Z'))).toBe(false);
  });

  it('remembers a visit under a name of its own', () => {
    expect(POPUP_SEEN_KEY).toBe('aldente-popup');
  });

  it('stays off when a date cannot be read', () => {
    expect(popupActive({ from: 'soon', until: days.until }, at('2026-12-17T12:00:00Z'))).toBe(false);
    expect(popupActive({ from: days.from, until: '' }, at('2026-12-17T12:00:00Z'))).toBe(false);
  });
});

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { announce, announcementsWaiting, clearAnnouncements, onAnnounce, unsay, type Said } from './announcer.ts';

let heard: Said[] = [];
let stop: () => void = () => undefined;
beforeEach(() => {
  vi.useFakeTimers();
  heard = [];
  stop = onAnnounce((said) => heard.push(said));
});
afterEach(() => {
  stop();
  clearAnnouncements();
  vi.advanceTimersByTime(5000);
  vi.useRealTimers();
});
const region = (p: string): HTMLElement | null => document.querySelector(`[data-announcer="${p}"]`);

describe('announcer', () => {
  test('a message taken back leaves its region and the queue; others stay', () => {
    announce('Expenses has no properties yet');
    vi.advanceTimersByTime(100);
    expect(region('polite')?.textContent).toBe('Expenses has no properties yet');
    unsay('Expenses has no properties yet');
    expect(region('polite')?.textContent).toBe('');
    // Taken back while its region settles: it never lands.
    announce('Gone.');
    unsay('Gone.');
    vi.advanceTimersByTime(100);
    expect(region('polite')?.textContent).toBe('');
    announce('One.');
    announce('Two.');
    unsay('Two.');
    // One. still waits behind Gone.'s second; Two. is gone.
    expect(announcementsWaiting()).toBe(1);
  });

  test('a polite message lands in a hidden polite region, a moment after it is emptied', () => {
    announce('Saved.');
    const el = region('polite');
    expect(el?.getAttribute('aria-live')).toBe('polite');
    expect(el?.textContent).toBe('');
    vi.advanceTimersByTime(100);
    expect(el?.textContent).toBe('Saved.');
    expect(heard).toEqual([{ text: 'Saved.', politeness: 'polite' }]);
  });

  test('polite ones wait their turn, a second each', () => {
    announce('One.');
    announce('Two.');
    announce('Three.');
    expect(heard.map((s) => s.text)).toEqual(['One.']);
    expect(announcementsWaiting()).toBe(2);
    vi.advanceTimersByTime(1000);
    expect(heard.map((s) => s.text)).toEqual(['One.', 'Two.']);
    vi.advanceTimersByTime(1000);
    expect(heard.map((s) => s.text)).toEqual(['One.', 'Two.', 'Three.']);
  });

  test('an assertive one cuts in; the queue waits behind it', () => {
    announce('One.');
    announce('Two.');
    announce('Could not save.', { politeness: 'assertive' });
    expect(heard.map((s) => s.text)).toEqual(['One.', 'Could not save.']);
    vi.advanceTimersByTime(100);
    expect(region('assertive')?.textContent).toBe('Could not save.');
    vi.advanceTimersByTime(900);
    expect(heard.map((s) => s.text)).toEqual(['One.', 'Could not save.', 'Two.']);
  });

  test('the same message twice in a row is said once; later, it is said again', () => {
    announce('3 rows deleted.');
    announce('3 rows deleted.');
    expect(heard).toHaveLength(1);
    vi.advanceTimersByTime(1500);
    announce('3 rows deleted.');
    expect(heard).toHaveLength(2);
  });
});

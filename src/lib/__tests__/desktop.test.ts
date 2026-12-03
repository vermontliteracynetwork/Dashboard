import { describe, expect, it } from 'vitest';
import { daysToChristmas, defaultLayout, elapsedWords, clockText, firstSnow, nextSize, winterOn, WIDGETS, icsFor } from '../desktop';

describe('widget Computer (858 + 866)', () => {
  it('has no Math, Literacy, Mail, Chat or Badges widgets', () => {
    const names = WIDGETS.map((w) => w.name.toLowerCase());
    for (const gone of ['math', 'literacy', 'mail', 'chat', 'badges']) expect(names).not.toContain(gone);
  });
  it('starts with winter widgets only in December', () => {
    expect(defaultLayout(new Date(2026, 11, 3)).widgets.some((w) => w.key === 'dogs')).toBe(true);
    expect(defaultLayout(new Date(2026, 5, 3)).widgets.some((w) => w.key === 'dogs')).toBe(false);
    const l = defaultLayout();
    expect(winterOn({ ...l, winter: 'auto' }, new Date(2026, 11, 1))).toBe(true);
    expect(winterOn({ ...l, winter: 'off' }, new Date(2026, 11, 1))).toBe(false);
    expect(winterOn({ ...l, winter: 'on' }, new Date(2026, 6, 1))).toBe(true);
  });
  it('counts days to Christmas', () => {
    expect(daysToChristmas(new Date(2026, 11, 3))).toBe(22);
    expect(daysToChristmas(new Date(2026, 11, 25))).toBe(0);
    expect(daysToChristmas(new Date(2026, 11, 26))).toBe(364);
  });
  it('says clock times in the past and future', () => {
    expect(elapsedWords(600, 600)).toBe('That is the time now.');
    expect(elapsedWords(675, 600)).toBe('That is 1 hour and 15 minutes in the future.');
    expect(elapsedWords(570, 600)).toBe('That is 30 minutes in the past.');
    expect(clockText(0)).toBe('12:00 AM');
    expect(clockText(13 * 60 + 5)).toBe('1:05 PM');
  });
  it('finds the next snow and steps sizes', () => {
    expect(firstSnow(['a', 'b', 'c'], [0, 0, 5.08])).toEqual({ date: 'c', inches: 2 });
    expect(firstSnow(['a'], [0])).toBeNull();
    expect(nextSize('s', 1)).toBe('m');
    expect(nextSize('l', 1)).toBe('l');
    expect(nextSize('s', -1)).toBe('s');
  });
  it('makes an iPad calendar event with a reminder', () => {
    const ics = icsFor({ id: 'x', hour: 9, text: 'Class' }, '2026-12-03');
    expect(ics).toContain('DTSTART:20261203T090000');
    expect(ics).toContain('TRIGGER:-PT10M');
  });
});

import { expect, it } from 'vitest';
import { addDays, daysBetween, dueText, fromDay, stamp, toDay } from '../src/lib/dates';

it('keeps a due date on its own calendar day', () => {
  expect(toDay(fromDay('2027-01-05'))).toBe('2027-01-05');
  expect(stamp('2027-01-05')).toBe('5 Jan');
});

it('counts days across months, years and clock changes', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(daysBetween('2027-02-27', '2027-03-01')).toBe(2);
  expect(daysBetween('2027-03-01', '2027-04-30')).toBe(60);
});

it('says how far away a due date is', () => {
  const say = (due: string) => dueText(due, '2027-01-10');
  expect(say('2027-01-07')).toBe('3 days late');
  expect(say('2027-01-09')).toBe('1 day late');
  expect(say('2027-01-10')).toBe('Due today');
  expect(say('2027-01-11')).toBe('Due tomorrow');
  expect(say('2027-01-20')).toBe('Due in 10 days');
});

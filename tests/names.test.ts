import { describe, expect, it } from 'vitest';
import { namesMatch, sameClass } from '../shared/names';

describe('namesMatch', () => {
  it('accepts the registered name in any case/order and ignores initials', () => {
    expect(namesMatch('grace kumari', 'K. Grace Kumari')).toBe(true);
    expect(namesMatch('Kumari Grace', 'Grace Kumari')).toBe(true);
    expect(namesMatch('Grace', 'K. Grace Kumari')).toBe(true);
  });
  it('rejects a different person', () => {
    expect(namesMatch('John Prasad', 'Grace Kumari')).toBe(false);
    expect(namesMatch('Grace Paul', 'Grace Kumari')).toBe(false);
    expect(namesMatch('K.', 'K. Grace')).toBe(false);
  });
});

describe('sameClass', () => {
  it('matches Secondary only, case-insensitively', () => {
    expect(sameClass('Secondary', ['Secondary'])).toBe(true);
    expect(sameClass(' secondary ', ['Secondary'])).toBe(true);
    expect(sameClass('Primary', ['Secondary'])).toBe(false);
    expect(sameClass(undefined, ['Secondary'])).toBe(false);
  });
});

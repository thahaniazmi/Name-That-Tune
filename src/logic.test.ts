import { describe, expect, it } from 'vitest';

import {
  checkGuess,
  normalizeSavedStats,
  normalizeTitle,
  summarizeStats,
} from './logic';

describe('normalizeTitle', () => {
  it('preserves letters and numbers across writing systems', () => {
    expect(normalizeTitle('你好，世界！')).toBe('你好世界');
    expect(normalizeTitle('Γειά σου Κόσμε')).toBe('γειασουκοσμε');
    expect(normalizeTitle('BTS 방탄소년단 2')).toBe('bts방탄소년단2');
  });

  it('normalizes accents, punctuation, and ampersands', () => {
    expect(normalizeTitle('  Déjà Vu & Me!  ')).toBe('dejavuandme');
  });

  it('returns an empty string for missing input', () => {
    expect(normalizeTitle(undefined)).toBe('');
    expect(normalizeTitle('   ')).toBe('');
  });
});

describe('checkGuess', () => {
  it('accepts exact Unicode titles', () => {
    expect(checkGuess('七里香', '七里香')).toBe(true);
  });

  it('accepts common release decorations being omitted', () => {
    expect(checkGuess('Everyday', 'Everyday (Remastered 2026)')).toBe(true);
    expect(checkGuess('Midnight City', 'Midnight City - Radio Edit')).toBe(true);
    expect(checkGuess('Stay', 'Stay feat. Someone')).toBe(true);
  });

  it('accepts combined release decorations on the answer', () => {
    expect(checkGuess('Stay', 'Stay (feat. Justin Bieber) - Radio Edit')).toBe(true);
    expect(checkGuess('Bohemian Rhapsody', 'Bohemian Rhapsody (Remastered 2011) - Live')).toBe(true);
  });

  it('accepts release decorations on autocomplete guesses matching plain answers', () => {
    expect(checkGuess('Bohemian Rhapsody - Remastered 2011', 'Bohemian Rhapsody')).toBe(true);
    expect(checkGuess('Stay (with Justin Bieber)', 'Stay - Radio Edit')).toBe(true);
  });

  it('allows a small typo in a sufficiently long title', () => {
    expect(checkGuess('halleluja', 'Hallelujah')).toBe(true);
  });

  it('requires short titles to match exactly', () => {
    expect(checkGuess('Us', 'Use')).toBe(false);
    expect(checkGuess('Us', 'Us')).toBe(true);
  });

  it('rejects empty guesses or missing titles', () => {
    expect(checkGuess('', 'Everyday')).toBe(false);
    expect(checkGuess('   ', 'Everyday')).toBe(false);
    expect(checkGuess('Everyday', undefined)).toBe(false);
  });
});

describe('stats normalization and summary', () => {
  it('drops corrupt or malformed persisted values', () => {
    expect(normalizeSavedStats(null)).toEqual({});
    expect(normalizeSavedStats('corrupt')).toEqual({});
    expect(normalizeSavedStats([1, 2, 3])).toEqual({});
    expect(normalizeSavedStats({
      '-2': 5,
      '-1': 2,
      '0': 3.9,
      '1': 0,
      '2': -4,
      'abc': 1,
      '3': Number.NaN,
      '6': 1,
    })).toEqual({
      '-1': 2,
      0: 3,
      6: 1,
    });
  });

  it('buckets extended stages and orders entries canonically', () => {
    const summary = summarizeStats(
      {
        '-1': 2,
        7: 1,
        5: 3,
        0: 4,
        6: 2,
        2: 1,
      },
      {
        gaveUp: 'gave up',
        greaterThan16: '>16s',
        formatSeconds: (seconds) => `${seconds}s`,
      },
    );

    expect(summary.entries).toEqual([
      { label: '1s', count: 4 },
      { label: '4s', count: 1 },
      { label: '16s', count: 3 },
      { label: '>16s', count: 3 },
      { label: 'gave up', count: 2 },
    ]);
    expect(summary.totalGames).toBe(13);
    expect(summary.winPercentage).toBeCloseTo(11 / 13);
  });

  it('handles empty stats cleanly', () => {
    const summary = summarizeStats({}, {
      gaveUp: 'gave up',
      greaterThan16: '>16s',
      formatSeconds: (seconds) => `${seconds}s`,
    });

    expect(summary).toEqual({
      entries: [],
      totalGames: 0,
      winPercentage: 0,
    });
  });
});

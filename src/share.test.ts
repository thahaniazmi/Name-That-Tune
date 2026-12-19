import { describe, expect, it } from 'vitest';
import { generateShareText, formatScoreEmoji } from './share';

describe('formatScoreEmoji', () => {
  it('formats guesses into appropriate emojis', () => {
    // Guesses: 1 wrong, 1 skipped, 1 correct in a 3-turn win
    const guesses = ['Wrong Song', null, 'Right Song'];
    const emojis = formatScoreEmoji(guesses, true);
    expect(emojis).toEqual(['🟥', '⬛', '🟩', '⬜', '⬜', '⬜']);
  });

  it('formats complete loss', () => {
    const guesses = ['1', '2', '3', '4', '5', '6'];
    const emojis = formatScoreEmoji(guesses, false);
    expect(emojis).toEqual(['🟥', '🟥', '🟥', '🟥', '🟥', '🟥']);
  });

  it('handles gave up early', () => {
    const guesses = ['1', null];
    const emojis = formatScoreEmoji(guesses, false);
    expect(emojis).toEqual(['🟥', '⬛', '⬜', '⬜', '⬜', '⬜']);
  });

  it('preserves extended keep-guessing attempts including the winning square', () => {
    const guesses = ['1', null, '3', '4', '5', '6', 'Right Song'];
    const emojis = formatScoreEmoji(guesses, true);
    expect(emojis).toEqual(['🟥', '⬛', '🟥', '🟥', '🟥', '🟥', '🟩']);
  });

  it('preserves extended keep-guessing losses', () => {
    const guesses = ['1', '2', '3', '4', '5', '6', null, '8'];
    const emojis = formatScoreEmoji(guesses, false);
    expect(emojis).toEqual(['🟥', '🟥', '🟥', '🟥', '🟥', '🟥', '⬛', '🟥']);
  });
});

describe('generateShareText', () => {
  it('generates share scorecard text for a win', () => {
    const guesses = ['Wrong Song', 'Right Song'];
    const text = generateShareText({
      won: true,
      guesses,
      trackTitle: 'Song A',
      mode: 'intro',
    });

    expect(text).toContain('Name That Tune');
    expect(text).toContain('2/6');
    expect(text).toContain('🟥 🟩 ⬜ ⬜ ⬜ ⬜');
  });

  it('generates share scorecard text for an extended keep-guessing win', () => {
    const guesses = ['1', '2', '3', '4', '5', '6', 'Right Song'];
    const text = generateShareText({
      won: true,
      guesses,
      trackTitle: 'Song C',
      mode: 'intro',
    });

    expect(text).toContain('7/6+');
    expect(text).toContain('🟥 🟥 🟥 🟥 🟥 🟥 🟩');
  });

  it('generates share scorecard text for a loss', () => {
    const guesses = ['1', '2', '3', '4', '5', '6'];
    const text = generateShareText({
      won: false,
      guesses,
      trackTitle: 'Song B',
      mode: 'random',
    });

    expect(text).toContain('X/6');
    expect(text).toContain('🟥 🟥 🟥 🟥 🟥 🟥');
    expect(text).toContain('Random spot');
  });

  it('supports localized app name and mode label', () => {
    const text = generateShareText({
      won: true,
      guesses: ['Song D'],
      mode: 'random',
      appName: 'Errate den Titel!',
      modeLabel: 'Zufällige Stelle',
    });

    expect(text).toContain('Errate den Titel! (1/6)');
    expect(text).toContain('Mode: Zufällige Stelle');
  });
});

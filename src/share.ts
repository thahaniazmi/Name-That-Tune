import { MAX_ATTEMPTS } from './round';

export interface ShareOptions {
  won: boolean;
  guesses: (string | null)[];
  trackTitle?: string;
  mode: 'intro' | 'random';
}

/**
 * Returns an array of emoji square indicators for the round:
 * 🟩 = Correct guess
 * 🟥 = Wrong guess
 * ⬛ = Skipped clue
 * ⬜ = Unused clue
 */
export function formatScoreEmoji(guesses: (string | null)[], won: boolean): string[] {
  const result: string[] = [];

  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    if (i < guesses.length) {
      const guess = guesses[i];
      if (guess === null) {
        result.push('⬛');
      } else if (i === guesses.length - 1 && won) {
        result.push('🟩');
      } else {
        result.push('🟥');
      }
    } else {
      result.push('⬜');
    }
  }

  return result;
}

/**
 * Formats a clean, social-media ready score summary.
 */
export function generateShareText(options: ShareOptions): string {
  const { won, guesses, mode } = options;
  const scoreEmoji = formatScoreEmoji(guesses, won).join(' ');
  const attemptsText = won ? `${guesses.length}/${MAX_ATTEMPTS}` : `X/${MAX_ATTEMPTS}`;
  const modeLabel = mode === 'random' ? 'Random spot' : 'Intro';

  return [
    `🎵 Name That Tune (${attemptsText})`,
    `Mode: ${modeLabel}`,
    scoreEmoji,
  ].join('\n');
}

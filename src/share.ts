import { GameMode, MAX_ATTEMPTS } from './round';

export interface ShareOptions {
  won: boolean;
  guesses: (string | null)[];
  trackTitle?: string;
  mode: GameMode;
  appName?: string;
  modeLabel?: string;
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
  const totalSlots = Math.max(MAX_ATTEMPTS, guesses.length);

  for (let i = 0; i < totalSlots; i++) {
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
  const {
    won,
    guesses,
    mode,
    appName = 'Name That Tune',
    modeLabel = mode === 'random' ? 'Random spot' : 'Intro',
  } = options;
  const scoreEmoji = formatScoreEmoji(guesses, won).join(' ');
  const attemptsText = !won
    ? `X/${MAX_ATTEMPTS}`
    : guesses.length > MAX_ATTEMPTS
      ? `${guesses.length}/${MAX_ATTEMPTS}+`
      : `${guesses.length}/${MAX_ATTEMPTS}`;

  return [
    `🎵 ${appName} (${attemptsText})`,
    `Mode: ${modeLabel}`,
    scoreEmoji,
  ].join('\n');
}

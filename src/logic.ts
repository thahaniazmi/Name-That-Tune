import { diceCoefficient } from 'dice-coefficient';
import i18n from 'i18next';

import { fetchAndPlay, hasUnplayedNext, markPlayed, shuffle, Queue } from './shuffle+';
import { getLocalStorageDataFromKey } from './Utils';
import { STATS_KEY } from './constants';
import { MAX_ATTEMPTS, RoundTrack, stageToTime } from './round';
import { SavedStats } from './types/name-that-tune';

export { stageToTime } from './round';

const SONG_CHANGE_TIMEOUT_MS = 10_000;

/** Set the body class that hides Spotify metadata while a round is active. */
export const toggleIsGuessing = (guessing: boolean) => {
  document.body.classList.toggle('name-that-tune--guessing', guessing);
};

/**
 * Normalize titles without restricting them to a hand-maintained collection of
 * alphabets. NFKD handles full-width forms and accents, while Unicode property
 * classes preserve letters and numbers from every writing system.
 */
export const normalizeTitle = (value: string | undefined) => {
  if (!value) {
    return '';
  }

  return value
    .trim()
    .toLowerCase()
    .replace(/&/g, 'and')
    .normalize('NFKD')
    .replace(/\p{Mark}/gu, '')
    .normalize('NFKC')
    .replace(/[^\p{Letter}\p{Number}]/gu, '');
};

const titleCandidates = (title: string) => {
  const withoutBrackets = title
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\s*\[[^\]]*\]/g, '');
  const withoutDash = title.replace(/\s[-–—]\s.*$/, '');
  const withoutFeat = title.replace(/\s+(?:feat(?:uring)?\.?|ft\.?)\s+.*$/i, '');
  const stripped = withoutBrackets
    .replace(/\s[-–—]\s.*$/, '')
    .replace(/\s+(?:feat(?:uring)?\.?|ft\.?)\s+.*$/i, '');

  const variants = [
    title,
    withoutBrackets,
    withoutDash,
    withoutFeat,
    stripped,
  ];

  return [...new Set(variants.map(normalizeTitle).filter(Boolean))];
};

const matchesCandidate = (guessCandidate: string, titleCandidate: string) => {
  if (guessCandidate === titleCandidate) {
    return true;
  }

  const shortestLength = Math.min(guessCandidate.length, titleCandidate.length);
  if (shortestLength < 4) {
    return false;
  }

  const threshold = shortestLength < 7 ? 0.86 : 0.8;
  return diceCoefficient(guessCandidate, titleCandidate) >= threshold;
};

export const checkGuess = (guess: string, title: string | undefined) => {
  if (!guess || !title) {
    return false;
  }

  const guessCandidates = titleCandidates(guess);
  const answerCandidates = titleCandidates(title);

  if (guessCandidates.length === 0 || answerCandidates.length === 0) {
    return false;
  }

  return guessCandidates.some((guessCandidate) =>
    answerCandidates.some((answerCandidate) =>
      matchesCandidate(guessCandidate, answerCandidate),
    ),
  );
};

const snapshotTrack = (
  item = Spicetify.Player.data?.item,
): RoundTrack => {
  if (
    !item?.uri
    || !(item.uri.startsWith('spotify:track:') || item.uri.startsWith('spotify:local:'))
    || !item.name
  ) {
    throw new Error(i18n.t('errors.noPlayableTrack'));
  }

  return {
    uri: item.uri,
    title: item.name,
    artists: (item.artists ?? []).map((artist) => artist.name).join(' · '),
    artwork:
      item.metadata?.image_xlarge_url
      || item.metadata?.image_large_url,
    durationMs:
      item.duration?.milliseconds
      || Spicetify.Player.getDuration()
      || 0,
  };
};

export const pauseAndRewind = () => {
  Spicetify.Player.pause();
  Spicetify.Player.seek(0);
};

type TrackChangeTrigger = () =>
  void | boolean | 'same-track' | Promise<void | boolean | 'same-track'>;

const waitForSongChange = (
  trigger: TrackChangeTrigger,
): Promise<RoundTrack> => new Promise((resolve, reject) => {
  let settled = false;
  let timeout: ReturnType<typeof setTimeout> | undefined;

  const cleanup = () => {
    if (timeout) {
      clearTimeout(timeout);
    }
    Spicetify.Player.removeEventListener('songchange', listener);
  };

  const fail = (error: unknown) => {
    if (settled) {
      return;
    }
    settled = true;
    cleanup();
    reject(error instanceof Error ? error : new Error(String(error)));
  };

  const succeed = (track: RoundTrack) => {
    if (settled) {
      return;
    }
    settled = true;
    cleanup();
    resolve(track);
  };

  const listener = (event?: Event) => {
    if (settled) {
      return;
    }

    try {
      const item = (
        event as Event & { data?: Spicetify.PlayerState }
      )?.data?.item;
      // A track change can first fire a songchange with no item, with the real
      // one following a moment later (seen on Spotify 1.3.14). Wait for that
      // one; the timeout covers the case where it never comes.
      if (!item || item.uri === 'spotify:delimiter') {
        return;
      }
      succeed(snapshotTrack(item));
    } catch (error) {
      fail(error);
    }
  };

  Spicetify.Player.addEventListener('songchange', listener);

  try {
    Promise.resolve(trigger())
      .then((started) => {
        if (started === false) {
          fail(new Error(i18n.t('errors.noPlayableSongs')));
          return;
        }

        if (started === 'same-track') {
          try {
            succeed(snapshotTrack());
          } catch (error) {
            fail(error);
          }
          return;
        }

        if (!settled) {
          timeout = setTimeout(() => {
            fail(new Error(i18n.t('errors.songChangeTimeout')));
          }, SONG_CHANGE_TIMEOUT_MS);
        }
      })
      .catch(fail);
  } catch (error) {
    fail(error);
  }
});

export const initialize = async (URIs?: string[], signal?: AbortSignal) => {
  toggleIsGuessing(true);

  if (!URIs?.length) {
    pauseAndRewind();
    return snapshotTrack();
  }

  const track = await waitForSongChange(async () => {
    if (URIs.length === 1) {
      return fetchAndPlay(URIs[0], signal);
    }

    return Queue(shuffle(URIs), null);
  });

  markPlayed(track.uri);
  pauseAndRewind();
  return track;
};

export const advanceToNextTrack = async (URIs?: string[], signal?: AbortSignal) => {
  // Reshuffle the source once it runs out, rather than asking about songs that
  // are not in it.
  if (URIs?.length && !hasUnplayedNext()) {
    return initialize(URIs, signal);
  }

  const track = await waitForSongChange(() => {
    Spicetify.Player.next();
  });

  markPlayed(track.uri);
  pauseAndRewind();
  return track;
};

/** Normalize raw persisted stats, dropping malformed keys or invalid counts. */
export const normalizeSavedStats = (raw: unknown): SavedStats => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }

  const normalized: SavedStats = {};
  for (const [key, value] of Object.entries(raw)) {
    const stage = Number(key);
    const count = Number(value);
    if (
      Number.isInteger(stage)
      && stage >= -1
      && Number.isFinite(count)
      && count > 0
    ) {
      normalized[stage] = Math.floor(count);
    }
  }

  return normalized;
};

export const readStats = (): SavedStats =>
  normalizeSavedStats(getLocalStorageDataFromKey(STATS_KEY, {}));

export type StatsBucket = {
  label: string;
  count: number;
};

export type StatsSummary = {
  entries: StatsBucket[];
  totalGames: number;
  winPercentage: number;
};

/**
 * Aggregate saved stage counts into display buckets in canonical order:
 * 1s, 2s, 4s, 7s, 11s, 16s, >16s, gave up.
 */
export const summarizeStats = (
  savedStats: SavedStats,
  labels: {
    gaveUp: string;
    greaterThan16: string;
    formatSeconds: (seconds: number) => string;
  },
): StatsSummary => {
  const safeStats = normalizeSavedStats(savedStats);
  const entries: StatsBucket[] = [];
  let totalGames = 0;
  let extendedWins = 0;
  const gaveUpCount = safeStats[-1] || 0;

  for (let stage = 0; stage < MAX_ATTEMPTS; stage++) {
    const count = safeStats[stage] || 0;
    if (count > 0) {
      entries.push({
        label: labels.formatSeconds(stageToTime(stage)),
        count,
      });
      totalGames += count;
    }
  }

  for (const [key, count] of Object.entries(safeStats)) {
    const stage = Number(key);
    if (stage >= MAX_ATTEMPTS) {
      extendedWins += count;
    }
  }

  if (extendedWins > 0) {
    entries.push({
      label: labels.greaterThan16,
      count: extendedWins,
    });
    totalGames += extendedWins;
  }

  if (gaveUpCount > 0) {
    entries.push({
      label: labels.gaveUp,
      count: gaveUpCount,
    });
    totalGames += gaveUpCount;
  }

  const winPercentage = totalGames === 0
    ? 0
    : 1 - gaveUpCount / totalGames;

  return {
    entries,
    totalGames,
    winPercentage,
  };
};

/** Save a win stage, or -1 for a loss, in localStorage. */
export const saveStats = (stage: number) => {
  const savedStats = readStats();
  const safeStage = Number.isInteger(stage) && stage >= -1 ? stage : -1;
  savedStats[safeStage] = (savedStats[safeStage] || 0) + 1;
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(savedStats));
  } catch (error) {
    console.error('Unable to save stats:', error);
  }
};

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  advanceToNextTrack,
  checkGuess,
  initialize,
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

describe('advanceToNextTrack', () => {
  const item = {
    uri: 'spotify:track:1',
    name: 'Softcore',
    artists: [{ name: 'The Neighbourhood' }],
    duration: { milliseconds: 206280 },
  };

  /** A player whose next() fires a songchange for each of the given states. */
  const createPlayerMock = (states: unknown[]) => {
    let listener: ((event: unknown) => void) | undefined;
    const removeEventListener = vi.fn();
    (globalThis as { Spicetify?: unknown }).Spicetify = {
      Player: {
        data: undefined,
        addEventListener: (_: string, callback: typeof listener) => {
          listener = callback;
        },
        removeEventListener,
        next: () => states.forEach((data) => listener?.({ data })),
        pause: vi.fn(),
        seek: vi.fn(),
      },
    };
    return { removeEventListener };
  };

  afterEach(() => {
    vi.useRealTimers();
    delete (globalThis as { Spicetify?: unknown }).Spicetify;
  });

  it('waits past the empty songchange Spotify fires before the real one', async () => {
    createPlayerMock([undefined, {}, { item }]);

    await expect(advanceToNextTrack()).resolves.toMatchObject({
      uri: 'spotify:track:1',
      title: 'Softcore',
      durationMs: 206280,
    });
  });

  it('still fails if no song ever follows the empty songchange', async () => {
    vi.useFakeTimers();
    const { removeEventListener } = createPlayerMock([{}]);

    const result = expect(advanceToNextTrack()).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(10_000);
    await result;
    expect(removeEventListener).toHaveBeenCalledTimes(1);
  });

  describe('with a source', () => {
    const SOURCE = ['spotify:track:1', 'spotify:track:2'];

    /** Start a game from SOURCE, which plays track 1 and leaves the given queue. */
    const startGame = async (nextTracks: unknown[]) => {
      createPlayerMock([{ item }]);
      const queue = { nextTracks: [] as unknown[], prevTracks: [], queueRevision: 'rev-1' };
      const setQueue = vi.fn(async (update: { nextTracks: { contextTrack: { uri: string } }[] }) => {
        queue.nextTracks = update.nextTracks;
      });
      const { Spicetify } = globalThis as unknown as { Spicetify: Record<string, unknown> };
      Spicetify.Platform = {
        PlayerAPI: {
          _queue: {
            _queue: queue,
            _client: { setQueue },
          },
        },
      };
      Spicetify.showNotification = vi.fn();
      vi.stubGlobal('document', { body: { classList: { toggle: vi.fn() } } });

      await initialize(SOURCE);
      expect(setQueue).toHaveBeenCalledTimes(1);
      queue.nextTracks = nextTracks;
      return { setQueue };
    };

    const queueEntry = (uri: string, provider = 'context') => ({ contextTrack: { uri }, provider });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('keeps going through the queue while the source has unplayed songs', async () => {
      const { setQueue } = await startGame([queueEntry('spotify:track:2')]);

      await advanceToNextTrack(SOURCE);
      expect(setQueue).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['autoplay suggestions come next', [queueEntry('spotify:track:9', 'autoplay')]],
      ['songs from before the game come next', [queueEntry('spotify:track:9')]],
      ['a song that was already played comes next', [queueEntry('spotify:track:1')]],
      ['the queue is empty', []],
    ])('reshuffles the source when %s', async (_, nextTracks) => {
      const { setQueue } = await startGame(nextTracks);

      await advanceToNextTrack(SOURCE);
      expect(setQueue).toHaveBeenCalledTimes(2);
      const queued = setQueue.mock.calls[1][0].nextTracks.map(
        (track: { contextTrack: { uri: string } }) => track.contextTrack.uri,
      );
      expect(queued.sort()).toEqual(['spotify:delimiter', ...SOURCE]);
    });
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

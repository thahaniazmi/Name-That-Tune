import { afterEach, describe, expect, it, vi } from 'vitest';

import { Queue, shuffle } from './shuffle+';

afterEach(() => {
  vi.restoreAllMocks();
  delete (globalThis as { Spicetify?: unknown }).Spicetify;
});

describe('shuffle', () => {
  it('does not mutate router state passed in by the caller', () => {
    const input = ['one', 'two', 'three'];
    vi.spyOn(Math, 'random').mockReturnValue(0);

    const output = shuffle(input);

    expect(input).toEqual(['one', 'two', 'three']);
    expect(output).not.toBe(input);
    expect([...output].sort()).toEqual([...input].sort());
  });
});

describe('Queue', () => {
  const createSpicetifyMock = (currentUri?: string) => {
    const setQueue = vi.fn().mockResolvedValue(undefined);
    const next = vi.fn();
    const showNotification = vi.fn();
    const updateContext = vi.fn();

    (globalThis as { Spicetify?: unknown }).Spicetify = {
      Player: {
        data: currentUri ? { item: { uri: currentUri } } : undefined,
        next,
      },
      Platform: {
        PlayerAPI: {
          _queue: {
            _queue: { prevTracks: [], queueRevision: 'rev-1' },
            _client: { setQueue },
          },
          getState: () => ({ sessionId: 'sess-1' }),
          updateContext,
        },
      },
      showNotification,
    };

    return { setQueue, next, showNotification, updateContext };
  };

  it('deduplicates tracks and moves the currently playing track off index 0', async () => {
    const { setQueue, next } = createSpicetifyMock('spotify:track:1');

    const result = await Queue([
      'spotify:track:1',
      'spotify:track:1',
      'spotify:track:2',
      'spotify:track:3',
    ]);

    expect(result).toBe(true);
    expect(next).toHaveBeenCalledTimes(1);
    const queuedUris = setQueue.mock.calls[0][0].nextTracks.map(
      (item: { contextTrack: { uri: string } }) => item.contextTrack.uri,
    );
    expect(queuedUris).toEqual([
      'spotify:track:2',
      'spotify:track:1',
      'spotify:track:3',
      'spotify:delimiter',
    ]);
  });

  it('returns same-track without calling next when the only track is already playing', async () => {
    const { setQueue, next } = createSpicetifyMock('spotify:track:only');

    const result = await Queue(['spotify:track:only', 'spotify:track:only']);

    expect(result).toBe('same-track');
    expect(setQueue).toHaveBeenCalledTimes(1);
    expect(next).not.toHaveBeenCalled();
  });

  it('throws when no playable tracks are provided', async () => {
    createSpicetifyMock();
    await expect(Queue([])).rejects.toBe('No playable songs were found');
  });
});

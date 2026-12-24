import { afterEach, describe, expect, it, vi } from 'vitest';

import { fetchAndPlay, Queue, shuffle } from './shuffle+';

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

describe('fetchAndPlay with an artist', () => {
  const ARTIST_URI = 'spotify:artist:abc';

  const createArtistMock = (definitions: Record<string, unknown>) => {
    const setQueue = vi.fn().mockResolvedValue(undefined);
    // Like the real client, reject when there is no query definition to read
    const request = vi.fn(async (definition: { name: string }) => {
      const { name } = definition;
      switch (name) {
      case 'queryArtistDiscographyAll':
        return {
          data: { artistUnion: { discography: { all: { items: [
            { releases: { items: [{ uri: 'spotify:album:1', type: 'SINGLE' }] } },
          ] } } } },
        };
      case 'queryArtistOverview':
        return { data: { artistUnion: { profile: { name: 'Artist' } } } };
      default:
        return {
          data: { albumUnion: { playability: { playable: true }, tracksV2: { items: [
            {
              track: {
                uri: 'spotify:track:1',
                playability: { playable: true },
                artists: { items: [{ profile: { name: 'Artist' } }] },
              },
            },
          ] } } },
        };
      }
    });

    (globalThis as { Spicetify?: unknown }).Spicetify = {
      GraphQL: {
        Definitions: {
          queryAlbumTracks: { name: 'queryAlbumTracks' },
          queryArtistOverview: { name: 'queryArtistOverview' },
          ...definitions,
        },
        Request: request,
      },
      Locale: { getLocale: () => 'en' },
      Platform: {
        PlayerAPI: {
          _queue: {
            _queue: { prevTracks: [], queueRevision: 'rev-1' },
            _client: { setQueue },
          },
        },
      },
      Player: { data: undefined, next: vi.fn() },
      URI: {
        Type: { ARTIST: 'artist' },
        fromString: () => ({ type: 'artist', id: 'abc' }),
      },
      showNotification: vi.fn(),
    };

    return { request, setQueue };
  };

  it('starts when Spotify has not loaded its artist page definitions yet', async () => {
    const { request, setQueue } = createArtistMock({});

    expect(await fetchAndPlay(ARTIST_URI)).toBe(true);
    expect(request.mock.calls[0][0]).toMatchObject({
      name: 'queryArtistDiscographyAll',
      operation: 'query',
      sha256Hash: expect.stringMatching(/^[0-9a-f]{64}$/),
    });
    expect(setQueue.mock.calls[0][0].nextTracks[0].contextTrack.uri).toBe('spotify:track:1');
  });

  it('prefers the definition Spotify ships once it is available', async () => {
    const live = { name: 'queryArtistDiscographyAll', sha256Hash: 'live' };
    const { request } = createArtistMock({ queryArtistDiscographyAll: live });

    expect(await fetchAndPlay(ARTIST_URI)).toBe(true);
    expect(request.mock.calls[0][0]).toBe(live);
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';

import { fetchAndPlay, Queue, shuffle } from './shuffle+';

afterEach(() => {
  vi.restoreAllMocks();
  delete (globalThis as { Spicetify?: unknown }).Spicetify;
});

type QueueState = { nextTracks: { contextTrack: { uri: string } }[] };

/** Like the real one, setQueue resolves before the new queue takes effect. */
const createQueueApi = (delayMs = 5) => {
  const state = { nextTracks: [], prevTracks: [], queueRevision: 'rev-1' } as QueueState & Record<string, unknown>;
  const setQueue = vi.fn(async ({ nextTracks }: QueueState) => {
    setTimeout(() => {
      state.nextTracks = nextTracks;
    }, delayMs);
  });
  return { setQueue, state, api: { _queue: state, _client: { setQueue } } };
};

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
    const { setQueue, state, api } = createQueueApi();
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
          _queue: api,
          getState: () => ({ sessionId: 'sess-1' }),
          updateContext,
        },
      },
      showNotification,
    };

    return { setQueue, state, next, showNotification, updateContext };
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

  it('does not skip until the new queue has taken effect', async () => {
    const { state, next } = createSpicetifyMock();
    let upNext: string | undefined;
    next.mockImplementation(() => {
      upNext = state.nextTracks[0]?.contextTrack.uri;
    });

    await Queue(['spotify:track:1', 'spotify:track:2']);
    expect(upNext).toBe('spotify:track:1');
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

describe('fetchAndPlay with a folder', () => {
  const FOLDER_URI = 'spotify:user:me:folder:1';

  const createFolderMock = (playlistCount: number, brokenId?: string) => {
    const { setQueue, api } = createQueueApi();
    let inFlight = 0;
    let mostInFlight = 0;
    const playlists = Array.from({ length: playlistCount }, (_, index) => (
      { type: 'playlist', uri: `spotify:playlist:${index}` }
    ));

    (globalThis as { Spicetify?: unknown }).Spicetify = {
      Platform: {
        PlayerAPI: {
          _queue: api,
        },
        PlaylistAPI: {
          getContents: async (uri: string) => {
            inFlight += 1;
            mostInFlight = Math.max(mostInFlight, inFlight);
            await new Promise((resolve) => setTimeout(resolve, 1));
            inFlight -= 1;
            const id = uri.split(':')[2];
            if (id === brokenId) {
              throw new Error('unavailable');
            }
            return { items: [{ isPlayable: true, uri: `spotify:track:${id}` }] };
          },
        },
        RootlistAPI: {
          // Half of them sit in a nested folder
          getContents: async () => ({
            items: [{
              type: 'folder',
              uri: FOLDER_URI,
              items: [
                ...playlists.slice(0, playlistCount / 2),
                { type: 'folder', uri: 'nested', items: playlists.slice(playlistCount / 2) },
              ],
            }],
          }),
        },
      },
      Player: { data: undefined, next: vi.fn() },
      URI: {
        Type: { FOLDER: 'folder' },
        fromString: (uri: string) => ({
          type: uri === FOLDER_URI ? 'folder' : 'playlist',
          id: uri.split(':')[2],
        }),
      },
      showNotification: vi.fn(),
    };

    const queuedCount = () => setQueue.mock.calls[0][0].nextTracks.length - 1;
    return { queuedCount, mostInFlight: () => mostInFlight };
  };

  it('loads every playlist, a few at a time', async () => {
    const { queuedCount, mostInFlight } = createFolderMock(20);

    expect(await fetchAndPlay(FOLDER_URI)).toBe(true);
    expect(queuedCount()).toBe(20);
    expect(mostInFlight()).toBe(6);
  });

  it('skips a playlist that cannot be loaded instead of failing the game', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { queuedCount } = createFolderMock(10, '3');

    expect(await fetchAndPlay(FOLDER_URI)).toBe(true);
    expect(queuedCount()).toBe(9);
  });
});

describe('fetchAndPlay with an artist', () => {
  const ARTIST_URI = 'spotify:artist:abc';

  const createArtistMock = (definitions: Record<string, unknown>) => {
    const { setQueue, api } = createQueueApi();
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
          _queue: api,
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

  it('leaves the player alone if the round was abandoned while loading', async () => {
    const { setQueue } = createArtistMock({});
    const abort = new AbortController();

    const result = fetchAndPlay(ARTIST_URI, abort.signal);
    abort.abort();

    expect(await result).toBe(false);
    expect(setQueue).not.toHaveBeenCalled();
    expect(Spicetify.Player.next).not.toHaveBeenCalled();
    expect(Spicetify.showNotification).not.toHaveBeenCalled();
  });

  it('prefers the definition Spotify ships once it is available', async () => {
    const live = { name: 'queryArtistDiscographyAll', sha256Hash: 'live' };
    const { request } = createArtistMock({ queryArtistDiscographyAll: live });

    expect(await fetchAndPlay(ARTIST_URI)).toBe(true);
    expect(request.mock.calls[0][0]).toBe(live);
  });
});

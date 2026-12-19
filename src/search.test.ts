import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetSearchCache, searchTracks } from './search';

beforeEach(() => {
  resetSearchCache();
});

afterEach(() => {
  vi.restoreAllMocks();
  delete (globalThis as { Spicetify?: unknown }).Spicetify;
});

const makeTrackResult = (uri: string, name: string, artist: string, playable = true) => ({
  item: {
    __typename: 'TrackResponseWrapper',
    data: {
      __typename: 'Track',
      uri,
      name,
      artists: { items: [{ profile: { name: artist } }] },
      playability: { playable },
    },
  },
});

describe('searchTracks', () => {
  it('returns empty results for queries shorter than 2 characters', async () => {
    expect(await searchTracks('')).toEqual([]);
    expect(await searchTracks(' a ')).toEqual([]);
  });

  it('filters non-tracks, unplayable tracks, duplicates, and caps at 8 results', async () => {
    const request = vi.fn().mockResolvedValue({
      data: {
        searchV2: {
          topResultsV2: {
            itemsV2: [
              { item: { __typename: 'AlbumResponseWrapper', data: {} } },
              makeTrackResult('spotify:track:unplayable', 'Hidden', 'Artist', false),
              ...Array.from({ length: 10 }, (_, i) =>
                makeTrackResult(`spotify:track:${i}`, `Track ${i}`, `Artist ${i}`),
              ),
              makeTrackResult('spotify:track:0', 'Track 0 Duplicate', 'Artist 0'),
            ],
          },
        },
      },
    });

    (globalThis as { Spicetify?: unknown }).Spicetify = {
      GraphQL: {
        Definitions: { searchSuggestions: { name: 'searchSuggestions' } },
        Request: request,
      },
    };

    const results = await searchTracks('track');
    expect(results).toHaveLength(8);
    expect(results[0]).toEqual({
      uri: 'spotify:track:0',
      title: 'Track 0',
      artist: 'Artist 0',
    });
  });

  it('falls back to searchModalResults when searchSuggestions fails at runtime', async () => {
    const primaryDef = { name: 'searchSuggestions' };
    const fallbackDef = { name: 'searchModalResults' };
    const request = vi.fn()
      .mockResolvedValueOnce({ errors: [{ message: 'PersistedQueryNotFound' }] })
      .mockResolvedValue({
        data: {
          searchV2: {
            topResultsV2: {
              itemsV2: [makeTrackResult('spotify:track:42', 'Bohemian Rhapsody', 'Queen')],
            },
          },
        },
      });

    (globalThis as { Spicetify?: unknown }).Spicetify = {
      GraphQL: {
        Definitions: {
          searchSuggestions: primaryDef,
          searchModalResults: fallbackDef,
        },
        Request: request,
      },
    };

    const first = await searchTracks('bohemian');
    expect(first).toEqual([
      { uri: 'spotify:track:42', title: 'Bohemian Rhapsody', artist: 'Queen' },
    ]);
    expect(request).toHaveBeenCalledTimes(2);
    expect(request.mock.calls[1][0]).toBe(fallbackDef);

    // Subsequent calls reuse the promoted fallback definition directly
    const second = await searchTracks('queen');
    expect(second).toHaveLength(1);
    expect(request).toHaveBeenCalledTimes(3);
    expect(request.mock.calls[2][0]).toBe(fallbackDef);
  });

  it('throws when all available search definitions fail', async () => {
    const request = vi.fn().mockRejectedValue(new Error('Network error'));

    (globalThis as { Spicetify?: unknown }).Spicetify = {
      GraphQL: {
        Definitions: { searchSuggestions: { name: 'searchSuggestions' } },
        Request: request,
      },
    };

    await expect(searchTracks('hello')).rejects.toThrow('Network error');
  });
});

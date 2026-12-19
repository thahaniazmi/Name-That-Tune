import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { matchesTrackMetadata, resetSearchCache, searchTracks } from './search';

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

describe('matchesTrackMetadata', () => {
  it('blocks lyric-only queries that do not match title or artist', () => {
    expect(matchesTrackMetadata('mama just killed a man', 'Bohemian Rhapsody', 'Queen')).toBe(false);
    expect(matchesTrackMetadata('is this the real life', 'Bohemian Rhapsody', 'Queen')).toBe(false);
    expect(matchesTrackMetadata('palms are sweaty', 'Lose Yourself', 'Eminem')).toBe(false);
    expect(matchesTrackMetadata('mom\'s spaghetti', 'Lose Yourself', 'Eminem')).toBe(false);
    expect(matchesTrackMetadata('we are no strangers to love', 'Never Gonna Give You Up', 'Rick Astley')).toBe(false);
    expect(matchesTrackMetadata('look at the stars look how they shine for you', 'Yellow', 'Coldplay')).toBe(false);
    expect(matchesTrackMetadata('coming out of my cage', 'Mr. Brightside', 'The Killers')).toBe(false);
    // Partial overlap (lyric contains the title word plus extra lyric words) must still be blocked
    expect(matchesTrackMetadata('hello from the other side', 'Hello', 'Adele')).toBe(false);
    expect(matchesTrackMetadata('cause baby you\'re a firework', 'Firework', 'Katy Perry')).toBe(false);
    expect(matchesTrackMetadata('i said ooh im blinded by the lights', 'Blinding Lights', 'The Weeknd')).toBe(false);
  });

  it('allows matching by song title, prefixes, and artist combinations', () => {
    expect(matchesTrackMetadata('bohemian', 'Bohemian Rhapsody', 'Queen')).toBe(true);
    expect(matchesTrackMetadata('bohem rhap', 'Bohemian Rhapsody', 'Queen')).toBe(true);
    expect(matchesTrackMetadata('queen bohemian', 'Bohemian Rhapsody', 'Queen')).toBe(true);
    expect(matchesTrackMetadata('hello adele', 'Hello', 'Adele')).toBe(true);
    expect(matchesTrackMetadata('never gonna give you up', 'Never Gonna Give You Up', 'Rick Astley')).toBe(true);
    expect(matchesTrackMetadata('Stay feat Justin Bieber', 'STAY (with Justin Bieber)', 'The Kid LAROI, Justin Bieber')).toBe(true);
  });

  it('handles accents, punctuation, apostrophes, ampersands, stylized $, and compact spacing', () => {
    expect(matchesTrackMetadata('deja vu', 'Déjà Vu', 'Olivia Rodrigo')).toBe(true);
    expect(matchesTrackMetadata('dont stop believin', 'Don\'t Stop Believin\'', 'Journey')).toBe(true);
    expect(matchesTrackMetadata('mr brightside', 'Mr. Brightside', 'The Killers')).toBe(true);
    expect(matchesTrackMetadata('simon and garfunkel', 'The Sound of Silence', 'Simon & Garfunkel')).toBe(true);
    expect(matchesTrackMetadata('asap rocky', 'Praise The Lord', 'A$AP Rocky')).toBe(true);
    expect(matchesTrackMetadata('acdc', 'Back In Black', 'AC/DC')).toBe(true);
    expect(matchesTrackMetadata('aha', 'Take on Me', 'a-ha')).toBe(true);
    expect(matchesTrackMetadata('bohemianrhapsody', 'Bohemian Rhapsody', 'Queen')).toBe(true);
  });

  it('tolerates minor typos on longer words without matching short unrelated words', () => {
    expect(matchesTrackMetadata('bohemain rhapsody', 'Bohemian Rhapsody', 'Queen')).toBe(true);
    expect(matchesTrackMetadata('halleluja', 'Hallelujah', 'Jeff Buckley')).toBe(true);
    expect(matchesTrackMetadata('the weekend', 'Blinding Lights', 'The Weeknd')).toBe(true);
    expect(matchesTrackMetadata('in', 'King', 'Years & Years')).toBe(false);
    expect(matchesTrackMetadata('mama', 'Make It Wit Chu', 'Queens of the Stone Age')).toBe(false);
  });

  it('supports non-space-delimited scripts while still rejecting non-matching lyrics', () => {
    expect(matchesTrackMetadata('七里', '七里香', '周杰倫')).toBe(true);
    expect(matchesTrackMetadata('駆ける', '夜に駆ける', 'YOASOBI')).toBe(true);
    expect(matchesTrackMetadata('방탄', 'BTS 방탄소년단 2', 'BTS')).toBe(true);
    expect(matchesTrackMetadata('沈むように', '夜に駆ける', 'YOASOBI')).toBe(false);
  });
});

describe('searchTracks', () => {
  it('returns empty results for queries shorter than 2 characters', async () => {
    expect(await searchTracks('')).toEqual([]);
    expect(await searchTracks(' a ')).toEqual([]);
  });

  it('filters non-tracks, unplayable tracks, lyric-only matches, duplicates, and caps at 8 results', async () => {
    const request = vi.fn().mockResolvedValue({
      data: {
        searchV2: {
          topResultsV2: {
            itemsV2: [
              { item: { __typename: 'AlbumResponseWrapper', data: {} } },
              makeTrackResult('spotify:track:unplayable', 'Track Unplayable', 'Artist', false),
              makeTrackResult('spotify:track:lyric-only', 'Bohemian Rhapsody', 'Queen'),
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
    expect(results.some((r) => r.uri === 'spotify:track:lyric-only')).toBe(false);
  });

  it('returns empty results when Spotify only returns lyric-matched tracks', async () => {
    const request = vi.fn().mockResolvedValue({
      data: {
        searchV2: {
          topResultsV2: {
            itemsV2: [
              makeTrackResult('spotify:track:1', 'Bohemian Rhapsody', 'Queen'),
              makeTrackResult('spotify:track:2', 'Lose Yourself', 'Eminem'),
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

    expect(await searchTracks('mama just killed a man')).toEqual([]);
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

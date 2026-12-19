export type TrackSuggestion = {
  uri: string;
  title: string;
  artist: string;
};

// How many suggestions the dropdown shows.
const MAX_SUGGESTIONS = 8;

// Deliberately much larger than MAX_SUGGESTIONS. itemsV2 is a mixed list --
// alongside tracks it carries autocomplete phrases, albums, and playlists, all
// of which we discard, and then we dedupe, drop unplayable tracks, and filter
// out lyric-only matches on top of that. A search for "superman" returns 30
// items of which only 14 are tracks, so asking for exactly MAX_SUGGESTIONS
// would often come back short. Lower this and the dropdown quietly gets stubby
// on queries that skew towards albums.
const REQUEST_LIMIT = 30;

const CONNECTOR_TOKENS = new Set(['feat', 'ft', 'featuring']);
const NON_SPACE_SCRIPT_RE =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}]/u;

const normalizeForSearch = (value: string) => value
  .toLowerCase()
  .replace(/&/g, ' and ')
  .replace(/(?<=\p{Letter})\$|\$(?=\p{Letter})/gu, 's')
  .normalize('NFKD')
  .replace(/\p{Mark}/gu, '')
  .normalize('NFKC')
  .replace(/['’`]/g, '');

const tokenizeForSearch = (value: string) => normalizeForSearch(value)
  .split(/[^\p{Letter}\p{Number}]+/u)
  .filter(Boolean);

const compactSuffixes = (tokens: string[]) => tokens.map((_, index) =>
  tokens.slice(index).join(''),
);

/**
 * Checks whether two strings are within a single Damerau-Levenshtein edit
 * (one insertion, deletion, substitution, or adjacent transposition).
 */
const isWithinOneEdit = (a: string, b: string): boolean => {
  if (a === b) {
    return true;
  }

  const lenDiff = Math.abs(a.length - b.length);
  if (lenDiff > 1) {
    return false;
  }

  if (a.length === b.length) {
    let i = 0;
    while (i < a.length && a[i] === b[i]) {
      i++;
    }
    if (a.slice(i + 1) === b.slice(i + 1)) {
      return true;
    }
    return (
      i + 1 < a.length
      && a[i] === b[i + 1]
      && a[i + 1] === b[i]
      && a.slice(i + 2) === b.slice(i + 2)
    );
  }

  const shorter = a.length < b.length ? a : b;
  const longer = a.length < b.length ? b : a;
  let i = 0;
  while (i < shorter.length && shorter[i] === longer[i]) {
    i++;
  }
  return shorter.slice(i) === longer.slice(i + 1);
};

const tokenMatchesTarget = (
  queryToken: string,
  targetTokens: string[],
  targetCompacts: string[],
): boolean => {
  if (NON_SPACE_SCRIPT_RE.test(queryToken)) {
    return targetCompacts.some((compact) => compact.includes(queryToken));
  }

  if (targetTokens.some((token) => token.startsWith(queryToken))) {
    return true;
  }

  if (
    queryToken.length >= 3
    && targetCompacts.some((compact) => compact.startsWith(queryToken))
  ) {
    return true;
  }

  if (queryToken.length >= 5) {
    return targetTokens.some((token) => {
      if (isWithinOneEdit(queryToken, token)) {
        return true;
      }
      if (queryToken.length >= 6 && token.length > queryToken.length) {
        return isWithinOneEdit(queryToken, token.slice(0, queryToken.length));
      }
      return false;
    });
  }

  return false;
};

/**
 * Verifies that a Spotify search result actually matches the query by song
 * title or artist metadata rather than by lyrics. Every non-connector query
 * term must match the track's title or artist.
 */
export const matchesTrackMetadata = (
  query: string,
  title: string,
  artist: string,
): boolean => {
  const rawQueryTokens = tokenizeForSearch(query);
  if (rawQueryTokens.length === 0) {
    return false;
  }

  const filteredQueryTokens = rawQueryTokens.filter(
    (token) => !CONNECTOR_TOKENS.has(token),
  );
  const queryTokens = filteredQueryTokens.length > 0
    ? filteredQueryTokens
    : rawQueryTokens;

  const titleTokens = tokenizeForSearch(title);
  const artistTokens = tokenizeForSearch(artist);
  const targetTokens = [...titleTokens, ...artistTokens];
  if (targetTokens.length === 0) {
    return false;
  }

  const targetCompacts = [
    ...compactSuffixes(titleTokens),
    ...compactSuffixes(artistTokens),
  ];

  return queryTokens.every((token) =>
    tokenMatchesTarget(token, targetTokens, targetCompacts),
  );
};

type SearchArtist = {
  profile?: {
    name?: string;
  };
};

type SearchTrack = {
  __typename?: string;
  uri?: string;
  name?: string;
  artists?: {
    items?: SearchArtist[];
  };
  playability?: {
    playable?: boolean;
  };
};

type SearchResultItem = {
  item?: {
    __typename?: string;
    data?: SearchTrack;
  };
};

type SearchSuggestionsResponse = {
  data?: {
    searchV2?: {
      topResultsV2?: {
        itemsV2?: SearchResultItem[];
      };
    };
  };
  errors?: unknown[];
};

// Spotify's GraphQL definitions are private, undocumented, and get renamed or
// dropped between client releases, so fall back through the operations we know
// of. Both are persisted queries, so the variables have to match exactly what
// the server expects for that operation -- hence a builder per entry rather
// than one shared variable object.
//
// Verified against Spotify 1.2.94.583 over the CEF debugger. Both return
// data.searchV2.topResultsV2.itemsV2, and both give us uri, name, and
// artists.items[].profile.name on a Track. searchModalResults does not select
// playability, so on that path unplayable tracks are not filtered out.
const SEARCH_DEFINITIONS = [
  {
    // What the desktop client's own search box uses.
    name: 'searchSuggestions',
    variables: (query: string) => ({
      query,
      limit: REQUEST_LIMIT,
      numberOfTopResults: REQUEST_LIMIT,
      offset: 0,
      includeAuthors: true,
      includeAlbumPreReleases: true,
      includeEpisodeContentRatingsV2: true,
    }),
  },
  {
    // Backs the quick-search modal. Note it takes searchTerm, not query.
    name: 'searchModalResults',
    variables: (query: string) => ({
      searchTerm: query,
      limit: REQUEST_LIMIT,
      numberOfTopResults: REQUEST_LIMIT,
      offset: 0,
      includeAudiobooks: true,
      includeAuthors: true,
      includePreRelease: true,
      includeArtistHasConcertsField: false,
    }),
  },
];

type SearchDefinition = (typeof SEARCH_DEFINITIONS)[number];

type ResolvedSearch = {
  definition: unknown;
  entry: SearchDefinition;
};

let resolved: ResolvedSearch | undefined;
let missingDefinitionLogged = false;

/** Reset cached GraphQL definition lookup (useful in tests). */
export const resetSearchCache = () => {
  resolved = undefined;
  missingDefinitionLogged = false;
};

// Resolved lazily rather than at module scope, since the definitions are only
// populated once Spotify's own bundle has loaded. A failed lookup is retried on
// the next keystroke, but only complains the once.
const getAvailableSearchDefinitions = (): ResolvedSearch[] => {
  const definitions = Spicetify.GraphQL?.Definitions ?? {};
  const available: ResolvedSearch[] = [];

  if (resolved) {
    available.push(resolved);
  }

  for (const entry of SEARCH_DEFINITIONS) {
    if (resolved?.entry.name === entry.name) {
      continue;
    }

    const definition = definitions[entry.name];
    if (definition) {
      available.push({ definition, entry });
    }
  }

  if (available.length === 0 && !missingDefinitionLogged) {
    missingDefinitionLogged = true;
    console.error(
      'Song suggestions are unavailable: Spotify exposes none of the search '
      + `definitions we know about (${SEARCH_DEFINITIONS.map((d) => d.name).join(', ')}).`,
    );
  }

  return available;
};

export const searchTracks = async (
  query: string,
): Promise<TrackSuggestion[]> => {
  const trimmedQuery = query.trim();

  if (trimmedQuery.length < 2) {
    return [];
  }

  const candidates = getAvailableSearchDefinitions();

  if (candidates.length === 0) {
    return [];
  }

  let response: SearchSuggestionsResponse | undefined;
  let lastError: unknown;

  for (const search of candidates) {
    try {
      const candidateResponse = await Spicetify.GraphQL.Request(
        search.definition,
        search.entry.variables(trimmedQuery),
      ) as SearchSuggestionsResponse | undefined;

      if (candidateResponse?.errors?.length) {
        throw new Error('Spotify returned an error while searching');
      }

      resolved = search;
      response = candidateResponse;
      break;
    } catch (error) {
      lastError = error;
      if (resolved?.entry.name === search.entry.name) {
        resolved = undefined;
      }
    }
  }

  if (!response) {
    throw lastError instanceof Error
      ? lastError
      : new Error('Spotify returned an error while searching');
  }

  const results =
    response.data?.searchV2?.topResultsV2?.itemsV2 ?? [];

  const suggestions: TrackSuggestion[] = [];
  const seenUris = new Set<string>();

  for (const result of results) {
    if (result.item?.__typename !== 'TrackResponseWrapper') {
      continue;
    }

    const track = result.item.data;

    if (
      track?.__typename !== 'Track'
      || !track.uri?.startsWith('spotify:track:')
      || !track.name
      || track.playability?.playable === false
      || seenUris.has(track.uri)
    ) {
      continue;
    }

    const artist = (track.artists?.items ?? [])
      .map((item) => item.profile?.name)
      .filter((name): name is string => Boolean(name))
      .join(', ');

    if (!matchesTrackMetadata(trimmedQuery, track.name, artist)) {
      continue;
    }

    seenUris.add(track.uri);

    suggestions.push({
      uri: track.uri,
      title: track.name,
      artist,
    });

    if (suggestions.length === MAX_SUGGESTIONS) {
      break;
    }
  }

  return suggestions;
};

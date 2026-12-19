export type TrackSuggestion = {
  uri: string;
  title: string;
  artist: string;
};

// How many suggestions the dropdown shows.
const MAX_SUGGESTIONS = 8;

// Deliberately much larger than MAX_SUGGESTIONS. itemsV2 is a mixed list --
// alongside tracks it carries autocomplete phrases, albums, and playlists, all
// of which we discard, and then we dedupe and drop unplayable tracks on top of
// that. A search for "superman" returns 30 items of which only 14 are tracks,
// so asking for exactly MAX_SUGGESTIONS would often come back short. Lower this
// and the dropdown quietly gets stubby on queries that skew towards albums.
const REQUEST_LIMIT = 30;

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

    seenUris.add(track.uri);

    const artist = (track.artists?.items ?? [])
      .map((item) => item.profile?.name)
      .filter((name): name is string => Boolean(name))
      .join(', ');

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

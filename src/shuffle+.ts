/* eslint-disable */
/// <reference path="./types/spicetify.d.ts" />
/* eslint-enable */

// Adapted from the Shuffle+ extension in spicetify/cli:
// https://github.com/spicetify/cli/blob/main/Extensions/shuffle+.js
//
// Last synced with upstream e95f802 (2026-07-04). To see what has changed since:
//   git remote add spicetify https://github.com/spicetify/cli.git
//   git fetch spicetify --filter=blob:none
//   git log e95f802..spicetify/main -- 'Extensions/shuffle+.js'
//
// Intentional divergences from upstream: no CONFIG/settings UI or playbar
// button, artists use singles and EPs only, and the artist GraphQL queries are
// read live from Spicetify.GraphQL.Definitions where possible rather than always
// pinned to hardcoded sha256 hashes.

// Spotify defines this query in its lazily loaded artist page chunk
// (xpui-routes-artist.js), so it is missing from Spicetify.GraphQL.Definitions
// until the user has opened an artist page. Without a fallback, starting a game
// from an artist anywhere else fails. Hash taken from Spotify 1.3.14.
const ARTIST_DISCOGRAPHY_FALLBACK = {
  name: 'queryArtistDiscographyAll',
  operation: 'query',
  sha256Hash: '5e07d323febb57b4a56a42abbf781490e58764aa45feb6e3dc0591564fc56599',
  value: null,
};

// How many album or playlist requests to have in flight at once. Artists and
// folders need one per release or playlist, which is slow one after another.
const MAX_PARALLEL_REQUESTS = 6;

/** Run a task per item, a few at a time, skipping (and logging) any that fail. */
async function mapInParallel<T, R>(items: T[], task: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[][] = items.map(() => []);
  let nextIndex = 0;

  const worker = async () => {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      try {
        results[index] = [await task(items[index])];
      } catch (error) {
        console.error(items[index], error);
      }
    }
  };

  await Promise.all(Array.from({ length: MAX_PARALLEL_REQUESTS }, worker));
  return results.flat() as R[];
}

// Songs from the current source that have not been played yet
const unplayedUris = new Set<string>();

export const markPlayed = (uri: string) => {
  unplayedUris.delete(uri);
};

/**
 * Whether the next song would be one the source has not given us yet. Past the
 * end of our list, Spotify carries on with autoplay suggestions, or with
 * whatever was playing before the game. The latter look just like our own
 * tracks in the queue, so check against what we actually queued.
 */
export const hasUnplayedNext = () => {
  const next = Spicetify.Platform.PlayerAPI?._queue?._queue?.nextTracks?.[0];
  return unplayedUris.has(next?.contextTrack?.uri);
};

// Taking in a new queue usually needs about 150ms
const QUEUE_TIMEOUT_MS = 1000;

/**
 * Spotify's setQueue resolves before the new queue takes effect, and skipping in
 * between plays a song from the old one. Wait until our first song is up next.
 */
async function waitForQueue(firstUri) {
  const deadline = Date.now() + QUEUE_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const next = Spicetify.Platform.PlayerAPI._queue._queue?.nextTracks?.[0];
    if (next?.contextTrack?.uri === firstUri) return;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
}

export async function Queue(list, context = null): Promise<true | 'same-track'> {
  const playable = [...new Set(list.filter(track => track))];
  const count = playable.length;

  if (count === 0) throw 'No playable songs were found';

  const currentUri = Spicetify.Player.data?.item?.uri;
  if (currentUri && count > 1 && playable[0] === currentUri) {
    // Avoid picking the currently playing track first, otherwise Spotify
    // may not emit a `songchange` event when advancing.
    const swapIndex = playable.findIndex(uri => uri !== currentUri);
    if (swapIndex > 0) {
      [playable[0], playable[swapIndex]] = [playable[swapIndex], playable[0]];
    }
  }

  // Delimits the end of our list, as Spotify may add new context tracks to the queue
  const queueList = [...playable, 'spotify:delimiter'];

  const queueApi = Spicetify.Platform.PlayerAPI?._queue;
  if (!queueApi?._queue || !queueApi?._client) {
    throw 'Unable to access Spotify player queue';
  }
  const { _queue, _client } = queueApi;
  const { prevTracks, queueRevision } = _queue;

  // Format tracks with default values
  const nextTracks = queueList.map(uri => ({
    contextTrack: {
      uri,
      uid: '',
      metadata: {
        is_queued: 'false',
      },
    },
    removed: [],
    blocked: [],
    provider: 'context',
  }));

  // Lowest level setQueue method from vendor~xpui.js
  await _client.setQueue({
    nextTracks,
    prevTracks,
    queueRevision,
  });

  unplayedUris.clear();
  playable.forEach(uri => unplayedUris.add(uri as string));

  await waitForQueue(playable[0]);

  if (context) {
    const sessionId = Spicetify.Platform.PlayerAPI.getState?.()?.sessionId;
    if (sessionId) {
      Spicetify.Platform.PlayerAPI.updateContext(sessionId, { uri: context, url: 'context://' + context });
    }
  }

  if (count === 1 && currentUri && playable[0] === currentUri) {
    Spicetify.showNotification(`Shuffled ${count} Song`);
    return 'same-track';
  }

  Spicetify.Player.next();

  Spicetify.showNotification(`Shuffled ${count} ${count === 1 ? 'Song' : 'Songs'}`);
  return true;
}

export function shuffle(array) {
  const shuffled = array.filter(track => track).slice();
  let counter = shuffled.length;
  if (counter <= 1) return shuffled;

  // While there are elements in the array
  while (counter > 0) {
    // Pick a random index
    const index = Math.floor(Math.random() * counter);

    // Decrease counter by 1
    counter--;

    // And swap the last element with it
    const temp = shuffled[counter];
    shuffled[counter] = shuffled[index];
    shuffled[index] = temp;
  }
  return shuffled;
}

async function fetchPlaylistTracks(uri) {
  // getContents is paged - without an explicit limit you only get the first page
  const response = await Spicetify.Platform.PlaylistAPI.getContents(`spotify:playlist:${uri}`, {
    limit: 9999999,
  });

  return (response?.items ?? [])
    .filter(track => track?.isPlayable && track?.uri?.startsWith('spotify:track:'))
    .map(track => track.uri);
}

async function fetchAlbumTracks(uri, includeMetadata = false) {
  const { queryAlbumTracks } = Spicetify.GraphQL.Definitions;
  // Limit 100 since GraphQL has a resource limit
  const { data, errors } = await Spicetify.GraphQL.Request(queryAlbumTracks, { uri, offset: 0, limit: 100 });

  if (errors) throw errors[0].message;
  if (data?.albumUnion?.playability?.playable === false) throw 'Album is not playable';

  return (data?.albumUnion?.tracksV2?.items ?? data?.albumUnion?.tracks?.items ?? [])
    .filter(({ track }) => track?.playability?.playable)
    .map(({ track }) => (includeMetadata ? track : track.uri));
}

async function scanForTracksFromAlbums(res, artistName) {
  const albums = await mapInParallel(res, (album: { uri: string }) => fetchAlbumTracks(album.uri, true));

  // Compilations and collaborations include songs by other people, so keep only
  // the ones this artist is credited on
  return albums
    .flat()
    .filter(track => track.artists.items.some(artist => artist.profile.name === artistName))
    .map(track => track.uri);
}

async function fetchArtistTracks(uri) {
  const { queryArtistDiscographyAll, queryArtistOverview } = Spicetify.GraphQL.Definitions;

  const discography = await Spicetify.GraphQL.Request(queryArtistDiscographyAll ?? ARTIST_DISCOGRAPHY_FALLBACK, {
    uri,
    offset: 0,
    // Limit 100 since GraphQL has resource limit
    limit: 100,
  });
  if (discography.errors) throw discography.errors[0].message;

  const overview = await Spicetify.GraphQL.Request(queryArtistOverview, {
    uri,
    locale: Spicetify.Locale.getLocale(),
    includePrerelease: false,
  });
  if (overview.errors) throw overview.errors[0].message;

  const artistName = overview.data?.artistUnion?.profile?.name;
  const releases = (discography.data?.artistUnion?.discography?.all?.items ?? [])
    .map(({ releases }) => releases?.items ?? [])
    .flat();

  const artistAlbums = releases.filter(album => album.type === 'ALBUM');
  const artistSingles = releases.filter(album => album.type === 'SINGLE' || album.type === 'EP');

  if (artistAlbums.length === 0 && artistSingles.length === 0) throw 'Artist has no releases';

  // Prefer singles/EPs, but fall back to albums for artists without any singles.
  const allArtistSinglesTracks = artistSingles.length > 0
    ? await scanForTracksFromAlbums(artistSingles, artistName)
    : [];

  if (allArtistSinglesTracks.length > 0) {
    return allArtistSinglesTracks;
  }

  return await scanForTracksFromAlbums(artistAlbums, artistName);
}

async function fetchLocalTracks() {
  const res = await Spicetify.Platform.LocalFilesAPI.getTracks();

  return (res ?? []).map(track => track.uri);
}

async function fetchLikedTracks() {
  const res = await Spicetify.Platform.LibraryAPI.getTracks({ limit: 9999999 });

  return (res?.items ?? []).filter(track => track?.isPlayable).map(track => track.uri);
}

async function fetchCollection(uriObj) {
  const { Type } = Spicetify.URI;
  const { category, type } = uriObj;
  const { pathname } = Spicetify.Platform.History.location;

  switch (type) {
  case Type.TRACK:
  case Type.LOCAL_TRACK:
    switch (pathname) {
    case '/collection/tracks':
      return await fetchLikedTracks();
    case '/collection/local-files':
      return await fetchLocalTracks();
    }
    break;
  case Type.COLLECTION:
    switch (category) {
    case 'tracks':
      return await fetchLikedTracks();
    case 'local-files':
      return await fetchLocalTracks();
    }
  }
}

function searchFolder(rows, uri) {
  for (const r of rows) {
    if (r.type !== 'folder' || !r.items) continue;

    if (r.uri === uri) return r;

    const found = searchFolder(r.items, uri);
    if (found) return found;
  }
}

async function fetchFolderTracks(uri) {
  const res = await Spicetify.Platform.RootlistAPI.getContents();

  const requestFolder = searchFolder(res.items, uri);
  if (!requestFolder) throw 'Cannot find folder';

  const playlistUris: string[] = [];
  function collectPlaylists(folder) {
    for (const i of folder.items ?? []) {
      if (i.type === 'playlist') playlistUris.push(i.uri);
      else if (i.type === 'folder') collectPlaylists(i);
    }
  }

  collectPlaylists(requestFolder);

  const playlists = await mapInParallel(playlistUris, (playlistUri) => {
    const uriObj = Spicetify.URI.fromString(playlistUri);
    return fetchPlaylistTracks((uriObj as { _base62Id?: string })._base62Id ?? uriObj.id);
  });

  return playlists.flat();
}

async function fetchShows(uri) {
  const res = await Spicetify.CosmosAsync.get(`sp://core-show/v1/shows/${uri}?responseFormat=protobufJson`);
  return res.items.filter(track => track.episodePlayState.isPlayable).map(track => track.episodeMetadata.link);
}

export async function fetchAndPlay(rawUri, signal?: AbortSignal) {
  const { Type } = Spicetify.URI;
  let list,
    context,
    type,
    uri;

  try {
    if (typeof rawUri === 'object') {
      list = rawUri;
      context = null;
    } else {
      const uriObj = Spicetify.URI.fromString(rawUri);
      type = uriObj.type;
      uri = (uriObj as { _base62Id?: string })._base62Id ?? uriObj.id;

      switch (type) {
      case Type.PLAYLIST:
      case Type.PLAYLIST_V2:
        list = await fetchPlaylistTracks(uri);
        break;
      case Type.ALBUM:
        list = await fetchAlbumTracks(rawUri);
        break;
      case Type.ARTIST + '':
        list = await fetchArtistTracks(rawUri);
        break;
      case Type.TRACK:
      case Type.LOCAL_TRACK:
      case Type.COLLECTION:
        list = await fetchCollection(uriObj);
        break;
      case Type.FOLDER:
        list = await fetchFolderTracks(rawUri);
        break;
      case Type.SHOW:
        list = await fetchShows(uri);
        break;
      }

      // The player left or started another round while this was loading, so do
      // not take over whatever they are listening to now
      if (signal?.aborted) {
        return false;
      }

      if (!list?.length) {
        Spicetify.showNotification('Nothing to play', true);
        return false;
      }

      context = rawUri;
      if (type === 'folder' || type === 'collection' || type === 'local') {
        context = null;
      }
    }

    return await Queue(shuffle(list), context);
  } catch (error) {
    console.error(error);
    if (!signal?.aborted) {
      Spicetify.showNotification(String(error), true);
    }
    return false;
  }
}

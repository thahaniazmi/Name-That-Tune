import { toggleIsGuessing } from '../logic';

import { t } from 'i18next';

import initI18n from '../i18n';

(async () => {
  while (
    typeof Spicetify === 'undefined' ||
    !(
      Spicetify?.Platform &&
      Spicetify?.ContextMenu &&
      Spicetify?.URI &&
      Spicetify?.Locale &&
      Spicetify?.showNotification
    )
  ) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  // Only after the poll above — initI18n reads Spicetify.Locale.
  initI18n();

  const syncBodyClasses = (pathname: string) => {
    const normalizedPath = pathname.replace(/\/+$/, '');
    const onApp = normalizedPath === '/name-that-tune'
      || normalizedPath.startsWith('/name-that-tune/');
    const onStats = normalizedPath === '/name-that-tune/stats';

    // Add class to body to indicate that the app is open
    document.body.classList.toggle('name-that-tune', onApp);

    // Hide now-playing info on the game route, but keep controls visible on Stats
    toggleIsGuessing(onApp && !onStats);
  };

  // Sync initial route in case Spotify booted directly onto the app
  if (Spicetify.Platform.History?.location?.pathname) {
    syncBodyClasses(Spicetify.Platform.History.location.pathname);
  }

  // Show/hide the now playing info on navigation
  Spicetify.Platform.History.listen((data) => {
    syncBodyClasses(data.pathname);
  });

  function sendToApp(URIs: string[]) {
    Spicetify.showNotification(t('sendingURIs', { count: URIs.length }));

    Spicetify.Platform.History.push({
      pathname: '/name-that-tune',
      // Pushing an identical location is a no-op, so without something unique
      // here you can't start a new game while already on the game page
      search: `?t=${Date.now()}`,
      state: {
        URIs,
      },
    });
  }

  function shouldDisplayContextMenu(URIs: string[]) {
    if (!URIs?.length) {
      return false;
    }

    try {
      if (URIs.length === 1) {
        const uriObj = Spicetify.URI.fromString(URIs[0]);
        switch (uriObj?.type) {
        case Spicetify.URI.Type.PLAYLIST:
        case Spicetify.URI.Type.PLAYLIST_V2:
        case Spicetify.URI.Type.FOLDER:
        case Spicetify.URI.Type.ALBUM:
        case Spicetify.URI.Type.COLLECTION:
        case Spicetify.URI.Type.ARTIST:
          return true;
        }
        return false;
      }

      // User selects multiple tracks in a list.
      return URIs.every((uri) => {
        const type = Spicetify.URI.fromString(uri)?.type;
        return type === Spicetify.URI.Type.TRACK
          || type === Spicetify.URI.Type.LOCAL_TRACK;
      });
    } catch {
      return false;
    }
  }

  const contextMenuItem = new Spicetify.ContextMenu.Item(
    t('menuEntry'),
    sendToApp,
    shouldDisplayContextMenu,
    'gamepad',
  );

  contextMenuItem.register();
})();

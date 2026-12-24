import React from 'react';

import { t } from 'i18next';

import initI18n from './i18n';
import { toggleIsGuessing } from './logic';

import Game from './pages/Game';
import Stats from './pages/Stats';

import './css/app.global.scss';

// Safe at module scope: the app bundle is only loaded once the user navigates
// to it, by which point Spicetify.Locale exists.
initI18n();

type HistoryLocation = {
  pathname: string;
  search?: string;
  key?: string;
  state?: { URIs?: string[] };
};

class App extends React.Component<Record<string, never>, { location: HistoryLocation }> {
  state: { location: HistoryLocation } = {
    location: Spicetify.Platform.History.location,
  };

  unlisten?: () => void;

  // Spotify's router doesn't necessarily re-render us on its own, so listen
  // ourselves to make sure relaunching the game picks up the new URIs
  componentDidMount() {
    document.body.classList.add('name-that-tune');
    this.unlisten = Spicetify.Platform.History.listen((location: HistoryLocation) => {
      this.setState({ location });
    });
  }

  componentWillUnmount() {
    this.unlisten?.();
    document.body.classList.remove('name-that-tune');
    toggleIsGuessing(false);
  }

  render() {
    const { location } = this.state;
    const normalizedPath = location.pathname.replace(/\/+$/, '');
    // If page state set to stats, render it
    if (normalizedPath === '/name-that-tune/stats') {
      return <Stats URIs={location.state?.URIs} t={t} />;
    } // Otherwise, render the main Game
    else {
      // Keyed on the history entry so that relaunching from the game page
      // remounts with the new URIs rather than reusing the running game
      const gameKey = location.key ?? `${location.pathname}${location.search ?? ''}`;
      return <Game key={gameKey} URIs={location.state?.URIs} t={t} />;
    }
  }
}

export default App;

export default class AudioManager {
  startSeconds = 0;
  durationSeconds = 1;
  debouncing = 0;
  readonly DEBOUNCE_TIME = 150;

  listener = (event: Event | undefined) => {
    if (!this.durationSeconds || !event) {
      return;
    }

    if (
      typeof Spicetify.Player.isPlaying === 'function'
      && !Spicetify.Player.isPlaying()
    ) {
      return;
    }

    const now = event.timeStamp || Date.now();
    if (
      this.debouncing
      && now >= this.debouncing
      && now - this.debouncing < this.DEBOUNCE_TIME
    ) {
      return;
    }

    const songLengthMillis = Spicetify.Player.getDuration();
    if (!songLengthMillis) {
      return;
    }

    // Stop just before the track boundary so Spotify cannot automatically
    // advance and expose the next answer when the requested clue is longer
    // than a particularly short song.
    const latestSafeEnd = Math.max(0, songLengthMillis - 250);
    const requestedEnd = (
      this.startSeconds + this.durationSeconds
    ) * 1000;
    const effectiveEnd = Math.min(requestedEnd, latestSafeEnd);

    if (Spicetify.Player.getProgress() >= effectiveEnd) {
      // Only debounce after an actual stop/seek so normal progress ticks never
      // suppress the tick that crosses the clip boundary.
      this.debouncing = now;
      Spicetify.Player.pause();
      Spicetify.Player.seek(this.startSeconds * 1000);
    }
  };

  setWindow(startSeconds: number, durationSeconds: number) {
    this.startSeconds = Math.max(0, startSeconds);
    this.durationSeconds = Math.max(0, durationSeconds);
    this.debouncing = 0;
  }

  clearWindow() {
    this.startSeconds = 0;
    this.durationSeconds = 0;
    this.debouncing = 0;
  }

  listen() {
    Spicetify.Player.addEventListener('onprogress', this.listener);
  }

  unlisten() {
    Spicetify.Player.removeEventListener('onprogress', this.listener);
  }

  play() {
    this.debouncing = 0;
    Spicetify.Player.pause();
    Spicetify.Player.seek(this.startSeconds * 1000);
    Spicetify.Player.play();
  }

  reveal() {
    this.clearWindow();
    Spicetify.Player.seek(0);
    Spicetify.Player.play();
  }

  stop() {
    Spicetify.Player.pause();
  }
}

import { afterEach, describe, expect, it, vi } from 'vitest';

import AudioManager from './AudioManager';

afterEach(() => {
  vi.restoreAllMocks();
  delete (globalThis as { Spicetify?: unknown }).Spicetify;
});

const mockPlayer = (options: {
  duration?: number;
  progress?: number;
  playing?: boolean;
}) => {
  const pause = vi.fn();
  const seek = vi.fn();
  const play = vi.fn();
  let currentProgress = options.progress ?? 0;
  let playing = options.playing ?? true;

  (globalThis as { Spicetify?: unknown }).Spicetify = {
    Player: {
      getDuration: () => options.duration ?? 180_000,
      getProgress: () => currentProgress,
      isPlaying: () => playing,
      pause,
      seek,
      play,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    },
  };

  return {
    pause,
    seek,
    play,
    setProgress: (ms: number) => {
      currentProgress = ms;
    },
    setPlaying: (state: boolean) => {
      playing = state;
    },
  };
};

describe('AudioManager', () => {
  it('stops right at the clip boundary even immediately after a normal progress tick', () => {
    const player = mockPlayer({ duration: 180_000, progress: 950 });
    const manager = new AudioManager();
    manager.setWindow(0, 1);

    manager.listener({ timeStamp: 1000 } as Event);
    expect(player.pause).not.toHaveBeenCalled();

    // 50ms later (< DEBOUNCE_TIME), crossing 1000ms must still pause immediately
    player.setProgress(1000);
    manager.listener({ timeStamp: 1050 } as Event);
    expect(player.pause).toHaveBeenCalledTimes(1);
    expect(player.seek).toHaveBeenCalledWith(0);
  });

  it('debounces duplicate boundary triggers right after pausing', () => {
    const player = mockPlayer({ duration: 180_000, progress: 1000 });
    const manager = new AudioManager();
    manager.setWindow(0, 1);

    manager.listener({ timeStamp: 1000 } as Event);
    manager.listener({ timeStamp: 1050 } as Event);

    expect(player.pause).toHaveBeenCalledTimes(1);
    expect(player.seek).toHaveBeenCalledTimes(1);
  });

  it('stops 250ms before the end of a short track', () => {
    const player = mockPlayer({ duration: 3000, progress: 2750 });
    const manager = new AudioManager();
    manager.setWindow(0, 16);

    manager.listener({ timeStamp: 1000 } as Event);
    expect(player.pause).toHaveBeenCalledTimes(1);
    expect(player.seek).toHaveBeenCalledWith(0);
  });

  it('seeks back to startSeconds in random-spot mode', () => {
    const player = mockPlayer({ duration: 180_000, progress: 47_000 });
    const manager = new AudioManager();
    manager.setWindow(45, 2);

    manager.listener({ timeStamp: 1000 } as Event);
    expect(player.pause).toHaveBeenCalledTimes(1);
    expect(player.seek).toHaveBeenCalledWith(45_000);
  });

  it('ignores progress events while paused or after reveal()', () => {
    const player = mockPlayer({ duration: 180_000, progress: 5000, playing: false });
    const manager = new AudioManager();
    manager.setWindow(0, 1);

    manager.listener({ timeStamp: 1000 } as Event);
    expect(player.pause).not.toHaveBeenCalled();

    player.setPlaying(true);
    manager.reveal();
    manager.listener({ timeStamp: 2000 } as Event);
    expect(player.pause).not.toHaveBeenCalled();
    expect(player.play).toHaveBeenCalledTimes(1);
    expect(player.seek).toHaveBeenCalledWith(0);
  });
});

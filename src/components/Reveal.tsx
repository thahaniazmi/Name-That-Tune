import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import styles from '../css/name-that-tune.module.scss';
import { GameMode, RoundTrack } from '../round';
import { generateShareText } from '../share';

async function copyToClipboard(text: string): Promise<boolean> {
  const spicetifyCopy = typeof Spicetify !== 'undefined'
    ? (Spicetify.Platform as {
      ClipboardAPI?: { copy?: (value: string) => Promise<void> | void };
    } | undefined)?.ClipboardAPI?.copy
    : undefined;

  if (spicetifyCopy) {
    try {
      await spicetifyCopy(text);
      return true;
    } catch {
      // Fall through to standard Clipboard API
    }
  }

  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);

  try {
    textarea.select();
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}

/**
 * Shown once a round ends, win or lose. Displays song details, artwork,
 * and allows copying a Wordle/Heardle style emoji scorecard.
 */
const Reveal = (props: {
  won: boolean;
  attempts: number;
  track: RoundTrack;
  guesses?: (string | null)[];
  mode?: GameMode;
}) => {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => {
    if (copyTimeoutRef.current) {
      clearTimeout(copyTimeoutRef.current);
    }
  }, []);

  const verdictClasses = [styles.revealVerdict];
  if (!props.won) {
    verdictClasses.push(styles.revealVerdictLost);
  }

  const handleCopyScore = async () => {
    const mode = props.mode ?? 'intro';
    const shareText = generateShareText({
      won: props.won,
      guesses: props.guesses ?? [],
      trackTitle: props.track.title,
      mode,
      appName: t('appName'),
      modeLabel: t(mode === 'random' ? 'mode.random' : 'mode.intro'),
    });

    const didCopy = await copyToClipboard(shareText);
    if (!didCopy) {
      return;
    }

    setCopied(true);
    if (copyTimeoutRef.current) {
      clearTimeout(copyTimeoutRef.current);
    }
    copyTimeoutRef.current = setTimeout(() => {
      setCopied(false);
      copyTimeoutRef.current = undefined;
    }, 2500);
  };

  const verdictText = props.won
    ? t('reveal.wonIn', { count: props.attempts })
    : props.attempts === 0
      ? t('reveal.gaveUp')
      : t('reveal.gaveUpAfter', { count: props.attempts });

  return (
    <div className={styles.reveal} aria-live={'polite'}>
      {props.track.artwork ? (
        <img className={styles.revealArt} src={props.track.artwork} alt={''} />
      ) : null}

      <p className={verdictClasses.join(' ')}>
        {verdictText}
      </p>

      <h2 className={styles.revealTitle}>{props.track.title}</h2>

      {props.track.artists ? (
        <p className={styles.revealArtist}>{props.track.artists}</p>
      ) : null}

      {!props.won ? (
        <p className={styles.revealMeta}>{t('reveal.playingInFull')}</p>
      ) : null}

      {props.guesses && props.guesses.length > 0 && (
        <button
          type="button"
          className={styles.shareScoreButton}
          onClick={handleCopyScore}
        >
          {copied ? t('reveal.scoreCopied') : t('reveal.shareScore')}
        </button>
      )}
    </div>
  );
};

export default Reveal;

import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import styles from '../css/name-that-tune.module.scss';
import { RoundTrack } from '../round';
import { generateShareText } from '../share';

/**
 * Shown once a round ends, win or lose. Displays song details, artwork,
 * and allows copying a Wordle/Heardle style emoji scorecard.
 */
const Reveal = (props: {
  won: boolean;
  attempts: number;
  track: RoundTrack;
  guesses?: (string | null)[];
  mode?: 'intro' | 'random';
}) => {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  const verdictClasses = [styles.revealVerdict];
  if (!props.won) {
    verdictClasses.push(styles.revealVerdictLost);
  }

  const handleCopyScore = async () => {
    try {
      const shareText = generateShareText({
        won: props.won,
        guesses: props.guesses ?? [],
        trackTitle: props.track.title,
        mode: props.mode ?? 'intro',
      });

      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = shareText;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }

      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback silently if clipboard is restricted
    }
  };

  return (
    <div className={styles.reveal} aria-live={'polite'}>
      {props.track.artwork ? (
        <img className={styles.revealArt} src={props.track.artwork} alt={''} />
      ) : null}

      <p className={verdictClasses.join(' ')}>
        {props.won
          ? t('reveal.wonIn', { count: props.attempts })
          : t('reveal.gaveUpAfter', { count: props.attempts })}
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
          {copied ? '✓ Score Copied to Clipboard!' : '📋 Share Score'}
        </button>
      )}
    </div>
  );
};

export default Reveal;

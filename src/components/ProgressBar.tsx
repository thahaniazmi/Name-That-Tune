import React from 'react';
import { useTranslation } from 'react-i18next';

import styles from '../css/name-that-tune.module.scss';
import { ROUND_TIMES, stageToTime } from '../round';

export interface ProgressBarProps {
  currentStage: number;
  guesses: (string | null)[];
  isComplete?: boolean;
  won?: boolean;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  currentStage,
  guesses,
  isComplete = false,
  won = false,
}) => {
  const { t } = useTranslation();
  const segmentCount = Math.max(
    ROUND_TIMES.length,
    guesses.length,
    isComplete ? 0 : currentStage + 1,
  );
  const currentStep = Math.min(currentStage + 1, segmentCount);
  const currentSeconds = stageToTime(currentStage);

  return (
    <div
      className={styles.timelineContainer}
      role="progressbar"
      aria-label={t('progress.label')}
      aria-valuemin={1}
      aria-valuemax={segmentCount}
      aria-valuenow={currentStep}
      aria-valuetext={t('progress.step', {
        current: currentStep,
        total: segmentCount,
        seconds: currentSeconds,
      })}
    >
      <div className={styles.timelineSegments}>
        {Array.from({ length: segmentCount }, (_, index) => {
          const time = stageToTime(index);
          let segmentState = styles.segmentUpcoming;
          const guess = guesses[index];

          if (index < guesses.length) {
            if (guess === null) {
              segmentState = styles.segmentSkipped;
            } else if (index === guesses.length - 1 && isComplete && won) {
              segmentState = styles.segmentCorrect;
            } else {
              segmentState = styles.segmentIncorrect;
            }
          } else if (!isComplete && index === currentStage) {
            segmentState = styles.segmentActive;
          }

          return (
            <div
              key={index}
              className={`${styles.timelineSegment} ${segmentState}`}
              title={t('progress.clueTitle', { count: time })}
            >
              <span className={styles.segmentTime}>
                {t('stats.xSeconds', { count: time })}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ProgressBar;

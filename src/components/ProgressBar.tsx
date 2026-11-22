import React from 'react';
import styles from '../css/name-that-tune.module.scss';
import { ROUND_TIMES } from '../round';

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
  return (
    <div className={styles.timelineContainer} role="progressbar" aria-label="Clue progression">
      <div className={styles.timelineSegments}>
        {ROUND_TIMES.map((time, index) => {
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
          } else if (index === currentStage) {
            segmentState = styles.segmentActive;
          }

          return (
            <div
              key={time}
              className={`${styles.timelineSegment} ${segmentState}`}
              title={`${time}s clue`}
            >
              <span className={styles.segmentTime}>{time}s</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ProgressBar;

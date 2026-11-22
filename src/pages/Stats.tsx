import React from 'react';
import { TFunction } from 'i18next';
import {
  Chart as ChartJS,
  type ChartData,
  type ChartOptions,
  BarController,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Legend,
} from 'chart.js';
import ChartDataLabels from 'chartjs-plugin-datalabels';

import { getLocalStorageDataFromKey } from '../Utils';
import { stageToTime } from '../logic';
import { STATS_KEY } from '../constants';
// import Button from '../components/Button';

import { SavedStats } from '../types/name-that-tune';

import styles from '../css/name-that-tune.module.scss';

ChartJS.register(
  // react-chartjs-2's <Bar> used to register this for us
  BarController,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Legend,
  ChartDataLabels,
);

function BarChart({ options, data }: {
  options: ChartOptions<'bar'>;
  data: ChartData<'bar'>;
}) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);

  React.useEffect(() => {
    if (!canvasRef.current) {
      return;
    }

    const chart = new ChartJS(canvasRef.current, {
      type: 'bar',
      data,
      options,
    });

    return () => chart.destroy();
  }, [data, options]);

  return <canvas ref={canvasRef} />;
}

// ChartJS.defaults.color = '#fff';
// ChartJS.defaults.backgroundColor = '#fff';
// ChartJS.defaults.borderColor = '#fff';

class Stats extends React.Component<{ t: TFunction }> {
  state = {
    // // What guess you're on
    // stage: 0,
    // // The current guess
    // guess: '',
    // // Past guesses
    // guesses: [],
    // gameState: GameState.Playing,
  };

  constructor(props) {
    super(props);
  }

  render() {
    const { t } = this.props;
    // const labels = ['1s', '2s', '4s', '7s', '11s', '16s', '>16s', 'gave up'];
    const savedStats = getLocalStorageDataFromKey(STATS_KEY, {}) as SavedStats;
    const parsedStats = Object.entries(savedStats)
      .reduce((accum, [key, value]) => {
        const stage = parseInt(key, 10);
        // I pass in -1 when saving if they gave up
        if (stage === -1) {
          accum[t('stats.gaveUp')] = value;
        } else if (stage > 5) { // >16s
          const longOnes = accum[t('stats.greaterThan16')] || 0;
          accum[t('stats.greaterThan16')] = longOnes + value;
        } else { // stage is 0-5, output seconds
          const time = stageToTime(stage);
          accum[t('stats.xSeconds', { count: time })] = value;
        }
        return accum;
      }, {} as { [key: string]: number });

    const chartData = {
      labels: Object.keys(parsedStats),
      datasets: [
        {
          label: 'Songs',
          data: Object.values(parsedStats),
          backgroundColor: 'rgba(29, 185, 84, 0.75)',
          hoverBackgroundColor: 'rgba(29, 185, 84, 0.95)',
          borderRadius: 4,
          maxBarThickness: 36,
        },
      ],
    };

    const chartOptions: ChartOptions<'bar'> = {
      responsive: true,
      maintainAspectRatio: true,
      aspectRatio: 2,
      indexAxis: 'y' as const,
      layout: {
        padding: {
          left: 12,
          right: 24,
        },
      },
      plugins: {
        legend: {
          display: false,
        },
        datalabels: {
          color: '#fff',
          anchor: 'end' as const,
          align: 'end' as const,
          offset: 4,
          clip: false,
          formatter: (value) => {
            return t('stats.songWithCount', { count: value });
          },
        },
      },
      scales: {
        x: {
          beginAtZero: true,
          ticks: {
            precision: 0,
            color: '#b3b3b3',
          },
          grid: {
            color: 'rgba(255, 255, 255, 0.08)',
          },
        },
        y: {
          ticks: {
            color: '#ffffff',
            font: {
              size: 13,
              weight: 'bold',
            },
          },
          grid: {
            display: false,
          },
        },
      },
      animation: {
        duration: 800,
      },
    };

    const totalGames = Object.values(savedStats).reduce((accum, value) => accum + value, 0);
    const winPercentage = totalGames === 0
      ? 0
      : 1 - (savedStats['-1'] || 0) / totalGames;

    return (
      <div className={styles.container}>
        <div className={styles.statsCard}>
          <h1 className={styles.title}>{t('title')}</h1>
          <h2 className={styles.statsSubtitle}>{t('stats.title')}</h2>
          {totalGames === 0 ? (
            <p style={{ textAlign: 'center', color: 'var(--spice-subtext)' }}>{t('stats.noGames')}</p>
          ) : (
            <>
              <p className={styles.statsWinRate}>
                {t('stats.winPercentage', { percentage: '' }).replace(/:\s*$/, '')}:
                <span>{(winPercentage * 100).toFixed(1)}%</span>
              </p>
              <table className={styles.statsTable}>
                <thead>
                  <tr>
                    <th>{t('stats.time')}</th>
                    <th>{t('stats.songs')}</th>
                    <th>%</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(parsedStats).map(([key, value]) => (
                    <tr key={key}>
                      <td>{key}</td>
                      <td>{value}</td>
                      <td>{((value / totalGames) * 100).toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className={styles.statsChartContainer}>
                <BarChart options={chartOptions} data={chartData} />
              </div>
            </>
          )}
        </div>
      </div>
    );
  }
}

export default Stats;

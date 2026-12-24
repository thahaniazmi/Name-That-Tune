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

import Button from '../components/Button';
import { readStats, summarizeStats } from '../logic';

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

const readThemeColor = (variable: string, fallback: string) => {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return fallback;
  }
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(variable)
    .trim();
  return value || fallback;
};

function BarChart({ labels, values, datasetLabel, formatCount }: {
  labels: string[];
  values: number[];
  datasetLabel: string;
  formatCount: (count: number) => string;
}) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);

  React.useEffect(() => {
    if (!canvasRef.current) {
      return;
    }

    const textColor = readThemeColor('--spice-text', '#ffffff');
    const subtextColor = readThemeColor('--spice-subtext', '#b3b3b3');
    const accentColor = readThemeColor('--spice-button', '#1db954');

    const data: ChartData<'bar'> = {
      labels,
      datasets: [
        {
          label: datasetLabel,
          data: values,
          backgroundColor: accentColor,
          hoverBackgroundColor: accentColor,
          borderRadius: 4,
          maxBarThickness: 36,
        },
      ],
    };

    const options: ChartOptions<'bar'> = {
      responsive: true,
      maintainAspectRatio: true,
      aspectRatio: 2,
      indexAxis: 'y',
      layout: {
        padding: {
          left: 12,
          right: 56,
        },
      },
      plugins: {
        legend: {
          display: false,
        },
        datalabels: {
          color: textColor,
          anchor: 'end',
          align: 'end',
          offset: 6,
          clip: false,
          formatter: (value) => formatCount(Number(value)),
        },
      },
      scales: {
        x: {
          beginAtZero: true,
          grace: '15%',
          ticks: {
            precision: 0,
            color: subtextColor,
          },
          grid: {
            color: 'rgba(128, 128, 128, 0.16)',
          },
        },
        y: {
          ticks: {
            color: textColor,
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
        duration: 600,
      },
    };

    const chart = new ChartJS(canvasRef.current, {
      type: 'bar',
      data,
      options,
    });

    return () => chart.destroy();
  }, [labels, values, datasetLabel, formatCount]);

  return <canvas ref={canvasRef} />;
}

class Stats extends React.Component<{ URIs?: string[]; t: TFunction }> {
  goToGame = () => {
    Spicetify.Platform.History.push({
      pathname: '/name-that-tune',
      state: { URIs: this.props.URIs },
    });
  };

  render() {
    const { t } = this.props;
    const savedStats = readStats();
    const { entries, totalGames, winPercentage } = summarizeStats(savedStats, {
      gaveUp: t('stats.gaveUp'),
      greaterThan16: t('stats.greaterThan16'),
      formatSeconds: (seconds) => t('stats.xSeconds', { count: seconds }),
    });

    const formattedRate = `${(winPercentage * 100).toFixed(1)}%`;
    const winRateTemplate = t('stats.winPercentage', { percentage: '__RATE__' });
    const [winRatePrefix, winRateSuffix = ''] = winRateTemplate.split(/__RATE__\s*%?/);

    const chartLabels = entries.map((entry) => entry.label);
    const chartValues = entries.map((entry) => entry.count);

    return (
      <div className={styles.container}>
        <div className={styles.statsCard}>
          <header className={styles.statsHeader}>
            <h1 className={styles.title}>{t('title')}</h1>
            <Button variant={'tertiary'} onClick={this.goToGame}>
              {t('stats.backToGame')}
            </Button>
          </header>
          <h2 className={styles.statsSubtitle}>{t('stats.title')}</h2>
          {totalGames === 0 ? (
            <p className={styles.statsEmpty}>{t('stats.noGames')}</p>
          ) : (
            <>
              <p className={styles.statsWinRate}>
                {winRatePrefix}
                <span>{formattedRate}</span>
                {winRateSuffix}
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
                  {entries.map(({ label, count }) => (
                    <tr key={label}>
                      <td>{label}</td>
                      <td>{count}</td>
                      <td>{((count / totalGames) * 100).toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className={styles.statsChartContainer}>
                <BarChart
                  labels={chartLabels}
                  values={chartValues}
                  datasetLabel={t('stats.songs')}
                  formatCount={(count) => t('stats.songWithCount', { count })}
                />
              </div>
            </>
          )}
        </div>
      </div>
    );
  }
}

export default Stats;

import { useEffect, useState } from 'react';
import { getPrediction } from '../api/index.js';
import { formatRunTime } from '../utils/format.js';
import './PredictionCard.css';

// How each station is shown. Keys match the API's "stations" object.
const STATIONS = [
  { key: 'pushUps', name: 'Push-ups', format: (v) => `${v} reps` },
  { key: 'sitUps', name: 'Sit-ups', format: (v) => `${v} reps` },
  { key: 'runSeconds', name: '2.4 km run', format: formatRunTime },
];

// The station with the most points to gain, or null if none would improve.
function findBestGain(stations) {
  let best = null;
  for (const { key } of STATIONS) {
    const s = stations[key];
    const gain = s.predictedPts - s.currentPts;
    if (gain > 0 && (!best || gain > best.gain)) best = { key, gain };
  }
  return best?.key ?? null;
}

/*
 * Predicted points per IPPT station, from the AI model.
 *
 * Props:
 *   refreshKey  change this number to fetch a fresh prediction
 *               (the Home page bumps it after the steppers save)
 */
export default function PredictionCard({ refreshKey = 0 }) {
  // 1. State
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // 2. Load on first show, and again whenever refreshKey changes.
  //    "ignore" drops an older reply that arrives after a newer request.
  useEffect(() => {
    let ignore = false;
    setLoading(true);
    getPrediction()
      .then((data) => {
        if (ignore) return;
        setPrediction(data);
        setError('');
      })
      .catch(() => {
        if (!ignore) setError('Could not load your prediction. Please try again later.');
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [refreshKey]);

  // 3. First load or error with nothing to show yet
  if (!prediction) {
    return (
      <section className="card prediction">
        <h2 className="section-label">Predicted IPPT points</h2>
        <p className="prediction__status" role={error ? 'alert' : undefined}>
          {error || 'Working out your prediction…'}
        </p>
      </section>
    );
  }

  const { stations, assumptions, note } = prediction;
  const bestKey = findBestGain(stations);

  // 4. The card
  return (
    <section className="card prediction" aria-busy={loading}>
      <div className="prediction__top">
        <h2 className="section-label">Predicted IPPT points</h2>
        <span className="prediction__beta">Beta</span>
      </div>

      {error && <p className="prediction__error" role="alert">{error}</p>}

      <ul className="prediction__rows">
        {STATIONS.map(({ key, name, format }) => {
          const s = stations[key];
          const gain = s.predictedPts - s.currentPts;
          const currentWidth = (s.currentPts / s.maxPts) * 100;
          const predictedWidth = (s.predictedPts / s.maxPts) * 100;
          const isBest = key === bestKey;

          return (
            <li key={key} className={`prediction__row${isBest ? ' prediction__row--best' : ''}`}>
              <div className="prediction__row-head">
                <span className="prediction__name">{name}</span>
                {isBest && <span className="prediction__tag">Most to gain</span>}
                <span className="prediction__pts">
                  {s.currentPts} → <strong>{s.predictedPts}</strong> / {s.maxPts} pts
                </span>
              </div>

              <div
                className="prediction__bar"
                role="img"
                aria-label={`${name}: ${s.currentPts} points now, ${s.predictedPts} predicted, out of ${s.maxPts}`}
              >
                <div className="prediction__fill prediction__fill--predicted" style={{ width: `${predictedWidth}%` }} />
                <div className="prediction__fill prediction__fill--current" style={{ width: `${currentWidth}%` }} />
              </div>

              <div className="prediction__row-foot">
                <span>{format(s.current)} → {format(s.predicted)}</span>
                {gain > 0 && <span className="prediction__gain">+{gain} pts</span>}
              </div>
            </li>
          );
        })}
      </ul>

      <p className="prediction__assumptions">
        {assumptions.usedDefaults
          ? `No training plan yet, so this assumes ${assumptions.sessionsPerWeek} sessions a week for ${assumptions.weeks} weeks.`
          : `Based on ${assumptions.sessionsPerWeek} sessions a week for ${assumptions.weeks} weeks at ${assumptions.adherencePct}% of sessions done.`}
      </p>
      <p className="prediction__note">{note}</p>
    </section>
  );
}

import { useCallback, useEffect, useState } from 'react';
import Header from '../components/Header.jsx';
import BottomNav from '../components/BottomNav.jsx';
import ChangePlanModal from '../components/ChangePlanModal.jsx';
import { getTrainingPlan, createPlan, setDayDone, requestPlanChange } from '../api/index.js';
import { flushStations } from '../api/stationSaver.js';
import './PlanPage.css';

export default function PlanPage() {
  // 1. State
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState(''); // e.g. "Plan updated" after a change
  // New accounts have no plan yet: the back end answers 404 and we offer to make one.
  const [noPlan, setNoPlan] = useState(null); // null, or { username }
  const [creating, setCreating] = useState(false);

  // 2. Load the plan once
  useEffect(() => {
    flushStations() // finish saving station changes first, so the plan shows them
      .then(getTrainingPlan)
      .then(setPlan)
      .catch((err) => {
        if (err.status === 404) setNoPlan({ username: err.data?.username });
        else setError('Could not load your plan. Please try again.');
      })
      .finally(() => setLoading(false));
  }, []);

  // 3a. Make the first plan (Claude writes it, so it takes a little while)
  async function handleChangePlan(answers) {
    setSubmitting(true);
    setError('');
    try {
      const newPlan = await requestPlanChange(answers);
      setPlan(newPlan);
      setModalOpen(false);
      setBanner('Plan updated.');
    } catch (err) {
      setError(err.message || 'Could not change your plan. Please try again.');
      setModalOpen(false);
      window.scrollTo(0, 0);
    } finally {
      setSubmitting(false);
    }
  }
 
  // 3b. Tick / untick a day. Update the screen first, undo it if saving fails.
  function toggleDay(day) {
    const item = plan.week.find((d) => d.day === day);
    const newDone = !item.done;
    const withDone = (done) => ({
      ...plan,
      week: plan.week.map((d) => (d.day === day ? { ...d, done } : d)),
    });

    setPlan(withDone(newDone));
    setDayDone(day, newDone).catch(() => {
      setPlan(withDone(!newDone));
      setError('Could not save. Check your connection.');
    });
  }

  // 3c. Ask for a new plan
  async function handleChangePlan(answers) {
    setSubmitting(true);
    try {
      const newPlan = await requestPlanChange(answers);
      setPlan(newPlan);
      setModalOpen(false);
      setBanner('Plan updated. New sessions start tomorrow.');
    } catch {
      setError('Could not change your plan. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  // useCallback keeps this function the same between renders, so the
  // modal's Escape-key listener isn't re-added every time.
  const closeModal = useCallback(() => setModalOpen(false), []);

  // 4. Loading and error states
  if (loading) {
    return <div className="app-shell"><p className="page-status">Loading your plan…</p></div>;
  }
  if (noPlan) {
    return (
      <div className="app-shell">
        <Header username={noPlan.username} title="Your very own personalised training plan" />
        <main className="page">
          {error && <p className="page-error" role="alert">{error}</p>}
          <section className="card plan__empty">
            <h2 className="plan__empty-title">No training plan yet</h2>
            <p>
              We'll build your first plan from the baseline you entered at sign-up: your
              push-ups, sit-ups, 2.4 km time and next IPPT date. It takes about half a minute.
            </p>
            <button type="button" className="btn btn--dark" onClick={handleCreatePlan}
              disabled={creating} aria-busy={creating}>
              {creating ? 'Building your plan…' : 'Create my plan'}
            </button>
          </section>
        </main>
        <BottomNav />
      </div>
    );
  }
  if (!plan) {
    return <div className="app-shell"><p className="page-status" role="alert">{error}</p></div>;
  }
  const doneCount = plan.week.filter((d) => d.done).length;

  // 5. The page
  return (
    <div className="app-shell">
      <Header username={plan.username} title="Your very own personalised training plan" />

      <main className="page">
        {error && <p className="page-error" role="alert">{error}</p>}

        {banner && (
          <div className="plan__banner" role="status">
            <span>{banner}</span>
            <button type="button" aria-label="Dismiss" onClick={() => setBanner('')}>×</button>
          </div>
        )}

        {/* Goal for today */}
        <section className="card plan__focus">
          <h2 className="section-label">Goal for today</h2>
          <div>
            <p className="plan__focus-station">{plan.focus.station}</p>
            <p className="plan__focus-reason">{plan.focus.reason}</p>
          </div>
          <div className="plan__focus-grid">
            <div className="plan__mini">
              <span className="plan__mini-label">Goal</span>
              <span className="plan__mini-value plan__mini-value--gold">{plan.focus.goal}</span>
            </div>
            <div className="plan__mini">
              <span className="plan__mini-label">Current</span>
              <span className="plan__mini-value">{plan.focus.current}</span>
            </div>
          </div>
        </section>

        {/* Plan for the week */}
        <section className="plan__week">
          <div className="plan__week-head">
            <h2 className="plan__week-title">Plan for the week</h2>
            <span className="plan__week-count">{doneCount} of {plan.week.length} done</span>
          </div>

          <ul className="plan__list">
            {plan.week.map((d) => (
              <li key={d.day}>
                <label className={`card plan__day ${d.done ? 'plan__day--done' : ''}`}>
                  <span className="plan__day-name">{d.day}</span>
                  <span className="plan__day-text">
                    <span className="plan__day-title">{d.title}</span>
                    <span className="plan__day-detail">{d.detail}</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={d.done}
                    onChange={() => toggleDay(d.day)}
                    aria-label={`Mark ${d.title} done`}
                  />
                </label>
              </li>
            ))}
          </ul>

          <button type="button" className="btn btn--outline" onClick={() => setModalOpen(true)}>
            Change plan
          </button>
        </section>

        {/* Why this plan? */}
        <section className="plan__why">
          <div className="plan__why-head">
            <h2>Why this plan?</h2>
            <span className="plan__ai-tag">AI-generated</span>
          </div>
          <p>{plan.explanation}</p>
        </section>
      </main>

      <BottomNav />

      {modalOpen && (
        <ChangePlanModal
          onCancel={closeModal}
          onSubmit={handleChangePlan}
          submitting={submitting}
        />
      )}
    </div>
  );
}
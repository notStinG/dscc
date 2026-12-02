const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');

async function request(path, { body, ...options } = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    ...(body !== undefined && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data.error) message = data.error;
    } catch {
    }
    throw new Error(message);
  }
  return res.json();
}

/* Home */

export const getHomeData = () => request('/home');

export const updateStations = (stations) =>
  request('/stations', { method: 'PUT', body: stations });

/* Training plan */

export const getTrainingPlan = () => request('/plan');

export const setDayDone = (day, done) =>
  request(`/plan/days/${encodeURIComponent(day)}`, { method: 'PATCH', body: { done } });

// The back end asks Claude for a new plan, which can take a while.
export const requestPlanChange = ({ reasons, other }) =>
  request('/plan/change', { method: 'POST', body: { reasons, other } });

/* Statistics */

export const getStats = () => request('/stats');

/* Prediction */

export const getPrediction = () => request('/prediction');

/* Accounts
 * These routes don't exist on the Flask side yet (see LoginPage.jsx).
 * The back end will reply with { token, user }; we keep the token so later
 * requests can say who is asking.
 */

const TOKEN_KEY = 'gfg_token';

export async function logIn({ username, password }) {
  const data = await request('/auth/login', { method: 'POST', body: { username, password } });
  localStorage.setItem(TOKEN_KEY, data.token);
  return data;
}

// The form uses camelCase; the back end's User model uses snake_case.
export async function signUp(details) {
  const data = await request('/auth/signup', {
    method: 'POST',
    body: {
      username: details.username,
      password: details.password,
      age: details.age,
      height_cm: details.heightCm,
      weight_kg: details.weightKg,
      pushups_baseline: details.pushUps,
      situps_baseline: details.sitUps,
      run_2_4km_baseline_sec: details.runSeconds,
      test_date: details.testDate,
      injury_notes: details.injuryNotes,
    },
  });
  localStorage.setItem(TOKEN_KEY, data.token);
  return data;
}

export function logOut() {
  localStorage.removeItem(TOKEN_KEY);
}

// True once logIn/signUp has saved a token.
export const isLoggedIn = () => Boolean(localStorage.getItem(TOKEN_KEY));


/* Wake-up */

export function wakeBackend() {
  fetch(`${API_URL}/health`).catch(() => {});
}

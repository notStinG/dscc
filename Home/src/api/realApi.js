const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');

const TOKEN_KEY = 'gfg_token';
 
async function request(path, { body, ...options } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  // Tell the back end who is asking (see auth.py).
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) headers.Authorization = `Bearer ${token}`;
 
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });

  // Token missing, expired or for a deleted user: forget it and go to the login page.
  // (Not for /auth/* themselves: a wrong password should just show the error.)
  if (res.status === 401 && !path.startsWith('/auth/')) {
    localStorage.removeItem(TOKEN_KEY);
    window.location.hash = '#/login';
  }
 
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let data = null;
    try {
      data = await res.json();
      if (data.error) message = data.error;
    } catch {
    }
    const error = new Error(message);
    error.status = res.status; // e.g. 404 from /plan means "no plan yet"
    error.data = data;
    throw error;
  }
  return res.json();
}

/* Home */

export const getHomeData = () => request('/home');

export const updateStations = (stations) =>
  request('/stations', { method: 'PUT', body: stations });

/* Training plan */

export const getTrainingPlan = () => request('/plan');


// First plan for a new account. Claude writes it, so this can take a while.
export const createPlan = () => request('/plan', { method: 'POST' });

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
* Flask routes in auth.py. Both reply with { token, user }; we keep the token
* and request() sends it with every later call.
*/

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

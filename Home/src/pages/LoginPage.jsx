import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { isLoggedIn, logIn, logOut, signUp } from '../api/index.js';
import './LoginPage.css';

/*
 * Log in / Sign up page.
 *
 * Log in:  username + password.
 * Sign up: two steps.
 *   Step 1 "Account":   username, password, confirm password
 *   Step 2 "Baseline":  age, height, weight, current push-ups / sit-ups / 2.4 km,
 *                       next IPPT date and injury notes (both optional).
 * The back end needs step 2 to score IPPT and build the first training plan.
 */

const EMPTY_FORM = {
  username: '',
  password: '',
  confirm: '',
  age: '',
  heightCm: '',
  weightKg: '',
  pushUps: '',
  sitUps: '',
  runMin: '',
  runSec: '',
  testDate: '',
  injuryNotes: '',
};

const EyeIcon = ({ open }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
    {!open && <path d="M4 4l16 16" />}
  </svg>
);

// Checks step 1 of sign up. Returns an error message, or '' if fine.
function checkAccount(form) {
  if (form.username.trim().length < 3) return 'Username needs at least 3 characters.';
  if (form.password.length < 8) return 'Password needs at least 8 characters.';
  if (form.password !== form.confirm) return 'Passwords do not match.';
  return '';
}

// Checks step 2 of sign up. Returns an error message, or '' if fine.
function checkBaseline(form) {
  const num = (v) => Number(v);
  if (!(num(form.age) >= 16 && num(form.age) <= 60)) return 'Enter an age between 16 and 60.';
  if (!(num(form.heightCm) >= 120 && num(form.heightCm) <= 220)) return 'Enter your height in cm (120–220).';
  if (!(num(form.weightKg) >= 35 && num(form.weightKg) <= 200)) return 'Enter your weight in kg (35–200).';
  if (form.pushUps === '' || num(form.pushUps) < 0 || num(form.pushUps) > 60) return 'Enter your push-ups (0–60).';
  if (form.sitUps === '' || num(form.sitUps) < 0 || num(form.sitUps) > 60) return 'Enter your sit-ups (0–60).';
  if (form.runMin === '' || num(form.runMin) < 7 || num(form.runMin) > 25) return 'Enter your 2.4 km time in minutes (7–25).';
  if (num(form.runSec) < 0 || num(form.runSec) > 59) return 'Seconds must be between 0 and 59.';
  return '';
}

export default function LoginPage() {
  const navigate = useNavigate();

  // 1. State
  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [step, setStep] = useState(1);       // sign-up step: 1 or 2
  const [form, setForm] = useState(EMPTY_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loggedIn, setLoggedIn] = useState(isLoggedIn());
 
  function handleLogOut() {
    logOut();
    setLoggedIn(false);
    setForm(EMPTY_FORM);
    switchMode('login');
  }

  // One handler for every input: the input's name matches a key in form.
  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
    setError('');
  }

  function switchMode(next) {
    setMode(next);
    setStep(1);
    setError('');
  }

  // 2. Submitting
  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (mode === 'login') {
      if (!form.username.trim() || !form.password) {
        setError('Enter your username and password.');
        return;
      }
      setBusy(true);
      try {
        await logIn({ username: form.username.trim(), password: form.password });
        navigate('/');
      } catch (err) {
        setError(err.message || 'Could not log in. Please try again.');
      } finally {
        setBusy(false);
      }
      return;
    }

    // Sign up, step 1 -> step 2
    if (step === 1) {
      const problem = checkAccount(form);
      if (problem) { setError(problem); return; }
      setStep(2);
      return;
    }

    // Sign up, step 2 -> create the account
    const problem = checkBaseline(form);
    if (problem) { setError(problem); return; }
    setBusy(true);
    try {
      await signUp({
        username: form.username.trim(),
        password: form.password,
        age: Number(form.age),
        heightCm: Number(form.heightCm),
        weightKg: Number(form.weightKg),
        pushUps: Number(form.pushUps),
        sitUps: Number(form.sitUps),
        runSeconds: Number(form.runMin) * 60 + Number(form.runSec || 0),
        testDate: form.testDate || null,
        injuryNotes: form.injuryNotes.trim() || null,
      });
      navigate('/');
    } catch (err) {
      setError(err.message || 'Could not create your account. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const isSignup = mode === 'signup';
  const submitLabel = busy
    ? (isSignup ? 'Creating account…' : 'Logging in…')
    : !isSignup ? 'Log in'
    : step === 1 ? 'Next: your baseline'
    : 'Create account';

  // 3. The page
  return (
    <div className="app-shell">
      <header className="login-hero">
        {loggedIn && <Link to="/" className="login-hero__back">← Back</Link>}
        <span className="login-hero__tag">IPPT COMPANION</span>
        <h1 className="login-hero__logo">GO FOR GOLD</h1>
        <p className="login-hero__sub">
          {isSignup ? 'Set up your account and baseline.' : 'Welcome back, recruit.'}
        </p>
        <div className="login-hero__stripes" aria-hidden="true"><span /><span /><span /></div>
      </header>

      <main className="login">
        {loggedIn && (
          <p className="login__switch">
            You're logged in. Log in below to switch accounts, or{' '}
            <button type="button" className="login__link" onClick={handleLogOut}>log out</button>.
          </p>
        )}
 
        <div className="login__tabs" role="tablist" aria-label="Log in or sign up">
          <button type="button" role="tab" aria-selected={!isSignup}
            className={`login__tab ${!isSignup ? 'is-active' : ''}`} onClick={() => switchMode('login')}>
            Log in
          </button>
          <button type="button" role="tab" aria-selected={isSignup}
            className={`login__tab ${isSignup ? 'is-active' : ''}`} onClick={() => switchMode('signup')}>
            Sign up
          </button>
        </div>

        {isSignup && (
          <ol className="login__steps" aria-label="Sign-up steps">
            <li className={step === 1 ? 'is-current' : 'is-done'}><span>1</span>Account</li>
            <li className={step === 2 ? 'is-current' : ''}><span>2</span>Baseline</li>
          </ol>
        )}

        <form className="login__form card" onSubmit={handleSubmit} noValidate>
          {error && <p className="page-error" role="alert">{error}</p>}

          {/* Log in, or sign-up step 1 */}
          {(!isSignup || step === 1) && (
            <>
              <label className="field">
                <span className="field__label">Username</span>
                <input className="field__input" name="username" value={form.username}
                  onChange={handleChange} autoComplete="username" autoCapitalize="none"
                  placeholder="e.g. zane_ng" />
              </label>

              <label className="field">
                <span className="field__label">Password</span>
                <span className="field__with-btn">
                  <input className="field__input" name="password" value={form.password}
                    type={showPassword ? 'text' : 'password'} onChange={handleChange}
                    autoComplete={isSignup ? 'new-password' : 'current-password'}
                    placeholder={isSignup ? 'At least 8 characters' : ''} />
                  <button type="button" className="field__eye" onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}>
                    <EyeIcon open={showPassword} />
                  </button>
                </span>
              </label>

              {isSignup && (
                <label className="field">
                  <span className="field__label">Confirm password</span>
                  <input className="field__input" name="confirm" value={form.confirm}
                    type={showPassword ? 'text' : 'password'} onChange={handleChange}
                    autoComplete="new-password" />
                </label>
              )}
            </>
          )}

          {/* Sign-up step 2: baseline */}
          {isSignup && step === 2 && (
            <>
              <h2 className="section-label">About you</h2>
              <div className="field-row field-row--3">
                <label className="field">
                  <span className="field__label">Age</span>
                  <input className="field__input" name="age" value={form.age} onChange={handleChange}
                    inputMode="numeric" placeholder="20" />
                </label>
                <label className="field">
                  <span className="field__label">Height <small>cm</small></span>
                  <input className="field__input" name="heightCm" value={form.heightCm} onChange={handleChange}
                    inputMode="decimal" placeholder="172" />
                </label>
                <label className="field">
                  <span className="field__label">Weight <small>kg</small></span>
                  <input className="field__input" name="weightKg" value={form.weightKg} onChange={handleChange}
                    inputMode="decimal" placeholder="65" />
                </label>
              </div>

              <h2 className="section-label">Your current IPPT</h2>
              <div className="field-row">
                <label className="field">
                  <span className="field__label">Push-ups</span>
                  <input className="field__input" name="pushUps" value={form.pushUps} onChange={handleChange}
                    inputMode="numeric" placeholder="30" />
                </label>
                <label className="field">
                  <span className="field__label">Sit-ups</span>
                  <input className="field__input" name="sitUps" value={form.sitUps} onChange={handleChange}
                    inputMode="numeric" placeholder="35" />
                </label>
              </div>
              <fieldset className="field field--time">
                <legend className="field__label">2.4 km run</legend>
                <span className="time-input">
                  <input className="field__input" name="runMin" value={form.runMin} onChange={handleChange}
                    inputMode="numeric" placeholder="12" aria-label="Minutes" />
                  <span aria-hidden="true">:</span>
                  <input className="field__input" name="runSec" value={form.runSec} onChange={handleChange}
                    inputMode="numeric" placeholder="30" aria-label="Seconds" />
                  <small>min : sec</small>
                </span>
              </fieldset>

              <h2 className="section-label">Optional</h2>
              <label className="field">
                <span className="field__label">Next IPPT date</span>
                <input className="field__input" name="testDate" type="date" value={form.testDate}
                  onChange={handleChange} />
              </label>
              <label className="field">
                <span className="field__label">Injuries we should know about</span>
                <textarea className="field__input field__input--area" name="injuryNotes" rows={2}
                  value={form.injuryNotes} onChange={handleChange} placeholder="e.g. Recovering from a knee strain" />
              </label>
            </>
          )}

          <div className="login__actions">
            {isSignup && step === 2 && (
              <button type="button" className="btn btn--outline" onClick={() => setStep(1)} disabled={busy}>
                Back
              </button>
            )}
            <button type="submit" className="btn btn--dark login__submit" disabled={busy}>
              {submitLabel}
            </button>
          </div>
        </form>

        <p className="login__switch">
          {isSignup ? 'Already have an account? ' : 'New to Go for Gold? '}
          <button type="button" className="login__link" onClick={() => switchMode(isSignup ? 'login' : 'signup')}>
            {isSignup ? 'Log in' : 'Create an account'}
          </button>
        </p>
      </main>
    </div>
  );
}
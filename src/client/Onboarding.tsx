import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { FaithStatus, GroupInterest } from '../shared/types';
import { api, ApiClientError, type IntakeResult } from './api';
import { ThemePicker } from './ThemePicker';

const interestOptions: Array<{ value: GroupInterest; label: string; description: string }> = [
  { value: 'veterans', label: 'Veterans', description: 'Men who served and men who want to support them' },
  { value: 'single_dads', label: 'Single dads', description: 'Brotherhood for fathers carrying the load' },
  { value: 'grieving', label: 'Grieving', description: 'Support after losing someone you love' },
  { value: 'seeking_jesus', label: 'Seeking Jesus', description: 'For men who want to learn about Christ' },
  { value: 'returning_to_jesus', label: 'Coming back to Jesus', description: 'A way back without shame' },
  { value: 'regional', label: 'Regional group', description: 'A local group near where you live' }
];

const faithOptions: Array<{ value: FaithStatus; label: string }> = [
  { value: 'no_faith', label: 'No faith' },
  { value: 'some_faith', label: 'Some faith' },
  { value: 'curious', label: 'Curious about Jesus' },
  { value: 'not_sure', label: 'I am not sure' },
  { value: 'new_believer', label: 'New believer' },
  { value: 'returning', label: 'Returning believer' },
  { value: 'believer', label: 'Believer' }
];

export function Onboarding({ onAuthenticated }: { onAuthenticated: () => void }) {
  const [mode, setMode] = useState<'welcome' | 'intake' | 'login' | 'admin'>('welcome');
  const [selectedInterest, setSelectedInterest] = useState<GroupInterest>('regional');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<IntakeResult | null>(null);
  const modePanelRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (mode !== 'welcome') modePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [mode]);

  async function submitIntake(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    try {
      const ageText = String(form.get('age') ?? '').trim();
      const response = await api.intake({
        firstName: String(form.get('firstName') ?? ''),
        lastInitial: String(form.get('lastInitial') ?? ''),
        preferredName: String(form.get('preferredName') ?? ''),
        city: String(form.get('city') ?? ''),
        zipCode: String(form.get('zipCode') ?? ''),
        age: ageText ? Number(ageText) : null,
        faithStatus: String(form.get('faithStatus') ?? 'not_sure') as FaithStatus,
        groupInterest: selectedInterest,
        prayerRequest: String(form.get('prayerRequest') ?? ''),
        agreementAccepted: true
      });
      setResult(response);
    } catch (cause) {
      setError(cause instanceof ApiClientError ? cause.message : 'Could not submit your request.');
    } finally {
      setBusy(false);
    }
  }

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    try {
      await api.login(String(form.get('memberId') ?? ''), String(form.get('accessCode') ?? ''));
      onAuthenticated();
    } catch (cause) {
      setError(cause instanceof ApiClientError ? cause.message : 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  }

  async function submitAdminLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    try {
      await api.adminLogin(String(form.get('adminAccessCode') ?? ''));
      onAuthenticated();
    } catch (cause) {
      setError(cause instanceof ApiClientError ? cause.message : 'Could not sign in as admin.');
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    return (
      <main className="shell narrow">
        <ThemePicker floating />
        <section className="card hero-card">
          <span className="mark large-mark" aria-hidden="true">✝</span>
          <p className="eyebrow">Request received</p>
          <h1>Save your access now.</h1>
          <p>{result.message}</p>
          <div className="credential-box">
            <span>Member ID</span><strong>{result.memberId}</strong>
            <span>Access code</span><strong>{result.accessCode}</strong>
          </div>
          <p className="fine-print">This access code is shown once. Store it somewhere safe. Ten15 never sells your information.</p>
          <button className="primary" type="button" onClick={onAuthenticated}>Continue</button>
        </section>
      </main>
    );
  }

  return (
    <main className="shell">
      <ThemePicker floating />
      <section className="hero-card card">
        <p className="eyebrow">Ten15 Men's Prayer Group</p>
        <h1><span className="time-mark">10:15</span><span className="hero-title">You are not alone.</span></h1>
        <p className="lede">Life sometimes feels impossible. Ten15 is a daily, Christ-centered brotherhood: quick prayer, honest conversation, discipleship, and support every morning at 10:15 AM Eastern.</p>
        <div className="crisis-banner">
          <strong>If you might harm yourself or someone else, call or text 988 now.</strong>
          <span>If there is immediate danger, call 911.</span>
        </div>
        {mode === 'welcome' && (
          <>
            <div className="actions">
              <button className="primary" type="button" onClick={() => setMode('intake')}>Request to join</button>
              <button className="secondary" type="button" onClick={() => setMode('login')}>Member sign in</button>
            </div>
            <button className="admin-link" type="button" onClick={() => setMode('admin')}>Leader/admin access</button>
          </>
        )}
      </section>

      {mode === 'intake' && (
        <section className="card" ref={modePanelRef}>
          <p className="eyebrow">Step 1</p>
          <h2>Where do you need brotherhood?</h2>
          <div className="interest-grid">
            {interestOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                className={selectedInterest === option.value ? 'interest selected' : 'interest'}
                aria-pressed={selectedInterest === option.value}
                onClick={() => setSelectedInterest(option.value)}
              >
                <strong>{option.label}</strong>
                <span>{option.description}</span>
              </button>
            ))}
          </div>

          <form onSubmit={submitIntake} className="form-grid">
            <label>First name<input name="firstName" required maxLength={60} autoComplete="given-name" /></label>
            <label>Last initial<input name="lastInitial" required maxLength={1} pattern="[A-Za-z]" autoComplete="family-name" /></label>
            <label>Preferred name <span>optional</span><input name="preferredName" maxLength={60} /></label>
            <label>City<input name="city" maxLength={90} autoComplete="address-level2" /></label>
            <label>ZIP code <span>optional</span><input name="zipCode" inputMode="numeric" pattern="\d{5}(-\d{4})?" /></label>
            <label>Age <span>optional</span><input name="age" inputMode="numeric" type="number" min={13} max={120} /></label>
            <label className="wide">How would you describe yourself?
              <select name="faithStatus" defaultValue="not_sure">
                {faithOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>
            <label className="wide">Confidential prayer request <span>optional — our team prays over these</span>
              <textarea name="prayerRequest" rows={4} maxLength={2000} />
            </label>
            <label className="check wide">
              <input name="agreementAccepted" type="checkbox" required />
              <span>I agree to honor the group as a safe, confidential, Christ-centered space. I understand private prayer requests stay private.</span>
            </label>
            {error && <p className="form-error wide">{error}</p>}
            <button className="primary wide" disabled={busy} type="submit">{busy ? 'Submitting…' : 'Create my profile'}</button>
          </form>
        </section>
      )}

      {mode === 'login' && (
        <section className="card narrow-card" ref={modePanelRef}>
          <p className="eyebrow">Member sign in</p>
          <h2>Welcome back.</h2>
          <form onSubmit={submitLogin} className="form-grid single">
            <label>Member ID<input name="memberId" required placeholder="TEN15-M-000000" /></label>
            <label>Access code<input name="accessCode" required type="password" /></label>
            {error && <p className="form-error">{error}</p>}
            <button className="primary" disabled={busy} type="submit">{busy ? 'Signing in…' : 'Sign in'}</button>
          </form>
        </section>
      )}

      {mode === 'admin' && (
        <section className="card narrow-card" ref={modePanelRef}>
          <p className="eyebrow">Leader/admin access</p>
          <h2>Review and assignment.</h2>
          <form onSubmit={submitAdminLogin} className="form-grid single">
            <label>Admin access code<input name="adminAccessCode" required type="password" minLength={16} /></label>
            {error && <p className="form-error">{error}</p>}
            <button className="primary" disabled={busy} type="submit">{busy ? 'Signing in…' : 'Sign in'}</button>
          </form>
        </section>
      )}
    </main>
  );
}

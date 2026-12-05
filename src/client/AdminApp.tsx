import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { Group, GroupInterest, PrayerRequest, Testimony } from '../shared/types';
import { api, type AdminIntake } from './api';
import { ThemePicker } from './ThemePicker';

export function AdminApp({ onLogout }: { onLogout: () => void }) {
  const [intakes, setIntakes] = useState<AdminIntake[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [prayers, setPrayers] = useState<PrayerRequest[]>([]);
  const [privatePrayers, setPrivatePrayers] = useState<PrayerRequest[]>([]);
  const [testimonies, setTestimonies] = useState<Testimony[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    Promise.all([api.adminIntakes(), api.adminGroups(), api.adminModeration()])
      .then(([intakePayload, groupPayload, moderationPayload]) => {
        setIntakes(intakePayload.intakes);
        setGroups(groupPayload.groups);
        setPrayers(moderationPayload.prayers);
        setPrivatePrayers(moderationPayload.privatePrayers);
        setTestimonies(moderationPayload.testimonies);
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not load admin data.'));
  }, []);

  useEffect(load, [load]);

  async function logout() {
    await api.logout().catch(() => undefined);
    onLogout();
  }

  return (
    <main className="app-shell admin-shell">
      <header className="app-header">
        <div className="app-brand"><span className="mark" aria-hidden="true">✝</span> <span>Ten15 Admin</span></div>
        <div className="header-actions"><ThemePicker /><button className="text-button" type="button" onClick={() => void logout()}>Sign out</button></div>
      </header>
      {error && <p className="error-card">{error}</p>}
      <section className="admin-grid">
        <CreateGroup onCreated={load} />
        <DevotionalEditor />
      </section>
      <section className="card">
        <p className="eyebrow">Intake review</p>
        <h1>New men</h1>
        {intakes.length === 0 ? <p>No intake requests yet.</p> : intakes.map((intake) => (
          <IntakeReview key={intake.intake_id} intake={intake} groups={groups} onChanged={load} />
        ))}
      </section>
      <Moderation prayers={prayers} privatePrayers={privatePrayers} testimonies={testimonies} onChanged={load} />
    </main>
  );
}

function Moderation({ prayers, privatePrayers, testimonies, onChanged }: { prayers: PrayerRequest[]; privatePrayers: PrayerRequest[]; testimonies: Testimony[]; onChanged: () => void }) {
  async function decide(kind: 'prayer' | 'testimony', id: string, decision: 'approved' | 'declined') {
    await api.moderate(kind, id, decision);
    onChanged();
  }

  return (
    <section className="card">
      <p className="eyebrow">Moderation</p>
      <h1>Prayer and testimony review</h1>
      {prayers.length === 0 && testimonies.length === 0 ? <p>No items waiting for review.</p> : null}
      {prayers.map((prayer) => (
        <article className="intake-row" key={prayer.id}>
          <div><h3>Prayer request <span>{prayer.memberDisplayName}</span></h3><p>{prayer.body}</p><p>{prayer.visibility} visibility</p></div>
          <div className="review-controls">
            <button className="primary small-button" type="button" onClick={() => void decide('prayer', prayer.id, 'approved')}>Approve</button>
            <button className="secondary small-button" type="button" onClick={() => void decide('prayer', prayer.id, 'declined')}>Decline</button>
          </div>
        </article>
      ))}
      {testimonies.map((testimony) => (
        <article className="intake-row" key={testimony.id}>
          <div><h3>{testimony.title} <span>{testimony.memberDisplayName}</span></h3><p>{testimony.body}</p></div>
          <div className="review-controls">
            <button className="primary small-button" type="button" onClick={() => void decide('testimony', testimony.id, 'approved')}>Approve</button>
            <button className="secondary small-button" type="button" onClick={() => void decide('testimony', testimony.id, 'declined')}>Decline</button>
          </div>
        </article>
      ))}
      <h2>Confidential leadership prayer</h2>
      {privatePrayers.length === 0 ? <p>No confidential prayer requests.</p> : privatePrayers.map((prayer) => (
        <article className="intake-row" key={prayer.id}>
          <div><h3>Private request <span>{prayer.memberDisplayName}</span></h3><p className="confidential">{prayer.body}</p><time>{new Date(prayer.createdAt).toLocaleString()}</time></div>
        </article>
      ))}
    </section>
  );
}

function IntakeReview({ intake, groups, onChanged }: { intake: AdminIntake; groups: Group[]; onChanged: () => void }) {
  const [groupId, setGroupId] = useState('');
  const [busy, setBusy] = useState(false);
  const compatible = groups.filter((group) => group.interest === intake.group_interest && group.memberCount < group.maxMembers);
  const options = compatible.length > 0 ? compatible : groups.filter((group) => group.memberCount < group.maxMembers);

  async function review(decision: 'approved' | 'declined') {
    setBusy(true);
    try {
      await api.reviewIntake(intake.intake_id, { decision, groupId, reviewNotes: '' });
      onChanged();
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="intake-row">
      <div>
        <h3>{intake.preferred_name || intake.first_name} {intake.last_initial}. <span>{intake.member_id}</span></h3>
        <p>{intake.city ?? 'City not provided'} {intake.zip_code ? `· ${intake.zip_code}` : ''} · {intake.faith_status.replaceAll('_', ' ')} · {intake.group_interest.replaceAll('_', ' ')}</p>
        {intake.confidential_prayer_request && <p className="confidential">Confidential request: {intake.confidential_prayer_request}</p>}
        <time>{new Date(intake.created_at).toLocaleString()}</time>
      </div>
      {intake.status === 'pending' ? (
        <div className="review-controls">
          <select value={groupId} onChange={(event) => setGroupId(event.target.value)}>
            <option value="">Choose group</option>
            {options.map((group) => <option key={group.id} value={group.id}>{group.name} ({group.memberCount}/{group.maxMembers})</option>)}
          </select>
          <button className="primary small-button" type="button" disabled={busy || !groupId} onClick={() => void review('approved')}>Approve</button>
          <button className="secondary small-button" type="button" disabled={busy} onClick={() => void review('declined')}>Decline</button>
        </div>
      ) : <strong className={`status-${intake.status}`}>{intake.status}</strong>}
    </article>
  );
}

function CreateGroup({ onCreated }: { onCreated: () => void }) {
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    await api.createGroup({
      name: String(form.get('name') ?? ''),
      city: String(form.get('city') ?? ''),
      region: String(form.get('region') ?? ''),
      interest: String(form.get('interest') ?? 'regional') as GroupInterest,
      meetingUrl: String(form.get('meetingUrl') ?? ''),
      meetingAccessCode: String(form.get('meetingAccessCode') ?? ''),
      facilitatorName: String(form.get('facilitatorName') ?? '')
    });
    formElement.reset();
    onCreated();
  }

  return (
    <form className="card form-grid single" onSubmit={submit}>
      <p className="eyebrow">Group infrastructure</p>
      <h2>Create a group</h2>
      <label>Name<input name="name" required placeholder="Lake Worth Group" /></label>
      <label>City<input name="city" /></label>
      <label>Region<input name="region" placeholder="South Florida" /></label>
      <label>Interest
        <select name="interest" defaultValue="regional">
          <option value="regional">Regional</option><option value="veterans">Veterans</option><option value="single_dads">Single dads</option>
          <option value="grieving">Grieving</option><option value="seeking_jesus">Seeking Jesus</option><option value="returning_to_jesus">Returning to Jesus</option>
        </select>
      </label>
      <label>Meeting URL<input name="meetingUrl" type="url" placeholder="https://…" /></label>
      <label>Meeting access code<input name="meetingAccessCode" /></label>
      <label>Facilitator name<input name="facilitatorName" /></label>
      <button className="primary" type="submit">Create group</button>
    </form>
  );
}

function DevotionalEditor() {
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    await api.createDevotional({
      date: String(form.get('date') ?? ''),
      title: String(form.get('title') ?? ''),
      scriptureReference: String(form.get('scriptureReference') ?? ''),
      scriptureText: String(form.get('scriptureText') ?? ''),
      songTitle: String(form.get('songTitle') ?? ''),
      songUrl: String(form.get('songUrl') ?? ''),
      imageUrl: String(form.get('imageUrl') ?? ''),
      reflection: String(form.get('reflection') ?? ''),
      discussionQuestions: String(form.get('discussionQuestions') ?? '').split('\n').map((line) => line.trim()).filter(Boolean)
    });
    formElement.reset();
  }

  return (
    <form className="card form-grid single" onSubmit={submit}>
      <p className="eyebrow">Daily bread</p>
      <h2>Publish devotional</h2>
      <label>Date<input name="date" required type="date" /></label>
      <label>Title<input name="title" required /></label>
      <label>Scripture reference<input name="scriptureReference" required placeholder="Romans 10:15" /></label>
      <label>Scripture text<textarea name="scriptureText" required rows={3} /></label>
      <label>Song title<input name="songTitle" /></label>
      <label>Song URL<input name="songUrl" type="url" /></label>
      <label>Image URL<input name="imageUrl" type="url" /></label>
      <label>Reflection<textarea name="reflection" required rows={5} /></label>
      <label>Discussion questions <span>one per line</span><textarea name="discussionQuestions" required rows={3} /></label>
      <button className="primary" type="submit">Publish</button>
    </form>
  );
}

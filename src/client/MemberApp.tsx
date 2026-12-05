import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { Dashboard, PrayerRequest, ResourceItem, Testimony } from '../shared/types';
import { api, ApiClientError, type GroupMessage } from './api';
import { ThemePicker } from './ThemePicker';

type Tab = 'today' | 'prayer' | 'group' | 'stories' | 'resources' | 'help';

const discipleshipPaths = [
  {
    title: 'Seeking Christ',
    text: 'Start with the Gospel, the life of Jesus, and simple daily prayer. You do not need to clean yourself up first.'
  },
  {
    title: 'New believer',
    text: 'Build the rhythms: scripture each morning, honest brotherhood, prayer, repentance, and obedience one step at a time.'
  },
  {
    title: 'Coming back',
    text: 'No shame. Return to Christ, tell the truth, reconnect with brothers, and let grace rebuild your life.'
  }
];

export function MemberApp({ onLogout }: { onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>('today');
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(() => {
    api.dashboard().then(setDashboard).catch((cause) => {
      setError(cause instanceof ApiClientError ? cause.message : 'Could not load your dashboard.');
    });
  }, []);

  useEffect(loadDashboard, [loadDashboard]);

  async function logout() {
    await api.logout().catch(() => undefined);
    onLogout();
  }

  if (error) return <main className="center-shell"><p className="error-card">{error}</p></main>;
  if (!dashboard) return <main className="center-shell"><div className="loading-mark" /></main>;

  return (
    <main className="app-shell">
      <header className="app-header">
        <div className="app-brand"><span className="mark" aria-hidden="true">✝</span> <span>Ten15</span></div>
        <div className="header-actions"><ThemePicker /><button className="text-button" type="button" onClick={() => void logout()}>Sign out</button></div>
      </header>

      <nav className="tabs" aria-label="Member sections">
        {(['today', 'prayer', 'group', 'stories', 'resources', 'help'] as Tab[]).map((item) => (
          <button key={item} className={tab === item ? 'active' : ''} type="button" aria-pressed={tab === item} onClick={() => setTab(item)}>{item}</button>
        ))}
      </nav>

      {dashboard.unreadNotice && <p className="notice">{dashboard.unreadNotice}</p>}
      {tab === 'today' && <Today dashboard={dashboard} />}
      {tab === 'prayer' && <PrayerBoard />}
      {tab === 'group' && <GroupRoom dashboard={dashboard} onChanged={loadDashboard} />}
      {tab === 'stories' && <Stories />}
      {tab === 'resources' && <Resources />}
      {tab === 'help' && <Help />}
    </main>
  );
}

function Today({ dashboard }: { dashboard: Dashboard }) {
  const devotional = dashboard.devotional;
  return (
    <section className="stack">
      <div className="card devotional-card">
        <p className="eyebrow">Today · 5:30 AM devotional</p>
        {devotional ? (
          <>
            <h1>{devotional.title}</h1>
            <blockquote>
              <p>“{devotional.scriptureText}”</p>
              <cite>{devotional.scriptureReference}</cite>
            </blockquote>
            {devotional.songTitle && <p className="song">Worship: {devotional.songUrl ? <a href={devotional.songUrl} target="_blank" rel="noreferrer">{devotional.songTitle}</a> : devotional.songTitle}</p>}
            <p>{devotional.reflection}</p>
            <h3>Discussion at 10:15</h3>
            <ul>{devotional.discussionQuestions.map((question) => <li key={question}>{question}</li>)}</ul>
          </>
        ) : <p>No devotional has been published yet. Your facilitator will share today’s reading in the group.</p>}
      </div>

      <div className="card">
        <p className="eyebrow">Meeting cadence</p>
        <h2>10:15 AM Eastern</h2>
        <ol className="cadence">
          <li>Open in prayer</li>
          <li>Read the devotional aloud</li>
          <li>Round-robin sharing</li>
          <li>Prayer request after each share</li>
          <li>Close in prayer</li>
        </ol>
        {dashboard.group?.meetingUrl ? (
          <a className="primary link-button" href={dashboard.group.meetingUrl} target="_blank" rel="noreferrer">Join your group meeting</a>
        ) : <p className="muted">Your meeting link appears here after group assignment.</p>}
      </div>
    </section>
  );
}

function PrayerBoard() {
  const [requests, setRequests] = useState<PrayerRequest[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api.prayerBoard().then((payload) => setRequests(payload.requests)).catch((cause) => setError(cause instanceof ApiClientError ? cause.message : 'Could not load prayer board.'));
  }, []);
  useEffect(load, [load]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    await api.createPrayerRequest(String(form.get('body') ?? ''), String(form.get('visibility') ?? 'group') as PrayerRequest['visibility']);
    formElement.reset();
    load();
  }

  return (
    <section className="stack">
      <form className="card form-grid single" onSubmit={submit}>
        <p className="eyebrow">Prayer board</p>
        <h2>What can we pray over?</h2>
        <label>Prayer request<textarea name="body" required rows={4} maxLength={2000} /></label>
        <label>Visibility
          <select name="visibility" defaultValue="group">
            <option value="private">Private — leadership only</option>
            <option value="group">My group</option>
            <option value="regional">Regional board</option>
            <option value="national">National board</option>
          </select>
        </label>
        <button className="primary" type="submit">Submit prayer request</button>
        <p className="fine-print">Public requests are held for moderation. Private requests never appear on the board.</p>
      </form>
      {error && <p className="error-card">{error}</p>}
      {requests.length === 0 ? <div className="card"><p>No prayer requests yet.</p></div> : requests.map((request) => <PrayerCard key={request.id} request={request} onChanged={load} />)}
    </section>
  );
}

function PrayerCard({ request, onChanged }: { request: PrayerRequest; onChanged: () => void }) {
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    await api.addPrayerUpdate(request.id, String(form.get('body') ?? ''), form.get('isPraise') === 'on');
    formElement.reset();
    onChanged();
  }

  return (
    <article className="card prayer-card">
      <div className="card-meta"><strong>{request.memberDisplayName}</strong><span>{new Date(request.createdAt).toLocaleString()}</span><span>{request.visibility}{request.status === 'pending' ? ' · pending review' : ''}</span></div>
      <p>{request.body}</p>
      {request.updates.map((update) => <p key={update.id} className={update.isPraise ? 'praise' : 'update'}>{update.isPraise ? 'Praise: ' : 'Update: '}{update.body}</p>)}
      <form onSubmit={submit} className="inline-form">
        <input name="body" placeholder="Add an update or praise report" required maxLength={1200} />
        <label><input type="checkbox" name="isPraise" /> Praise</label>
        <button type="submit" className="secondary small-button">Add</button>
      </form>
    </article>
  );
}

function GroupRoom({ dashboard }: { dashboard: Dashboard; onChanged: () => void }) {
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const group = dashboard.group;

  const load = useCallback(() => {
    if (!group) return;
    api.groupMessages().then((payload) => setMessages(payload.messages)).catch((cause) => setError(cause instanceof ApiClientError ? cause.message : 'Could not load group messages.'));
  }, [group]);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 15_000);
    return () => window.clearInterval(timer);
  }, [load]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    await api.postGroupMessage(String(form.get('body') ?? ''));
    formElement.reset();
    load();
  }

  if (!group) {
    return <section className="card"><h2>No group yet.</h2><p>Your intake is awaiting administrative review and assignment. Groups never exceed six men.</p></section>;
  }

  return (
    <section className="stack">
      <div className="card">
        <p className="eyebrow">{group.id}</p>
        <h1>{group.name}</h1>
        <p>{group.city ?? group.region ?? 'Regional group'} · {group.memberCount} of {group.maxMembers} seats filled</p>
        {group.facilitatorName && <p>Facilitator: {group.facilitatorName}</p>}
        {group.meetingAccessCode && <p className="credential-inline">Meeting access code: <strong>{group.meetingAccessCode}</strong></p>}
      </div>
      <div className="card chat-card">
        <h2>Group chat</h2>
        {error && <p className="form-error">{error}</p>}
        <div className="messages">
          {messages.length === 0 ? <p className="muted">No messages yet. Open with encouragement or a prayer.</p> : messages.map((message) => (
            <div className="message" key={message.id}><strong>{message.member_display_name}</strong><p>{message.body}</p><time>{new Date(message.created_at).toLocaleString()}</time></div>
          ))}
        </div>
        <form className="inline-form" onSubmit={submit}>
          <input name="body" required maxLength={1200} placeholder="Write to your brothers" />
          <button className="primary small-button" type="submit">Send</button>
        </form>
      </div>
    </section>
  );
}

function Stories() {
  const [testimonies, setTestimonies] = useState<Testimony[]>([]);
  const load = useCallback(() => { void api.testimonies().then((payload) => setTestimonies(payload.testimonies)); }, []);
  useEffect(load, [load]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    await api.createTestimony(String(form.get('title') ?? ''), String(form.get('body') ?? ''));
    formElement.reset();
    load();
  }

  return (
    <section className="stack">
      <form className="card form-grid single" onSubmit={submit}>
        <p className="eyebrow">Testimonies</p>
        <h2>What has God done?</h2>
        <label>Title<input name="title" required maxLength={120} /></label>
        <label>Your testimony<textarea name="body" required rows={5} maxLength={4000} /></label>
        <button className="primary" type="submit">Submit for review</button>
      </form>
      {testimonies.length === 0 ? <div className="card"><p>No public testimonies yet.</p></div> : testimonies.map((testimony) => (
        <article className="card" key={testimony.id}><p className="eyebrow">{testimony.memberDisplayName}</p><h2>{testimony.title}</h2><p>{testimony.body}</p></article>
      ))}
    </section>
  );
}

function Resources() {
  const [resources, setResources] = useState<ResourceItem[]>([]);
  useEffect(() => { void api.resources().then((payload) => setResources(payload.resources)); }, []);
  return (
    <section className="stack">
      <div className="card"><p className="eyebrow">Discipleship</p><h1>Choose your next step.</h1><div className="path-grid">{discipleshipPaths.map((path) => <div key={path.title}><h3>{path.title}</h3><p>{path.text}</p></div>)}</div></div>
      {resources.map((resource) => (
        <article className="card resource" key={resource.id}>
          <p className="eyebrow">{resource.category.replace('_', ' ')}</p>
          <h2>{resource.title}</h2>
          <p>{resource.description}</p>
          <div className="actions left">
            {resource.url && <a className="secondary link-button" href={resource.url} target="_blank" rel="noreferrer">Open resource</a>}
            {resource.phone && <a className="primary link-button" href={`tel:${resource.phone}`}>Call or text {resource.phone}</a>}
          </div>
        </article>
      ))}
    </section>
  );
}

function Help() {
  return (
    <section className="stack">
      <div className="card crisis-card">
        <p className="eyebrow">I need help now</p>
        <h1>You are not alone.</h1>
        <p>If you might harm yourself or someone else, call or text <strong>988</strong> now. If there is immediate danger, call <strong>911</strong>.</p>
        <div className="actions left"><a className="primary link-button" href="tel:988">Call or text 988</a><a className="secondary link-button" href="tel:911">Call 911</a></div>
      </div>
      <div className="card">
        <h2>Basic needs</h2>
        <p>For food, shelter, utilities, or local support, call 211 or search FindHelp by ZIP code.</p>
        <div className="actions left"><a className="secondary link-button" href="tel:211">Call 211</a><a className="secondary link-button" href="https://www.findhelp.org/" target="_blank" rel="noreferrer">Find local help</a></div>
      </div>
      <div className="card">
        <h2>Ask for prayer</h2>
        <p>Use the Prayer tab and choose “Private — leadership only” if you need confidential prayer and follow-up.</p>
      </div>
    </section>
  );
}

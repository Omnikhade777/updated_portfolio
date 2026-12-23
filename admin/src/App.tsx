import { useCallback, useEffect, useState } from 'react';
import { API_URL, api, get, post, setCsrf, setOnUnauthorized, SITE_URL } from './api';
import { COLLECTION_DEFS } from './defs';
import { AccountPage, AnalyticsPage, MediaPage, MessagesPage, Overview, ResumePage } from './pages/Other';
import { BlockEditor, BlocksPage, CollectionPage, SectionsPage, SettingsPage } from './pages/Editors';
import { ErrorBox, TextIn, useAction, useUi } from './ui';

const useHash = () => {
  const [h, setH] = useState(location.hash || '#/');
  useEffect(() => { const f = () => { setH(location.hash || '#/'); window.scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return h.replace(/^#/, '').split('?')[0]!.split('/').filter(Boolean);
};

function Login({ onDone }: { onDone: (u: { email: string }) => void }) {
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const act = useAction();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await act.run(() => api('POST', '/auth/login', { email, password }, { quiet401: true }));
    if (r) { setCsrf(r.csrfToken); onDone(r.user); }
  };
  return (
    <div className="login"><form className="card" onSubmit={submit}>
      <h1 style={{ marginBottom: 4 }}>Portfolio admin</h1><p className="hint" style={{ marginTop: 0 }}>Sign in to manage your site.</p>
      <ErrorBox error={act.error} />
      <TextIn label="Email" type="email" value={email} onChange={setEmail} />
      <TextIn label="Password" type="password" value={password} onChange={setPassword} />
      <button className="btn pri" style={{ width: '100%', justifyContent: 'center' }} disabled={act.busy || !email || !password}>{act.busy ? 'Signing in…' : 'Sign in'}</button>
    </form></div>
  );
}

function Shell({ user, onLogout }: { user: { email: string }; onLogout: () => void }) {
  const [a, b, c] = useHash();
  const [unread, setUnread] = useState(0);
  const refresh = useCallback(() => { get<any>('/messages?pageSize=1&read=false').then((r) => setUnread(r.total)).catch(() => {}); }, []);
  useEffect(() => { refresh(); addEventListener('om-refresh', refresh); return () => removeEventListener('om-refresh', refresh); }, [refresh]);
  const link = (href: string, label: string, on: boolean, badge?: number) => <a key={href} href={href} className={on ? 'on' : ''}>{label}{!!badge && <span className="badge">{badge}</span>}</a>;
  let page;
  if (!a) page = <Overview />;
  else if (a === 'blocks') page = b ? <BlockEditor k={b} /> : <BlocksPage />;
  else if (a === 'settings') page = <SettingsPage k={b} />;
  else if (a === 'sections') page = <SectionsPage />;
  else if (a === 'c' && b) page = <CollectionPage path={b} id={c} />;
  else if (a === 'media') page = <MediaPage />;
  else if (a === 'resume') page = <ResumePage />;
  else if (a === 'messages') page = <MessagesPage id={b} />;
  else if (a === 'activity') page = <AnalyticsPage />;
  else if (a === 'account') page = <AccountPage email={user.email} />;
  else page = <div className="empty">Page not found.</div>;
  return (
    <div className="app">
      <aside className="side">
        <div className="brand">Portfolio admin<small>{user.email}</small></div>
        <nav className="nav" aria-label="Main">
          {link('#/', 'Overview', !a)}
          <div className="nav-g">Content</div>
          {link('#/blocks', 'Page content', a === 'blocks')}
          {link('#/sections', 'Sections', a === 'sections')}
          {COLLECTION_DEFS.map((d) => link(`#/c/${d.path}`, d.label, a === 'c' && b === d.path))}
          <div className="nav-g">Site</div>
          {link('#/media', 'Media library', a === 'media')}
          {link('#/resume', 'Resume', a === 'resume')}
          {link('#/settings', 'Settings', a === 'settings')}
          <div className="nav-g">Inbox</div>
          {link('#/messages', 'Messages', a === 'messages', unread)}
          {link('#/activity', 'Activity', a === 'activity')}
        </nav>
        <div className="foot">
          <a href={SITE_URL} target="_blank" rel="noreferrer">View site ↗</a>
          <a href="#/account">Account</a>
          <button className="btn sm" onClick={onLogout}>Sign out</button>
        </div>
      </aside>
      <main className="main" id="main">{page}</main>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<{ email: string } | null | undefined>(undefined);
  const { toast } = useUi();
  useEffect(() => {
    setOnUnauthorized(() => { setUser(null); toast('Your session ended. Please sign in again.', true); });
    api('GET', '/auth/me', undefined, { quiet401: true }).then((r) => { setCsrf(r.csrfToken); setUser(r.user); }).catch(() => setUser(null));
  }, [toast]);
  if (user === undefined) return <div className="login"><span className="hint">Loading…</span></div>;
  if (!user) return <Login onDone={setUser} />;
  return <Shell user={user} onLogout={async () => { await post('/auth/logout').catch(() => {}); setCsrf(''); setUser(null); location.hash = '#/'; }} />;
}
void API_URL;

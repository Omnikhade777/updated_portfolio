import { useRef, useState } from 'react';
import { API_URL, del, fileUrl, get, patch, post, put, upload, SITE_URL, type Media } from '../api';
import { ErrorBox, fmtDate, fmtSize, Loading, MediaLibrary, MediaThumb, Modal, PageHead, Switch, TextIn, useAction, useLoad, useUi, PURPOSES } from '../ui';

const LABEL: Record<string, string> = { project: 'Projects', experience: 'Experience', caseStudy: 'Case studies', skill: 'Skills', education: 'Education', achievement: 'Achievements', service: 'Services', processStep: 'Process steps', testimonial: 'Testimonials', socialLink: 'Social links' };
const PATH: Record<string, string> = { project: 'projects', experience: 'experiences', caseStudy: 'case-studies', skill: 'skills', education: 'education', achievement: 'achievements', service: 'services', processStep: 'process-steps', testimonial: 'testimonials', socialLink: 'social-links' };
const ATYPE: Record<string, string> = { RESUME_DOWNLOAD: 'Resume downloads', CONTACT_SUBMISSION: 'Contact submissions', GITHUB_CLICK: 'GitHub clicks', LINKEDIN_CLICK: 'LinkedIn clicks', EMAIL_CLICK: 'Email clicks' };

export function Overview() {
  const { data, error } = useLoad(() => get<any>('/dashboard'), []);
  if (!data) return <><PageHead title="Overview" /><ErrorBox error={error} /><Loading /></>;
  const todo: { t: string; href: string }[] = [];
  for (const k of data.unpublishedBlocks) todo.push({ t: `“${k}” content is not published yet`, href: `#/blocks/${k}` });
  for (const k of data.blocksWithUnpublishedChanges) if (!data.unpublishedBlocks.includes(k)) todo.push({ t: `“${k}” has unpublished changes`, href: `#/blocks/${k}` });
  if (!data.resume.hasFile) todo.push({ t: 'No resume uploaded', href: '#/resume' });
  if (data.messages.failedNotifications) todo.push({ t: `${data.messages.failedNotifications} message email(s) failed to send`, href: '#/messages' });
  const draftProjects = data.content.project.draft;
  if (draftProjects) todo.push({ t: `${draftProjects} project draft(s) waiting to be filled and published`, href: '#/c/projects' });
  return (
    <>
      <PageHead title="Overview" sub="What is live, what needs attention.">
        <a className="btn" href={SITE_URL} target="_blank" rel="noreferrer">View site ↗</a>
        <a className="btn" href={`${SITE_URL}/?preview=1`} target="_blank" rel="noreferrer">Preview drafts ↗</a>
      </PageHead>
      {todo.length > 0 && <div className="alert warn"><b>To do</b><ul>{todo.map((t) => <li key={t.t}><a href={t.href}>{t.t}</a></li>)}</ul></div>}
      <div className="grid g3" style={{ marginBottom: 14 }}>
        <a href="#/messages" className="card stat" style={{ color: 'inherit', textDecoration: 'none' }}>{data.messages.unread}<small>unread messages ({data.messages.total} total)</small></a>
        <div className="card stat">{data.analytics.totals.RESUME_DOWNLOAD ?? 0}<small>resume downloads, last 30 days</small></div>
        <div className="card stat">{data.analytics.totals.CONTACT_SUBMISSION ?? 0}<small>contact submissions, last 30 days</small></div>
      </div>
      <div className="card scroll"><h2 style={{ marginBottom: 8 }}>Content</h2>
        <table className="tbl"><thead><tr><th>Type</th><th>Published</th><th>Draft</th><th>Hidden</th></tr></thead>
          <tbody>{Object.entries(data.content).map(([k, c]: any) => <tr key={k}><td><a href={`#/c/${PATH[k]}`}>{LABEL[k] ?? k}</a></td><td>{c.published}</td><td>{c.draft}</td><td>{c.hidden}</td></tr>)}</tbody></table>
      </div>
      {data.messages.recent.length > 0 && <div className="card"><h2 style={{ marginBottom: 8 }}>Recent messages</h2>
        {data.messages.recent.map((m: any) => <div key={m.id} className="row" style={{ justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--line)' }}><a href={`#/messages/${m.id}`}><b>{m.name}</b> · {m.subject || '(no subject)'}</a><span className="hint">{fmtDate(m.createdAt)}</span></div>)}
      </div>}
    </>
  );
}

/* ================= media ================= */
export function MediaPage() {
  const [sel, setSel] = useState<Media | null>(null);
  const [n, setN] = useState(0);
  return (
    <>
      <PageHead title="Media library" sub="Images and documents. Replacing a file keeps its place everywhere it is used." />
      <div className="card"><MediaLibrary key={n} onPick={(m) => setSel(m)} /></div>
      {sel && <MediaDetail id={sel.id} onClose={() => setSel(null)} onChanged={() => setN(n + 1)} />}
    </>
  );
}
function MediaDetail({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const { data, error, reload } = useLoad(() => get<any>(`/media/${id}`), [id]);
  const [alt, setAlt] = useState<string | null>(null);
  const act = useAction();
  const { confirm } = useUi();
  const ref = useRef<HTMLInputElement>(null);
  if (!data) return <Modal title="File" onClose={onClose}><ErrorBox error={error} /><Loading /></Modal>;
  const usage: any[] = data.usage ?? [];
  const replace = async (f?: File) => { if (!f) return; const fd = new FormData(); fd.append('file', f); await act.run(() => upload(`/media/${id}/replace`, fd), 'File replaced'); reload(); onChanged(); };
  const remove = async () => {
    const force = usage.length > 0;
    if (!(await confirm(force ? `Used in ${usage.length} place(s). Delete anyway? References will be cleared.` : 'Delete this file permanently?', 'Delete'))) return;
    const r = await act.run(() => del(`/media/${id}${force ? '?force=true' : ''}`), 'Deleted');
    if (r) { onChanged(); onClose(); }
  };
  return (
    <Modal title={data.originalName} onClose={onClose}>
      <ErrorBox error={act.error} />
      <div className="grid g2">
        <div><MediaThumb m={data} /><p className="hint">{data.mimeType} · {fmtSize(data.sizeBytes)}{data.width ? ` · ${data.width}×${data.height}` : ''} · {data.purpose.toLowerCase()}{data.isPrivate ? ' · private' : ''}</p>
          {data.isPrivate || data.mimeType === 'application/pdf' ? <a className="btn sm" href={fileUrl(id)} target="_blank" rel="noreferrer">Open file ↗</a> : null}</div>
        <div>
          <TextIn label="Alt text (describe the image)" value={alt ?? data.altText} onChange={setAlt} max={300} />
          <div className="row"><button className="btn" disabled={act.busy || alt === null} onClick={async () => { await act.run(() => put(`/media/${id}`, { altText: alt }), 'Saved'); reload(); onChanged(); }}>Save alt text</button>
            <input ref={ref} type="file" hidden onChange={(e) => replace(e.target.files?.[0])} /><button className="btn" disabled={act.busy} onClick={() => ref.current?.click()}>Replace file</button>
            <button className="btn dng" disabled={act.busy} onClick={remove}>Delete</button></div>
          <h3 style={{ margin: '16px 0 6px' }}>Used in</h3>
          {usage.length === 0 ? <span className="hint">Not used anywhere.</span> : <ul style={{ margin: 0, paddingLeft: 18 }}>{usage.map((u, i) => <li key={i}>{u.type}: {u.label ?? u.id}{u.field ? ` (${u.field})` : ''}</li>)}</ul>}
        </div>
      </div>
    </Modal>
  );
}

/* ================= resume ================= */
export function ResumePage() {
  const { data, error, reload } = useLoad(() => get<any>('/resume'), []);
  const act = useAction();
  const { confirm } = useUi();
  const ref = useRef<HTMLInputElement>(null);
  if (!data) return <><PageHead title="Resume" /><ErrorBox error={error} /><Loading /></>;
  const s = data.settings;
  const up = async (f?: File) => { if (!f) return; const fd = new FormData(); fd.append('file', f); await act.run(() => upload('/resume', fd), 'Resume uploaded'); reload(); };
  const toggle = async (k: string, v: boolean) => { await act.run(() => put('/resume/settings', { [k]: v }), 'Saved'); reload(); };
  return (
    <>
      <PageHead title="Resume" sub="The PDF is private. Visitors only get it through the download and preview buttons." />
      <ErrorBox error={act.error ?? error} />
      <div className="card">
        {data.file ? (
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <div><b>{data.file.originalName}</b><div className="hint">{fmtSize(data.file.sizeBytes)} · uploaded {fmtDate(data.file.updatedAt)} · {data.downloads} download(s)</div></div>
            <div className="row"><a className="btn" href={fileUrl(data.file.id)} target="_blank" rel="noreferrer">Open ↗</a>
              <input ref={ref} type="file" accept="application/pdf" hidden onChange={(e) => up(e.target.files?.[0])} /><button className="btn" disabled={act.busy} onClick={() => ref.current?.click()}>Replace PDF</button>
              <button className="btn dng" onClick={async () => { if (await confirm('Remove the resume file?', 'Remove')) { await act.run(() => del('/resume'), 'Removed'); reload(); } }}>Remove</button></div>
          </div>
        ) : (
          <div className="empty">No resume uploaded yet.<br /><input ref={ref} type="file" accept="application/pdf" hidden onChange={(e) => up(e.target.files?.[0])} /><button className="btn pri" style={{ marginTop: 10 }} disabled={act.busy} onClick={() => ref.current?.click()}>Upload PDF</button></div>
        )}
      </div>
      <div className="card"><h2 style={{ marginBottom: 10 }}>Visibility</h2>
        <Switch label="Show resume buttons on the site" value={s.enabled} onChange={(v) => toggle('enabled', v)} />
        <Switch label="Allow preview in the browser" value={s.showPreview} onChange={(v) => toggle('showPreview', v)} />
        <p className="hint">Button text and the downloaded file name are under <a href="#/settings/resume">Settings → Resume</a>.</p></div>
    </>
  );
}

/* ================= messages ================= */
export function MessagesPage({ id }: { id?: string }) {
  const [q, setQ] = useState(''); const [read, setRead] = useState(''); const [page, setPage] = useState(1);
  const { data, error, reload } = useLoad(() => get<any>(`/messages?page=${page}${read ? `&read=${read}` : ''}${q ? `&q=${encodeURIComponent(q)}` : ''}`), [q, read, page]);
  const [checked, setChecked] = useState<string[]>([]);
  const act = useAction();
  const { confirm } = useUi();
  const bulk = async (action: 'read' | 'unread' | 'delete') => {
    if (action === 'delete' && !(await confirm(`Delete ${checked.length} message(s) permanently?`, 'Delete'))) return;
    await act.run(() => post('/messages/bulk', { ids: checked, action })); setChecked([]); reload();
  };
  return (
    <>
      <PageHead title="Messages" sub={data ? `${data.total} shown · ${data.unread} unread` : undefined} />
      <ErrorBox error={error ?? act.error} />
      <div className="card">
        <div className="tools">
          <input placeholder="Search name, email, text…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search" />
          <select value={read} onChange={(e) => { setRead(e.target.value); setPage(1); }} aria-label="Filter"><option value="">All</option><option value="false">Unread</option><option value="true">Read</option></select>
          <span style={{ flex: 1 }} />
          {checked.length > 0 && <><button className="btn sm" onClick={() => bulk('read')}>Mark read</button><button className="btn sm" onClick={() => bulk('unread')}>Mark unread</button><button className="btn sm dng" onClick={() => bulk('delete')}>Delete</button></>}
        </div>
        {!data ? <Loading /> : data.items.length === 0 ? <div className="empty">No messages.</div> : (
          <div className="scroll"><table className="tbl"><thead><tr><th><input type="checkbox" aria-label="Select all" checked={checked.length === data.items.length} onChange={(e) => setChecked(e.target.checked ? data.items.map((m: any) => m.id) : [])} /></th><th>From</th><th>Subject</th><th>Type</th><th>Email sent</th><th>Received</th></tr></thead>
            <tbody>{data.items.map((m: any) => (
              <tr key={m.id} className={m.isRead ? '' : 'unread'}>
                <td><input type="checkbox" aria-label={`Select ${m.name}`} checked={checked.includes(m.id)} onChange={(e) => setChecked(e.target.checked ? [...checked, m.id] : checked.filter((x) => x !== m.id))} /></td>
                <td><a href={`#/messages/${m.id}`}>{m.name}</a><div className="hint">{m.email}</div></td><td>{m.subject || '—'}</td><td>{m.inquiryType}</td>
                <td><span className={'pill ' + (m.notificationStatus === 'SENT' ? 'ok' : m.notificationStatus === 'FAILED' ? 'bad' : '')}>{m.notificationStatus.toLowerCase()}</span></td><td>{fmtDate(m.createdAt)}</td></tr>))}</tbody></table></div>
        )}
        {data && data.total > data.pageSize && <div className="row" style={{ justifyContent: 'center', marginTop: 12 }}><button className="btn sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span className="hint">Page {page}</span><button className="btn sm" disabled={page * data.pageSize >= data.total} onClick={() => setPage(page + 1)}>Next</button></div>}
      </div>
      {id && <MessageModal id={id} onClose={() => { location.hash = '#/messages'; reload(); window.dispatchEvent(new Event('om-refresh')); }} />}
    </>
  );
}
function MessageModal({ id, onClose }: { id: string; onClose: () => void }) {
  const { data, error, setData } = useLoad(async () => { const m = await get<any>(`/messages/${id}`); if (!m.isRead) await patch(`/messages/${id}`, { isRead: true }); return m; }, [id]);
  const act = useAction();
  const { confirm } = useUi();
  return (
    <Modal title={data?.subject || 'Message'} onClose={onClose}>
      <ErrorBox error={error ?? act.error} />
      {!data ? <Loading /> : <>
        <p style={{ marginTop: 0 }}><b>{data.name}</b> · <a href={`mailto:${data.email}`}>{data.email}</a><br /><span className="hint">{fmtDate(data.createdAt)} · {data.inquiryType}</span></p>
        <div className="msg">{data.message}</div>
        <p className="hint">Notification email: <span className={'pill ' + (data.notificationStatus === 'SENT' ? 'ok' : data.notificationStatus === 'FAILED' ? 'bad' : '')}>{data.notificationStatus.toLowerCase()}</span>{data.notificationError ? ` (${data.notificationError})` : ''}</p>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="row"><a className="btn pri" href={`mailto:${data.email}?subject=Re: ${encodeURIComponent(data.subject ?? '')}`}>Reply by email</a>
            <button className="btn" disabled={act.busy} onClick={async () => { const r = await act.run(() => post(`/messages/${id}/resend-notification`), 'Notification attempted'); if (r) setData(r); }}>Resend notification</button></span>
          <button className="btn dng" onClick={async () => { if (await confirm('Delete this message?', 'Delete')) { await act.run(() => del(`/messages/${id}`)); onClose(); } }}>Delete</button>
        </div></>}
    </Modal>
  );
}

/* ================= analytics ================= */
export function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const { data, error } = useLoad(() => get<any>(`/analytics?days=${days}`), [days]);
  return (
    <>
      <PageHead title="Activity" sub="Counts only: resume downloads, contact submissions and GitHub, LinkedIn and email clicks. No visitor data is stored.">
        <select className="inp" style={{ width: 'auto', padding: '7px 10px', background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 8 }} value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Range"><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></select>
      </PageHead>
      <ErrorBox error={error} />
      {!data ? <Loading /> : <div className="grid g2">{Object.keys(ATYPE).map((t) => {
        const max = Math.max(1, ...data.series.map((s: any) => s.counts[t]));
        return (
          <div className="card" key={t}><div className="stat">{data.totals[t]}<small>{ATYPE[t]}</small></div>
            <div className="bars" role="img" aria-label={`${ATYPE[t]} per day`} style={{ marginTop: 10 }}>{data.series.map((s: any) => <i key={s.date} title={`${s.date}: ${s.counts[t]}`} style={{ height: `${(s.counts[t] / max) * 100}%`, opacity: s.counts[t] ? 0.9 : 0.2 }} />)}</div>
            <div className="row hint" style={{ justifyContent: 'space-between' }}><span>{data.series[0]?.date}</span><span>{data.series[data.series.length - 1]?.date}</span></div></div>);
      })}</div>}
    </>
  );
}

/* ================= account ================= */
export function AccountPage({ email }: { email: string }) {
  const [cur, setCur] = useState(''); const [n1, setN1] = useState(''); const [n2, setN2] = useState('');
  const act = useAction();
  const mismatch = n2 !== '' && n1 !== n2;
  return (
    <>
      <PageHead title="Account" sub={`Signed in as ${email}`} />
      <div className="card" style={{ maxWidth: 480 }}>
        <h2 style={{ marginBottom: 10 }}>Change password</h2>
        <ErrorBox error={act.error} />
        <TextIn label="Current password" type="password" value={cur} onChange={setCur} />
        <TextIn label="New password" type="password" value={n1} onChange={setN1} hint="At least 12 characters. Other devices are signed out." />
        <TextIn label="Repeat new password" type="password" value={n2} onChange={setN2} />
        {mismatch && <div className="alert bad">Passwords do not match.</div>}
        <button className="btn pri" disabled={act.busy || !cur || !n1 || mismatch || !n2} onClick={async () => { const r = await act.run(() => post('/auth/change-password', { currentPassword: cur, newPassword: n1 }), 'Password changed'); if (r) { setCur(''); setN1(''); setN2(''); } }}>Change password</button>
      </div>
    </>
  );
}
void API_URL; void PURPOSES;

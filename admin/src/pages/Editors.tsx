import { useEffect, useState } from 'react';
import { del, get, patch, post, put } from '../api';
import { BLOCK_DEFS, COLLECTION_DEFS, SETTING_DEFS, type CDef } from '../defs';
import { emptyFor, FieldsForm } from '../forms';
import { SITE_URL } from '../api';
import { ErrorBox, fmtDate, Loading, Modal, PageHead, resetSkillsCache, useAction, useLoad, useUi } from '../ui';

const nav = (h: string) => { location.hash = h; };

/* ================= content blocks ================= */
export function BlocksPage() {
  const { data, error } = useLoad(() => get<{ items: any[] }>('/blocks'), []);
  return (
    <>
      <PageHead title="Page content" sub="Edit freely. Changes stay in a draft until you publish them." />
      <ErrorBox error={error} />
      {!data ? <Loading /> : (
        <div className="grid g2">
          {data.items.map((b) => (
            <a key={b.key} href={`#/blocks/${b.key}`} className="card" style={{ color: 'inherit', textDecoration: 'none' }}>
              <h2>{BLOCK_DEFS[b.key]?.label ?? b.key}</h2>
              <p className="hint" style={{ margin: '4px 0 10px' }}>{BLOCK_DEFS[b.key]?.blurb}</p>
              {!b.published ? <span className="pill warn">Not published</span> : b.hasUnpublishedChanges ? <span className="pill warn">Unpublished changes</span> : <span className="pill ok">Live</span>}
              {b.publishedAt && <span className="hint"> · published {fmtDate(b.publishedAt)}</span>}
            </a>
          ))}
        </div>
      )}
    </>
  );
}

export function BlockEditor({ k }: { k: string }) {
  const def = BLOCK_DEFS[k];
  const { data, error, setData, reload } = useLoad(() => get<any>(`/blocks/${k}`), [k]);
  const [v, setV] = useState<Record<string, any> | null>(null);
  const [dirty, setDirty] = useState(false);
  const act = useAction();
  const { confirm } = useUi();
  useEffect(() => {
    if (!data) return;
    setV({ ...emptyFor(def.fields), ...(data.draft ?? data.published ?? {}) });
    setDirty(false);
  }, [data, def]);
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);
  if (!def) return <div className="empty">Unknown block.</div>;
  if (!v) return <><ErrorBox error={error} /><Loading /></>;
  const save = () => act.run(async () => { const r = await put(`/blocks/${k}/draft`, v); setData(r); setDirty(false); return r; }, 'Draft saved');
  const publish = () => act.run(async () => { await put(`/blocks/${k}/draft`, v); const r = await post(`/blocks/${k}/publish`); setData(r); setDirty(false); return r; }, 'Published. Live on the site now.');
  const discard = async () => { if (await confirm('Throw away your draft and go back to the published version?', 'Discard draft')) act.run(async () => { await post(`/blocks/${k}/discard`); reload(); }, 'Draft discarded'); };
  const unpublish = async () => { if (await confirm('Remove this content from the public site? Your draft is kept.', 'Unpublish')) act.run(async () => { await post(`/blocks/${k}/unpublish`); reload(); }, 'Unpublished'); };
  return (
    <>
      <PageHead title={def.label} sub={def.blurb}>
        <a className="btn" href="#/blocks">← All</a>
        <a className="btn" href={`${SITE_URL}/?preview=1`} target="_blank" rel="noreferrer">Preview drafts ↗</a>
        <History type="block" id={k} onRestored={reload} />
      </PageHead>
      <ErrorBox error={act.error} />
      <div className="card"><FieldsForm fields={def.fields} value={v} onChange={(n) => { setV(n); setDirty(true); }} /></div>
      <div className="sticky-bar">
        <span>{!data.published ? <span className="pill warn">Not published</span> : data.hasUnpublishedChanges || dirty ? <span className="pill warn">Unpublished changes</span> : <span className="pill ok">Live</span>}{dirty && <span className="hint"> unsaved edits</span>}</span>
        <span className="row">
          {data.published && <button className="btn dng" disabled={act.busy} onClick={unpublish}>Unpublish</button>}
          {data.hasUnpublishedChanges && <button className="btn" disabled={act.busy} onClick={discard}>Discard draft</button>}
          <button className="btn" disabled={act.busy || !dirty} onClick={save}>Save draft</button>
          <button className="btn pri" disabled={act.busy} onClick={publish}>{act.busy ? 'Working…' : 'Publish'}</button>
        </span>
      </div>
    </>
  );
}

/* ================= revisions ================= */
export function History({ type, id, onRestored }: { type: string; id: string; onRestored: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn" onClick={() => setOpen(true)}>History</button>
      {open && <HistoryModal type={type} id={id} onClose={() => setOpen(false)} onRestored={() => { setOpen(false); onRestored(); }} />}
    </>
  );
}
function HistoryModal({ type, id, onClose, onRestored }: { type: string; id: string; onClose: () => void; onRestored: () => void }) {
  const { data, error } = useLoad(() => get<{ items: any[] }>(`/revisions?entityType=${type}&entityId=${id}`), []);
  const act = useAction();
  const { confirm, toast } = useUi();
  const restore = async (r: any) => {
    if (!(await confirm(`Restore the version from ${fmtDate(r.createdAt)}? Blocks are restored into the draft; nothing goes live until you publish.`, 'Restore'))) return;
    const res = await act.run(() => post(`/revisions/${r.id}/restore`));
    if (res) { toast(res.note ?? 'Restored'); onRestored(); }
  };
  return (
    <Modal title="Version history" onClose={onClose}>
      <ErrorBox error={error ?? act.error} />
      {!data ? <Loading /> : data.items.length === 0 ? <div className="empty">No earlier versions yet. One is saved before each change.</div> : (
        <table className="tbl"><tbody>{data.items.map((r) => (
          <tr key={r.id}><td>{fmtDate(r.createdAt)}</td><td>{r.label ?? ''}</td><td style={{ textAlign: 'right' }}><button className="btn sm" disabled={act.busy} onClick={() => restore(r)}>Restore</button></td></tr>
        ))}</tbody></table>
      )}
    </Modal>
  );
}

/* ================= settings ================= */
export function SettingsPage({ k }: { k?: string }) {
  const { data, error } = useLoad(() => get<{ items: any[] }>('/settings'), []);
  const groups = data ? [...new Set(data.items.map((i) => i.group))] : [];
  const cur = k ?? 'whatsapp';
  return (
    <>
      <PageHead title="Settings" sub="These apply to the live site as soon as you save." />
      <ErrorBox error={error} />
      {!data ? <Loading /> : (
        <div className="grid" style={{ gridTemplateColumns: 'minmax(150px,200px) minmax(0,1fr)', alignItems: 'start' }}>
          <div className="card" style={{ padding: 8 }}>
            {groups.map((g) => (
              <div key={g}><div className="nav-g">{g}</div><div className="nav">{data.items.filter((i) => i.group === g).map((i) => <a key={i.key} href={`#/settings/${i.key}`} className={cur === i.key ? 'on' : ''}>{i.label}</a>)}</div></div>
            ))}
          </div>
          <SettingEditor key={cur} k={cur} />
        </div>
      )}
    </>
  );
}
function SettingEditor({ k }: { k: string }) {
  const def = SETTING_DEFS[k];
  const { data, error, reload } = useLoad(() => get<any>(`/settings/${k}`), [k]);
  const [v, setV] = useState<Record<string, any> | null>(null);
  const [dirty, setDirty] = useState(false);
  const act = useAction();
  const { confirm } = useUi();
  useEffect(() => { if (data) { setV(structuredClone(data.value)); setDirty(false); } }, [data]);
  if (!def) return <div className="card empty">No editor for this setting.</div>;
  if (!v) return <><ErrorBox error={error} /><Loading /></>;
  const save = () => act.run(async () => { await put(`/settings/${k}`, v); reload(); }, 'Saved. Live now.');
  const reset = async () => { if (await confirm('Reset this group to the original defaults?', 'Reset')) act.run(async () => { await post(`/settings/${k}/reset`); reload(); }, 'Reset to defaults'); };
  return (
    <div>
      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}><div><h2>{data.label}</h2><span className="hint">{def.blurb}{!data.public && ' Never shown publicly.'}</span></div><History type="setting" id={k} onRestored={reload} /></div>
        <ErrorBox error={act.error} />
        <FieldsForm fields={def.fields} value={v} onChange={(n) => { setV(n); setDirty(true); }} />
      </div>
      <div className="sticky-bar"><button className="btn" onClick={reset} disabled={act.busy}>Reset to defaults</button><button className="btn pri" disabled={act.busy || !dirty} onClick={save}>{act.busy ? 'Saving…' : 'Save changes'}</button></div>
    </div>
  );
}

/* ================= sections ================= */
export function SectionsPage() {
  const { data, error, reload, setData } = useLoad(() => get<{ items: any[] }>('/sections'), []);
  const act = useAction();
  const [edit, setEdit] = useState<any>(null);
  const move = async (i: number, d: number) => {
    if (!data) return;
    const n = [...data.items]; const j = i + d; if (j < 0 || j >= n.length) return;
    [n[i], n[j]] = [n[j], n[i]]; setData({ items: n });
    await act.run(() => put('/sections/reorder', { keys: n.map((s) => s.key) }));
    reload();
  };
  const toggle = (s: any) => act.run(async () => { await patch(`/sections/${s.key}/visibility`, { isVisible: !s.isVisible }); reload(); });
  return (
    <>
      <PageHead title="Sections" sub="Order, titles, navigation labels and visibility of each part of the page." />
      <ErrorBox error={error ?? act.error} />
      {!data ? <Loading /> : (
        <div className="card scroll"><table className="tbl">
          <thead><tr><th>Order</th><th>Section</th><th>Nav label</th><th>In menu</th><th>Visible</th><th /></tr></thead>
          <tbody>{data.items.map((s, i) => (
            <tr key={s.key} className={s.isVisible ? '' : 'hid'}>
              <td><span className="row" style={{ gap: 2 }}><button className="btn sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">↑</button><button className="btn sm" disabled={i === data.items.length - 1} onClick={() => move(i, 1)} aria-label="Move down">↓</button></span></td>
              <td><b>{s.title}</b><div className="hint">{s.key}</div></td><td>{s.navLabel}</td>
              <td>{s.showInNav ? <span className="pill ok">Yes</span> : <span className="pill">No</span>}</td>
              <td><label className="switch" style={{ margin: 0 }}><input type="checkbox" checked={s.isVisible} onChange={() => toggle(s)} aria-label={`Show ${s.title}`} /></label></td>
              <td style={{ textAlign: 'right' }}><button className="btn sm" onClick={() => setEdit(s)}>Edit</button></td>
            </tr>))}</tbody></table>
          <p className="hint" style={{ margin: '10px 4px 0' }}>A visible section with no content is hidden automatically on the public site.</p>
        </div>
      )}
      {edit && <SectionModal s={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
    </>
  );
}
function SectionModal({ s, onClose, onSaved }: { s: any; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState({ title: s.title, subtitle: s.subtitle ?? '', navLabel: s.navLabel, showInNav: s.showInNav, isVisible: s.isVisible, config: s.config ?? {} });
  const act = useAction();
  const f = [
    { key: 'title', label: 'Section title', type: 'text' as const }, { key: 'subtitle', label: 'Subtitle', type: 'text' as const },
    { key: 'navLabel', label: 'Menu label', type: 'text' as const, half: true }, { key: 'showInNav', label: 'Show in menu', type: 'bool' as const },
    { key: 'isVisible', label: 'Visible on site', type: 'bool' as const },
  ];
  return (
    <Modal title={`Edit “${s.title}”`} onClose={onClose} small>
      <ErrorBox error={act.error} />
      <FieldsForm fields={f} value={v} onChange={(n) => setV(n as any)} />
      <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" onClick={onClose}>Cancel</button><button className="btn pri" disabled={act.busy} onClick={() => act.run(async () => { await put(`/sections/${s.key}`, v); onSaved(); }, 'Saved')}>Save</button></div>
    </Modal>
  );
}

/* ================= collections ================= */
export function CollectionPage({ path, id }: { path: string; id?: string }) {
  const def = COLLECTION_DEFS.find((c) => c.path === path);
  if (!def) return <div className="empty">Unknown content type.</div>;
  if (id) return <ItemEditor key={path + id} def={def} id={id} />;
  return <ItemList key={path} def={def} />;
}

function ItemList({ def }: { def: CDef }) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const { data, error, reload, setData } = useLoad(() => get<{ items: any[]; total: number }>(`/${def.path}?pageSize=100${q ? `&q=${encodeURIComponent(q)}` : ''}${status ? `&status=${status}` : ''}`), [def.path, q, status]);
  const act = useAction();
  const { confirm } = useUi();
  const reorderable = def.reorder && !q && !status;
  const after = () => { resetSkillsCache(); reload(); };
  const move = async (i: number, d: number) => {
    if (!data) return;
    const n = [...data.items]; const j = i + d; if (j < 0 || j >= n.length) return;
    [n[i], n[j]] = [n[j], n[i]]; setData({ ...data, items: n });
    await act.run(() => put(`/${def.path}/reorder`, { ids: n.map((x) => x.id) })); reload();
  };
  const remove = async (r: any) => {
    const label = def.cols[0]!.get(r);
    if (!(await confirm(`Delete “${label}”? You can restore it from its history.`, 'Delete'))) return;
    try { await act.run(() => del(`/${def.path}/${r.id}`), 'Deleted'); }
    finally { /* conflicts handled below */ }
    if (def.path === 'skill-categories' && r.skillCount > 0) { /* server returns 409 */ }
    after();
  };
  const forceDelete = async (r: any) => { if (await confirm(`This deletes the category and its ${r.skillCount} skill(s). Continue?`, 'Delete all')) { await act.run(() => del(`/${def.path}/${r.id}?force=true`), 'Deleted'); after(); } };
  return (
    <>
      <PageHead title={def.label} sub={data ? `${data.total} item${data.total === 1 ? '' : 's'}` : undefined}>
        <a className="btn pri" href={`#/c/${def.path}/new`}>+ New {def.singular}</a>
      </PageHead>
      <ErrorBox error={error ?? act.error} />
      {def.path === 'skills' && <p className="hint" style={{ marginTop: -8 }}>Tip: the public orbit and tabs follow the categories, so put each skill in the right one.</p>}
      <div className="card">
        <div className="tools">
          <input placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status"><option value="">All statuses</option><option value="PUBLISHED">Published</option><option value="DRAFT">Draft</option></select>
        </div>
        {!data ? <Loading /> : data.items.length === 0 ? <div className="empty">Nothing here yet.</div> : (
          <div className="scroll"><table className="tbl">
            <thead><tr>{reorderable && <th>Order</th>}{def.cols.map((c) => <th key={c.label}>{c.label}</th>)}<th>Status</th><th /></tr></thead>
            <tbody>{data.items.map((r, i) => (
              <tr key={r.id} className={r.isVisible === false ? 'hid' : ''}>
                {reorderable && <td><span className="row" style={{ gap: 2 }}><button className="btn sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">↑</button><button className="btn sm" disabled={i === data.items.length - 1} onClick={() => move(i, 1)} aria-label="Move down">↓</button></span></td>}
                {def.cols.map((c, ci) => <td key={c.label}>{ci === 0 ? <a href={`#/c/${def.path}/${r.id}`}><b>{c.get(r) || '(untitled)'}</b></a> : c.get(r)}</td>)}
                <td><span className={'pill ' + (r.status === 'PUBLISHED' ? 'ok' : 'warn')}>{r.status === 'PUBLISHED' ? 'Published' : 'Draft'}</span>{r.isVisible === false && <span className="pill"> Hidden</span>}{r.isConfidential && <span className="pill bad"> Confidential</span>}</td>
                <td style={{ textAlign: 'right' }}><span className="row" style={{ justifyContent: 'flex-end' }}>
                  <a className="btn sm" href={`#/c/${def.path}/${r.id}`}>Edit</a>
                  {def.path === 'skill-categories' && r.skillCount > 0 ? <button className="btn sm dng" onClick={() => forceDelete(r)}>Delete</button> : <button className="btn sm dng" onClick={() => remove(r)}>Delete</button>}
                </span></td>
              </tr>))}</tbody></table></div>
        )}
      </div>
    </>
  );
}

const OMIT_EMPTY = new Set(['slug', 'projectStatus']);
const NULL_EMPTY = new Set(['trackKey']);
function payloadFor(def: CDef, v: Record<string, any>) {
  const o: Record<string, any> = {};
  for (const f of def.fields) {
    let x = v[f.key];
    if (x === '' && OMIT_EMPTY.has(f.key)) continue;
    if (x === '' && NULL_EMPTY.has(f.key)) x = null;
    if (x === undefined) continue;
    o[f.key] = x;
  }
  return o;
}

function ItemEditor({ def, id }: { def: CDef; id: string }) {
  const isNew = id === 'new';
  const [v, setV] = useState<Record<string, any> | null>(isNew ? emptyFor(def.fields) : null);
  const [saved, setSaved] = useState<any>(null);
  const [dirty, setDirty] = useState(false);
  const act = useAction();
  const { confirm } = useUi();
  const load = () => get<any>(`/${def.path}/${id}`).then((r) => { setSaved(r); setV({ ...emptyFor(def.fields), ...r }); setDirty(false); }).catch((e) => act.setError(e));
  useEffect(() => { if (!isNew) load(); }, [id]); // eslint-disable-line
  // new skill: preselect category from ?cat=
  useEffect(() => {
    const c = new URLSearchParams(location.hash.split('?')[1] ?? '').get('cat');
    if (isNew && c) setV((x) => (x ? { ...x, categoryId: c } : x));
  }, [isNew]);
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);
  if (!v) return <><ErrorBox error={act.error} /><Loading /></>;
  const save = async (status?: 'PUBLISHED' | 'DRAFT') => {
    const body = payloadFor(def, status ? { ...v, status } : v);
    const r = await act.run(() => (isNew ? post(`/${def.path}`, body) : put(`/${def.path}/${id}`, body)), status === 'PUBLISHED' ? 'Saved and published' : 'Saved');
    if (!r) return;
    resetSkillsCache(); setDirty(false);
    if (isNew) nav(`#/c/${def.path}/${r.id}`); else { setSaved(r); setV({ ...emptyFor(def.fields), ...r }); }
  };
  const remove = async () => { if (await confirm('Delete this item? You can restore it from its history.', 'Delete')) { const r = await act.run(() => del(`/${def.path}/${id}`), 'Deleted'); if (r) { resetSkillsCache(); nav(`#/c/${def.path}`); } } };
  const dup = async () => { const r = await act.run(() => post(`/${def.path}/${id}/duplicate`), 'Duplicated as a draft'); if (r) nav(`#/c/${def.path}/${r.id}`); };
  const title = isNew ? `New ${def.singular}` : (def.cols[0]!.get(saved ?? v) || def.label);
  return (
    <>
      <PageHead title={title} sub={isNew ? undefined : saved?.status === 'PUBLISHED' ? 'Published' : 'Draft: not shown on the public site'}>
        <a className="btn" href={`#/c/${def.path}`}>← {def.label}</a>
        {!isNew && <button className="btn" onClick={dup}>Duplicate</button>}
        {!isNew && <History type={def.fields.length ? entityType(def.path) : ''} id={id} onRestored={load} />}
      </PageHead>
      <ErrorBox error={act.error} />
      {v.isConfidential && <div className="alert warn">Confidential: screenshots, repository and demo links are hidden publicly. Do not put client names, data, algorithms or workflows in any text field.</div>}
      <div className="card"><FieldsForm fields={def.fields} value={v} onChange={(n) => { setV(n); setDirty(true); }} /></div>
      <div className="sticky-bar">
        <span>{dirty ? <span className="pill warn">Unsaved changes</span> : <span className="hint">All changes saved</span>}</span>
        <span className="row">
          {!isNew && <button className="btn dng" disabled={act.busy} onClick={remove}>Delete</button>}
          <button className="btn" disabled={act.busy} onClick={() => save()}>{isNew ? 'Create' : 'Save'}</button>
          {'status' in v && v.status !== 'PUBLISHED' && <button className="btn pri" disabled={act.busy} onClick={() => save('PUBLISHED')}>Save &amp; publish</button>}
          {'status' in v && v.status === 'PUBLISHED' && !isNew && <button className="btn" disabled={act.busy} onClick={() => save('DRAFT')}>Save &amp; unpublish</button>}
        </span>
      </div>
    </>
  );
}
const entityType = (path: string) => ({ experiences: 'experience', 'case-studies': 'caseStudy', projects: 'project', 'skill-categories': 'skillCategory', skills: 'skill', education: 'education', achievements: 'achievement', services: 'service', 'process-steps': 'processStep', testimonials: 'testimonial', 'social-links': 'socialLink' } as Record<string, string>)[path] ?? path;

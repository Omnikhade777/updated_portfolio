import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ApiError, get, mediaSrc, upload, type Media } from './api';

/* ---------- toast + confirm ---------- */
interface Ctx { toast: (m: string, bad?: boolean) => void; confirm: (q: string, ok?: string) => Promise<boolean> }
const C = createContext<Ctx>({ toast: () => {}, confirm: async () => false });
export const useUi = () => useContext(C);

export function UiProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState<{ m: string; bad?: boolean } | null>(null);
  const [q, setQ] = useState<{ q: string; ok: string; res: (v: boolean) => void } | null>(null);
  const timer = useRef<number>();
  const toast = useCallback((m: string, bad?: boolean) => {
    setT({ m, bad });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setT(null), bad ? 7000 : 2800);
  }, []);
  const confirm = useCallback((q: string, ok = 'Confirm') => new Promise<boolean>((res) => setQ({ q, ok, res })), []);
  return (
    <C.Provider value={{ toast, confirm }}>
      {children}
      {t && <div className={'toast' + (t.bad ? ' bad' : '')} role="status">{t.m}</div>}
      {q && (
        <Modal small title="Please confirm" onClose={() => { q.res(false); setQ(null); }}>
          <p style={{ marginTop: 0 }}>{q.q}</p>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn" onClick={() => { q.res(false); setQ(null); }}>Cancel</button>
            <button className="btn pri" autoFocus onClick={() => { q.res(true); setQ(null); }}>{q.ok}</button>
          </div>
        </Modal>
      )}
    </C.Provider>
  );
}

export function Modal({ title, onClose, children, small }: { title: string; onClose: () => void; children: ReactNode; small?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal' + (small ? ' sm' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <div className="mh"><h2>{title}</h2><button className="btn sm ghost" onClick={onClose} aria-label="Close">✕</button></div>
        {children}
      </div>
    </div>
  );
}

export function ErrorBox({ error }: { error: unknown }) {
  if (!error) return null;
  const lines = error instanceof ApiError ? error.lines : [String((error as Error)?.message ?? error)];
  return (
    <div className="alert bad" role="alert">
      {lines.length === 1 ? lines[0] : <><b>Please fix:</b><ul>{lines.map((l, i) => <li key={i}>{l}</li>)}</ul></>}
    </div>
  );
}

/** Runs an async action with busy + error state. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const { toast } = useUi();
  const run = useCallback(async <T,>(fn: () => Promise<T>, ok?: string): Promise<T | undefined> => {
    setBusy(true); setError(null);
    try { const r = await fn(); if (ok) toast(ok); return r; }
    catch (e) { setError(e); if (!(e instanceof ApiError && e.status === 401)) window.scrollTo({ top: 0, behavior: 'smooth' }); return undefined; }
    finally { setBusy(false); }
  }, [toast]);
  return { busy, error, run, setError };
}

export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    setError(null);
    fn().then((d) => live && setData(d)).catch((e) => live && setError(e));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  return { data, error, reload: () => setN((x) => x + 1), setData };
}

export const Loading = () => <div className="empty">Loading…</div>;

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return <div className="top"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div><div className="row">{children}</div></div>;
}

/* ---------- inputs ---------- */
export function Field({ label, hint, children, id }: { label?: string; hint?: string; children: ReactNode; id?: string }) {
  return <div className="field">{label && <label htmlFor={id}>{label}</label>}{children}{hint && <span className="hint">{hint}</span>}</div>;
}
export function TextIn({ label, hint, value, onChange, type = 'text', placeholder, max }: { label?: string; hint?: string; value: any; onChange: (v: string) => void; type?: string; placeholder?: string; max?: number }) {
  const id = useId();
  return <Field label={label} hint={hint} id={id}><input id={id} type={type} value={value ?? ''} placeholder={placeholder} maxLength={max} onChange={(e) => onChange(e.target.value)} /></Field>;
}
export function AreaIn({ label, hint, value, onChange, rows = 4, max, mono }: { label?: string; hint?: string; value: any; onChange: (v: string) => void; rows?: number; max?: number; mono?: boolean }) {
  const id = useId();
  const len = (value ?? '').length;
  return (
    <Field label={label} hint={hint} id={id}>
      <textarea id={id} className={mono ? 'mono' : ''} rows={rows} value={value ?? ''} maxLength={max} onChange={(e) => onChange(e.target.value)} />
      {max && len > max * 0.8 && <span className="hint">{len}/{max}</span>}
    </Field>
  );
}
export function NumIn({ label, hint, value, onChange, min, max }: { label?: string; hint?: string; value: number | null | undefined; onChange: (v: number | null) => void; min?: number; max?: number }) {
  const id = useId();
  return <Field label={label} hint={hint} id={id}><input id={id} type="number" min={min} max={max} value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))} /></Field>;
}
export function Switch({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="switch">
      <input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
      <span><b>{label}</b>{hint && <span className="hint">{hint}</span>}</span>
    </label>
  );
}
export function SelectIn({ label, hint, value, onChange, options }: { label?: string; hint?: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  const id = useId();
  return <Field label={label} hint={hint} id={id}><select id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>;
}

export function StringList({ label, hint, value, onChange, max = 30, placeholder, area }: { label: string; hint?: string; value: string[]; onChange: (v: string[]) => void; max?: number; placeholder?: string; area?: boolean }) {
  const list = value ?? [];
  const set = (i: number, v: string) => onChange(list.map((x, j) => (j === i ? v : x)));
  const move = (i: number, d: number) => { const n = [...list]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j]!, n[i]!]; onChange(n); };
  return (
    <div className="field">
      <span className="lbl">{label}</span>
      {list.map((v, i) => (
        <div className="li" key={i}>
          {area
            ? <textarea rows={2} value={v} placeholder={placeholder} aria-label={`${label} ${i + 1}`} onChange={(e) => set(i, e.target.value)} style={{ width: '100%', background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 8, padding: '8px 10px', font: 'inherit' }} />
            : <input type="text" value={v} placeholder={placeholder} aria-label={`${label} ${i + 1}`} onChange={(e) => set(i, e.target.value)} style={{ width: '100%', background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 8, padding: '8px 10px' }} />}
          <button type="button" className="btn sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up">↑</button>
          <button type="button" className="btn sm" onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label="Move down">↓</button>
          <button type="button" className="btn sm dng" onClick={() => onChange(list.filter((_, j) => j !== i))} aria-label="Remove">✕</button>
        </div>
      ))}
      <div><button type="button" className="btn sm" disabled={list.length >= max} onClick={() => onChange([...list, ''])}>+ Add</button></div>
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

export function Group({ title, children }: { title: string; children: ReactNode }) {
  return <div className="group"><div className="gt">{title}</div>{children}</div>;
}

/* ---------- media picker ---------- */
export const PURPOSES = ['PROFILE', 'PROJECT', 'ICON', 'CERTIFICATE', 'RESUME', 'DOCUMENT', 'BRANDING', 'OTHER'] as const;
const isImg = (m: Media) => m.mimeType.startsWith('image/');

export function MediaThumb({ m }: { m: Media | null | undefined }) {
  if (!m) return <div className="mthumb" aria-hidden>—</div>;
  if (m.isPrivate) return <div className="mthumb">🔒</div>;
  return <div className="mthumb">{isImg(m) ? <img src={mediaSrc(m)} alt="" loading="lazy" /> : <span>PDF</span>}</div>;
}

/** Cache of media rows by id so pickers can show a preview without refetching. */
const cache = new Map<string, Media>();
export function useMedia(id: string | null | undefined) {
  const [m, setM] = useState<Media | null>(id ? cache.get(id) ?? null : null);
  useEffect(() => {
    if (!id) { setM(null); return; }
    const c = cache.get(id);
    if (c) { setM(c); return; }
    let live = true;
    get<Media>(`/media/${id}`).then((x) => { cache.set(id, x); live && setM(x); }).catch(() => live && setM(null));
    return () => { live = false; };
  }, [id]);
  return m;
}

export function MediaLibrary({ onPick, multiple, selected, purpose, kind }: { onPick?: (m: Media) => void; multiple?: boolean; selected?: string[]; purpose?: string; kind?: 'image' | 'pdf' }) {
  const [q, setQ] = useState('');
  const [p, setP] = useState(purpose ?? '');
  const [page, setPage] = useState(1);
  const { data, error, reload } = useLoad(() => get<{ items: Media[]; total: number; pageSize: number }>(`/media?page=${page}&pageSize=24${p ? `&purpose=${p}` : ''}${q ? `&q=${encodeURIComponent(q)}` : ''}`), [q, p, page]);
  const { toast } = useUi();
  const act = useAction();
  const fileRef = useRef<HTMLInputElement>(null);
  const [upPurpose, setUpPurpose] = useState(purpose ?? (kind === 'pdf' ? 'DOCUMENT' : 'PROJECT'));
  const onFile = async (f?: File | null) => {
    if (!f) return;
    const fd = new FormData(); fd.append('purpose', upPurpose); fd.append('altText', ''); fd.append('file', f);
    const m = await act.run(() => upload<Media>('/media', fd), 'Uploaded');
    if (m) { cache.set(m.id, m); reload(); onPick?.(m); }
    if (fileRef.current) fileRef.current.value = '';
  };
  const items = (data?.items ?? []).filter((m) => (kind === 'image' ? isImg(m) : kind === 'pdf' ? m.mimeType === 'application/pdf' : true));
  void toast;
  return (
    <div>
      <ErrorBox error={error ?? act.error} />
      <div className="tools">
        <input placeholder="Search files…" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search files" />
        {!purpose && <select value={p} onChange={(e) => { setP(e.target.value); setPage(1); }} aria-label="Filter by type"><option value="">All types</option>{PURPOSES.map((x) => <option key={x}>{x}</option>)}</select>}
        <span style={{ flex: 1 }} />
        {!purpose && <select value={upPurpose} onChange={(e) => setUpPurpose(e.target.value)} aria-label="Upload as"><option value="" disabled>Upload as…</option>{PURPOSES.map((x) => <option key={x}>{x}</option>)}</select>}
        <input ref={fileRef} type="file" hidden onChange={(e) => onFile(e.target.files?.[0])} />
        <button className="btn pri" disabled={act.busy} onClick={() => fileRef.current?.click()}>{act.busy ? 'Uploading…' : 'Upload file'}</button>
      </div>
      {!data ? <Loading /> : items.length === 0 ? <div className="empty">No files yet. Upload one to get started.</div> : (
        <div className="mgrid">
          {items.map((m) => (
            <button type="button" key={m.id} className={'mcard' + (selected?.includes(m.id) ? ' sel' : '')} onClick={() => onPick?.(m)}>
              <MediaThumb m={m} />
              <div className="mi" title={m.originalName}>{m.originalName}</div>
              <div className="mi" style={{ color: 'var(--mut)' }}>{m.purpose.toLowerCase()}{multiple && selected?.includes(m.id) ? ' ✓' : ''}</div>
            </button>
          ))}
        </div>
      )}
      {data && data.total > data.pageSize && (
        <div className="row" style={{ justifyContent: 'center', marginTop: 12 }}>
          <button className="btn sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span className="hint">Page {page} of {Math.ceil(data.total / data.pageSize)}</span>
          <button className="btn sm" disabled={page * data.pageSize >= data.total} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}

export function MediaField({ label, hint, value, onChange, purpose, kind = 'image' }: { label: string; hint?: string; value: string | null | undefined; onChange: (v: string | null) => void; purpose?: string; kind?: 'image' | 'pdf' }) {
  const [open, setOpen] = useState(false);
  const m = useMedia(value);
  return (
    <div className="field">
      <span className="lbl">{label}</span>
      <div className="mpick">
        <MediaThumb m={m} />
        <div className="row">
          <button type="button" className="btn sm" onClick={() => setOpen(true)}>{value ? 'Change' : 'Choose'}</button>
          {value && <button type="button" className="btn sm dng" onClick={() => onChange(null)}>Remove</button>}
          {m && <span className="hint">{m.originalName}</span>}
        </div>
      </div>
      {hint && <span className="hint">{hint}</span>}
      {open && (
        <Modal title={`Choose ${label.toLowerCase()}`} onClose={() => setOpen(false)}>
          <MediaLibrary kind={kind} purpose={purpose} onPick={(x) => { cache.set(x.id, x); onChange(x.id); setOpen(false); }} />
        </Modal>
      )}
    </div>
  );
}

export function MediaMulti({ label, hint, value, onChange }: { label: string; hint?: string; value: string[]; onChange: (v: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const list = value ?? [];
  return (
    <div className="field">
      <span className="lbl">{label}</span>
      <div className="row">{list.map((id, i) => <MultiThumb key={id} id={id} onRemove={() => onChange(list.filter((x) => x !== id))} onLeft={i > 0 ? () => { const n = [...list]; [n[i - 1], n[i]] = [n[i]!, n[i - 1]!]; onChange(n); } : undefined} />)}</div>
      <div><button type="button" className="btn sm" onClick={() => setOpen(true)}>+ Add images</button></div>
      {hint && <span className="hint">{hint}</span>}
      {open && (
        <Modal title="Choose images" onClose={() => setOpen(false)}>
          <p className="hint" style={{ marginTop: 0 }}>Click images to add or remove them. Do not use confidential screenshots.</p>
          <MediaLibrary kind="image" multiple selected={list} purpose="PROJECT" onPick={(x) => { cache.set(x.id, x); onChange(list.includes(x.id) ? list.filter((i) => i !== x.id) : [...list, x.id]); }} />
          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 12 }}><button className="btn pri" onClick={() => setOpen(false)}>Done</button></div>
        </Modal>
      )}
    </div>
  );
}
function MultiThumb({ id, onRemove, onLeft }: { id: string; onRemove: () => void; onLeft?: () => void }) {
  const m = useMedia(id);
  return (
    <div style={{ width: 84 }}>
      <MediaThumb m={m} />
      <div className="row" style={{ gap: 2, marginTop: 3 }}>
        {onLeft && <button type="button" className="btn sm" onClick={onLeft} aria-label="Move earlier">←</button>}
        <button type="button" className="btn sm dng" onClick={onRemove} aria-label="Remove image">✕</button>
      </div>
    </div>
  );
}

/* ---------- skills picker ---------- */
export interface SkillRow { id: string; name: string; categoryId: string; iconKey: string | null }
export interface CatRow { id: string; name: string }
let skillsCache: { skills: SkillRow[]; cats: CatRow[] } | null = null;
export const resetSkillsCache = () => { skillsCache = null; };
export function useSkills() {
  const [d, setD] = useState(skillsCache);
  useEffect(() => {
    if (skillsCache) return;
    Promise.all([get<{ items: SkillRow[] }>('/skills?pageSize=100'), get<{ items: CatRow[] }>('/skill-categories?pageSize=100')])
      .then(([s, c]) => { skillsCache = { skills: s.items, cats: c.items }; setD(skillsCache); }).catch(() => {});
  }, []);
  return d;
}
export function SkillsField({ label, hint, value, onChange }: { label: string; hint?: string; value: string[]; onChange: (v: string[]) => void }) {
  const d = useSkills();
  const list = value ?? [];
  if (!d) return <div className="field"><span className="lbl">{label}</span><span className="hint">Loading skills…</span></div>;
  return (
    <div className="field">
      <span className="lbl">{label}</span>
      {d.cats.map((c) => {
        const s = d.skills.filter((x) => x.categoryId === c.id);
        if (!s.length) return null;
        return (
          <div key={c.id} style={{ marginBottom: 6 }}>
            <div className="hint">{c.name}</div>
            <div className="chips">{s.map((k) => { const on = list.includes(k.id); return <button type="button" key={k.id} className={'chip' + (on ? ' on' : '')} aria-pressed={on} onClick={() => onChange(on ? list.filter((i) => i !== k.id) : [...list, k.id])}>{k.name}</button>; })}</div>
          </div>
        );
      })}
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

export const fmtDate = (s?: string | null) => (s ? new Date(s).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—');
export const fmtSize = (n: number) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

/* ---------- rich text with a small toolbar ---------- */
export function RichArea({ label, hint, value, onChange, rows = 5, max }: { label?: string; hint?: string; value: any; onChange: (v: string) => void; rows?: number; max?: number }) {
  const id = useId();
  const ref = useRef<HTMLTextAreaElement>(null);
  const v: string = value ?? '';
  const edit = (fn: (sel: string) => { text: string; select?: [number, number] }) => {
    const el = ref.current; if (!el) return;
    const a = el.selectionStart, b = el.selectionEnd;
    const r = fn(v.slice(a, b));
    const next = v.slice(0, a) + r.text + v.slice(b);
    onChange(next);
    requestAnimationFrame(() => { el.focus(); const [s, e] = r.select ?? [r.text.length, r.text.length]; el.setSelectionRange(a + s, a + e); });
  };
  const wrap = (open: string, close: string, ph: string) => () => edit((s) => { const t = s || ph; return { text: open + t + close, select: [open.length, open.length + t.length] }; });
  const link = () => edit((s) => { const t = s || 'link text'; return { text: `<a href="https://">${t}</a>`, select: [9, 17] }; });
  const list = () => edit((s) => { const items = (s || 'Item').split('\n').filter(Boolean).map((x) => `<li>${x}</li>`).join(''); return { text: `<ul>${items}</ul>` }; });
  return (
    <Field label={label} hint={hint ?? 'Select text, then use a button. Plain text works too; the server removes anything unsafe.'} id={id}>
      <div className="row" style={{ gap: 4 }} role="toolbar" aria-label="Formatting">
        <button type="button" className="btn sm" onClick={wrap('<strong>', '</strong>', 'bold')} aria-label="Bold"><b>B</b></button>
        <button type="button" className="btn sm" onClick={wrap('<em>', '</em>', 'italic')} aria-label="Italic"><i>I</i></button>
        <button type="button" className="btn sm" onClick={wrap('<code>', '</code>', 'code')} aria-label="Code">{'</>'}</button>
        <button type="button" className="btn sm" onClick={link}>Link</button>
        <button type="button" className="btn sm" onClick={list}>• List</button>
        <button type="button" className="btn sm" onClick={wrap('<p>', '</p>', 'Paragraph')}>¶</button>
        <button type="button" className="btn sm" onClick={() => edit(() => ({ text: '<br>' }))}>↵ Break</button>
      </div>
      <textarea id={id} ref={ref} className="mono" rows={rows} value={v} maxLength={max} onChange={(e) => onChange(e.target.value)} />
      {max && v.length > max * 0.8 && <span className="hint">{v.length}/{max}</span>}
    </Field>
  );
}

/* ---------- icon picker ---------- */
import { IconPreview, LUCIDE_KEYS, SI_KEYS, siTitle } from './icons';
export function IconField({ label, hint, value, onChange }: { label: string; hint?: string; value: string | null | undefined; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const id = useId();
  const all = [...SI_KEYS, ...LUCIDE_KEYS].filter((k) => !q || k.toLowerCase().includes(q.toLowerCase()) || siTitle(k).toLowerCase().includes(q.toLowerCase()));
  return (
    <Field label={label} hint={hint ?? 'Pick from the list, or type a key like si:react or lucide:server. Empty shows the first letters.'} id={id}>
      <div className="row">
        <span style={{ width: 34, height: 34, display: 'grid', placeItems: 'center', border: '1px solid var(--line)', borderRadius: 8, background: 'var(--panel2)' }}><IconPreview iconKey={value} /></span>
        <input id={id} type="text" value={value ?? ''} onChange={(e) => onChange(e.target.value)} style={{ flex: 1, minWidth: 140, background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 8, padding: '8px 10px' }} />
        <button type="button" className="btn" onClick={() => setOpen(true)}>Browse</button>
        {value && <button type="button" className="btn sm" onClick={() => onChange('')}>Clear</button>}
      </div>
      {open && (
        <Modal title="Choose an icon" onClose={() => setOpen(false)}>
          <div className="tools"><input autoFocus placeholder="Search icons (react, database, server…)" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search icons" style={{ maxWidth: 360, background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 8, padding: '8px 10px' }} /></div>
          {all.length === 0 ? <div className="empty">No icon matches. You can still type any key above, or upload a custom image on skills.</div> : (
            <div className="mgrid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(104px,1fr))' }}>
              {all.map((k) => (
                <button type="button" key={k} className={'mcard' + (k === value ? ' sel' : '')} onClick={() => { onChange(k); setOpen(false); setQ(''); }} style={{ padding: '10px 6px', textAlign: 'center' }}>
                  <div style={{ display: 'grid', placeItems: 'center', height: 30 }}><IconPreview iconKey={k} size={26} /></div>
                  <div className="mi" title={k}>{siTitle(k)}</div>
                </button>
              ))}
            </div>
          )}
        </Modal>
      )}
    </Field>
  );
}

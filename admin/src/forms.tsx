import { useEffect, useState, type ReactNode } from 'react';
import { get } from './api';
import { AreaIn, Group, IconField, MediaField, MediaMulti, NumIn, RichArea, SelectIn, SkillsField, StringList, Switch, TextIn, useSkills } from './ui';

export type F = {
  key: string;
  label: string;
  type: 'text' | 'email' | 'url' | 'area' | 'rich' | 'num' | 'bool' | 'select' | 'list' | 'listarea' | 'media' | 'pdf' | 'medias' | 'skills' | 'group' | 'rows' | 'category' | 'icon' | 'casestudy';
  hint?: string;
  max?: number;
  placeholder?: string;
  options?: [string, string][];
  fields?: F[];
  purpose?: string;
  /** Default for new rows / new objects */
  init?: any;
  /** Only show when this returns true (receives the sibling object) */
  when?: (v: any) => boolean;
  half?: boolean;
  itemTitle?: (row: any, i: number) => string;
  maxRows?: number;
};

export function emptyFor(fields: F[]): Record<string, any> {
  const o: Record<string, any> = {};
  for (const f of fields) {
    if (f.init !== undefined) o[f.key] = structuredCloneSafe(f.init);
    else if (f.type === 'bool') o[f.key] = false;
    else if (f.type === 'list' || f.type === 'listarea' || f.type === 'medias' || f.type === 'skills' || f.type === 'rows') o[f.key] = [];
    else if (f.type === 'group') o[f.key] = emptyFor(f.fields!);
    else if (f.type === 'media' || f.type === 'pdf' || f.type === 'num') o[f.key] = null;
    else o[f.key] = '';
  }
  return o;
}
const structuredCloneSafe = (v: any) => JSON.parse(JSON.stringify(v));

export function FieldsForm({ fields, value, onChange }: { fields: F[]; value: Record<string, any>; onChange: (v: Record<string, any>) => void }) {
  const set = (k: string, v: any) => onChange({ ...value, [k]: v });
  const out: ReactNode[] = [];
  let pending: ReactNode[] = [];
  const flush = () => { if (pending.length) { out.push(<div className="cols" key={'c' + out.length}>{pending}</div>); pending = []; } };
  for (const f of fields) {
    if (f.when && !f.when(value)) continue;
    const el = renderField(f, value[f.key], (v) => set(f.key, v), value);
    if (f.half) pending.push(<div key={f.key}>{el}</div>);
    else { flush(); out.push(<div key={f.key}>{el}</div>); }
  }
  flush();
  return <>{out}</>;
}

function renderField(f: F, v: any, set: (v: any) => void, parent: any): ReactNode {
  switch (f.type) {
    case 'text': case 'email': case 'url':
      return <TextIn label={f.label} hint={f.hint} value={v} onChange={set} type={f.type === 'text' ? 'text' : f.type} placeholder={f.placeholder} max={f.max} />;
    case 'area': return <AreaIn label={f.label} hint={f.hint} value={v} onChange={set} rows={3} max={f.max} />;
    case 'rich': return <RichArea label={f.label} hint={f.hint} value={v} onChange={set} max={f.max} />;
    case 'icon': return <IconField label={f.label} hint={f.hint} value={v} onChange={set} />;
    case 'num': return <NumIn label={f.label} hint={f.hint} value={v} onChange={set} min={0} max={100} />;
    case 'bool': return <Switch label={f.label} hint={f.hint} value={!!v} onChange={set} />;
    case 'select': return <SelectIn label={f.label} hint={f.hint} value={v} onChange={set} options={f.options!} />;
    case 'list': return <StringList label={f.label} hint={f.hint} value={v} onChange={set} max={f.max} placeholder={f.placeholder} />;
    case 'listarea': return <StringList label={f.label} hint={f.hint} value={v} onChange={set} max={f.max} area />;
    case 'media': return <MediaField label={f.label} hint={f.hint} value={v} onChange={set} purpose={f.purpose} />;
    case 'pdf': return <MediaField label={f.label} hint={f.hint} value={v} onChange={set} purpose={f.purpose} kind="pdf" />;
    case 'medias': return <MediaMulti label={f.label} hint={f.hint} value={v} onChange={set} />;
    case 'skills': return <SkillsField label={f.label} hint={f.hint} value={v} onChange={set} />;
    case 'casestudy': return <CaseStudySelect label={f.label} hint={f.hint} value={v} onChange={set} />;
    case 'category': return <CategorySelect label={f.label} value={v} onChange={set} />;
    case 'group': return <Group title={f.label}><FieldsForm fields={f.fields!} value={v ?? emptyFor(f.fields!)} onChange={set} /></Group>;
    case 'rows': {
      const rows: any[] = v ?? [];
      return (
        <div className="field">
          <span className="lbl">{f.label}</span>
          {rows.map((r, i) => (
            <div className="group" key={i}>
              <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                <b>{f.itemTitle?.(r, i) || `Item ${i + 1}`}</b>
                <span className="row">
                  <button type="button" className="btn sm" disabled={i === 0} onClick={() => { const n = [...rows]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; set(n); }} aria-label="Move up">↑</button>
                  <button type="button" className="btn sm" disabled={i === rows.length - 1} onClick={() => { const n = [...rows]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; set(n); }} aria-label="Move down">↓</button>
                  <button type="button" className="btn sm dng" onClick={() => set(rows.filter((_, j) => j !== i))}>Remove</button>
                </span>
              </div>
              <FieldsForm fields={f.fields!} value={r} onChange={(nv) => set(rows.map((x, j) => (j === i ? nv : x)))} />
            </div>
          ))}
          <div><button type="button" className="btn sm" disabled={rows.length >= (f.maxRows ?? 20)} onClick={() => set([...rows, emptyFor(f.fields!)])}>+ Add</button></div>
          {f.hint && <span className="hint">{f.hint}</span>}
        </div>
      );
    }
  }
  void parent;
  return null;
}

function CategorySelect({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const d = useSkills();
  return <SelectIn label={label} value={value ?? ''} onChange={onChange} options={[['', d ? 'Choose a category…' : 'Loading…'], ...((d?.cats ?? []).map((c) => [c.id, c.name] as [string, string]))]} />;
}

function CaseStudySelect({ label, hint, value, onChange }: { label: string; hint?: string; value: string | null; onChange: (v: string | null) => void }) {
  const [items, setItems] = useState<{ id: string; title: string; status: string }[] | null>(null);
  useEffect(() => { get<{ items: any[] }>('/case-studies?pageSize=100').then((r) => setItems(r.items)).catch(() => setItems([])); }, []);
  return <SelectIn label={label} hint={hint} value={value ?? ''} onChange={(v) => onChange(v || null)} options={[['', items ? 'None' : 'Loading…'], ...((items ?? []).map((c) => [c.id, c.title + (c.status === 'PUBLISHED' ? '' : ' (draft)')] as [string, string]))]} />;
}

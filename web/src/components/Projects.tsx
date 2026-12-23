import { Code2, ExternalLink, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useReveal } from '../lib/hooks';
import type { Portfolio, Project, Section as Sec } from '../types';
import { Arrow, Rich, Section, SectionHead, Tags, extProps } from './common';

const STATUS: Record<Project['projectStatus'], string> = { COMPLETED: 'Completed', IN_DEVELOPMENT: 'In development', LIVE: 'Live', ARCHIVED: 'Archived' };

function useModalLock(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    document.documentElement.style.overflow = 'hidden';
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', key);
    return () => { document.documentElement.style.overflow = ''; removeEventListener('keydown', key); prev?.focus?.(); };
  }, [open, onClose]);
}

function ProjectModal({ p, onClose }: { p: Project; onClose: () => void }) {
  const [shown, setShown] = useState(false);
  const closeBtn = useRef<HTMLButtonElement>(null);
  useModalLock(true, onClose);
  useEffect(() => { const r = requestAnimationFrame(() => { setShown(true); closeBtn.current?.focus(); }); return () => cancelAnimationFrame(r); }, []);
  return (
    <div className={`modal${shown ? ' open' : ''}`} role="dialog" aria-modal="true" aria-labelledby="ptitle" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="mbox wide">
        <button className="mx" type="button" aria-label="Close" onClick={onClose} ref={closeBtn}><X size={18} /></button>
        <p className="mono">{STATUS[p.projectStatus]}{p.isFeatured ? ' · Featured' : ''}</p>
        <h3 id="ptitle">{p.name}</h3>
        {p.thumbnail && <img className="casecover" src={p.thumbnail.url} alt={p.thumbnail.alt} />}
        <Rich html={p.description || p.shortDescription} className="mdesc" />
        {p.isConfidential && <p className="confnote">{p.confidentialNote || 'Some details are confidential.'}</p>}
        <dl>
          {p.problem && <><dt>Problem</dt><dd><Rich html={p.problem} /></dd></>}
          {p.solution && <><dt>Solution</dt><dd><Rich html={p.solution} /></dd></>}
          {p.features.length > 0 && <><dt>Features</dt><dd><ul className="bul">{p.features.map((f) => <li key={f}>{f}</li>)}</ul></dd></>}
          {p.architecture && <><dt>Architecture</dt><dd><Rich html={p.architecture} /></dd></>}
          {p.role && <><dt>My role</dt><dd><Rich html={p.role} /></dd></>}
          {p.skills.length > 0 && <><dt>Stack</dt><dd><Tags items={p.skills} /></dd></>}
        </dl>
        {p.gallery.length > 0 && <div className="gallery">{p.gallery.map((g) => <img key={g.url} src={g.url} alt={g.alt} loading="lazy" />)}</div>}
        {(p.githubUrl || p.liveUrl || p.videoUrl) && (
          <div className="cta" style={{ marginTop: '1.4rem' }}>
            {p.liveUrl && <a className="btn mag" href={p.liveUrl} {...extProps(p.liveUrl)}><ExternalLink size={16} /> Live demo</a>}
            {p.githubUrl && <a className="btn ghost mag" href={p.githubUrl} {...extProps(p.githubUrl)}><Code2 size={16} /> Source code</a>}
            {p.videoUrl && <a className="btn ghost mag" href={p.videoUrl} {...extProps(p.videoUrl)}>Watch video</a>}
          </div>
        )}
      </div>
    </div>
  );
}

export function Projects({ d, sec }: { d: Portfolio; sec: Sec }) {
  const gridRef = useReveal<HTMLDivElement>();
  const toolsRef = useReveal<HTMLDivElement>();
  const [tab, setTab] = useState('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Project | null>(null);

  const tabs = useMemo(() => {
    const t: { key: string; label: string }[] = [{ key: 'all', label: 'All' }];
    if (d.projects.some((p) => p.isFeatured)) t.push({ key: 'featured', label: 'Featured' });
    (['LIVE', 'COMPLETED', 'IN_DEVELOPMENT', 'ARCHIVED'] as const).forEach((s) => {
      if (d.projects.some((p) => p.projectStatus === s)) t.push({ key: s, label: STATUS[s] });
    });
    return t.length > 2 ? t : [];
  }, [d.projects]);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return d.projects.filter((p) =>
      (tab === 'all' || (tab === 'featured' ? p.isFeatured : p.projectStatus === tab)) &&
      (!needle || [p.name, p.shortDescription, p.description, ...p.skills.map((s) => s.name)].join(' ').toLowerCase().includes(needle)));
  }, [d.projects, tab, q]);

  if (!d.projects.length) return null;
  const spot = (e: React.PointerEvent<HTMLElement>) => {
    const c = (e.target as Element).closest<HTMLElement>('.pcard'); if (!c) return;
    const r = c.getBoundingClientRect(); c.style.setProperty('--mx', `${e.clientX - r.left}px`); c.style.setProperty('--my', `${e.clientY - r.top}px`);
  };

  return (
    <Section id={sec.key}>
      <SectionHead title={sec.title} subtitle={sec.subtitle} />
      {(tabs.length > 0 || d.features.projectSearch) && (
        <div className="tools rv" ref={toolsRef}>
          {tabs.length > 0 ? (
            <div className="tabs" role="tablist" aria-label="Project filters">
              {tabs.map((t) => <button key={t.key} className="tab" role="tab" type="button" aria-selected={tab === t.key} onClick={() => setTab(t.key)}>{t.label}</button>)}
            </div>
          ) : <span />}
          {d.features.projectSearch && (
            <div className="search">
              <Search size={16} aria-hidden="true" />
              <input type="search" placeholder="Search projects..." aria-label="Search projects" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          )}
        </div>
      )}
      <div className="pgrid rv" ref={gridRef} onPointerMove={spot}>
        {list.map((p, k) => (
          <article className="pcard glass" style={{ ['--k' as string]: k }} key={p.id} data-cursor="Open" onClick={() => setOpen(p)}>
            {p.thumbnail && <img className="thumb" src={p.thumbnail.url} alt={p.thumbnail.alt} loading="lazy" />}
            <p className="mono">{STATUS[p.projectStatus]}</p>
            <h3>{p.name}</h3>
            <Tags items={p.skills} />
            <Rich html={p.shortDescription || p.description} className="d" />
            <button className="vp" type="button" onClick={(e) => { e.stopPropagation(); setOpen(p); }}>View project <Arrow /></button>
          </article>
        ))}
      </div>
      {list.length === 0 && <p className="empty">No projects match that search. Try another keyword or filter.</p>}
      <p className="pmeta" aria-live="polite">Showing {list.length} of {d.projects.length} projects</p>
      {open && <ProjectModal p={open} onClose={() => setOpen(null)} />}
    </Section>
  );
}

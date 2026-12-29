import { ArrowUpRight, Code2, FileText, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useReveal } from '../lib/hooks';
import type { Portfolio, Project, Section as Sec } from '../types';
import { Rich, Section, SectionHead, Tags, extProps } from './common';

const initials = (name: string) => {
  const w = name.replace(/\.[a-z]+$/i, '').replace(/([a-z])([A-Z])/g, '$1 $2').split(/[\s._-]+/).filter(Boolean);
  return ((w[0]?.[0] ?? '') + (w[1]?.[0] ?? w[0]?.[1] ?? '')).toUpperCase();
};

/** Pointer-driven tilt and spotlight. Mouse only, so touch scrolling is never hijacked. */
function tilt(e: React.PointerEvent<HTMLElement>) {
  if (e.pointerType !== 'mouse') return;
  const c = e.currentTarget;
  const r = c.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width;
  const y = (e.clientY - r.top) / r.height;
  c.style.setProperty('--mx', `${x * 100}%`);
  c.style.setProperty('--my', `${y * 100}%`);
  c.style.setProperty('--ry', `${((x - 0.5) * 8).toFixed(2)}deg`);
  c.style.setProperty('--rx', `${((0.5 - y) * 6).toFixed(2)}deg`);
}
const untilt = (e: React.PointerEvent<HTMLElement>) => {
  e.currentTarget.style.setProperty('--rx', '0deg');
  e.currentTarget.style.setProperty('--ry', '0deg');
};

function ProjectCard({ p, k }: { p: Project; k: number }) {
  const live = p.liveUrl;
  return (
    <article className="pj" style={{ ['--k' as string]: k, ['--hue' as string]: (k * 47) % 360 }}>
      <div className="pj-in" onPointerMove={tilt} onPointerLeave={untilt}>
        <div className="pj-art" aria-hidden={p.thumbnail ? undefined : true}>
          {p.thumbnail ? <img src={p.thumbnail.url} alt={p.thumbnail.alt} loading="lazy" /> : <span>{initials(p.name)}</span>}
        </div>
        <div className="pj-body">
          <p className="pj-n mono">{String(k + 1).padStart(2, '0')}{live ? ' · Live' : ''}</p>
          <h3 className="pj-t">
            {live ? (
              <a className="pj-link" href={live} {...extProps(live)} data-cursor="Visit">
                {p.name}<ArrowUpRight size={20} aria-hidden="true" /><span className="sr"> (opens the live project)</span>
              </a>
            ) : p.name}
          </h3>
          <Rich html={p.shortDescription || p.description} className="d" />
          {p.isConfidential && <p className="confnote">{p.confidentialNote || 'Some details are confidential.'}</p>}
          <Tags items={p.skills} />
          {(p.caseStudy || (p.githubUrl && !p.isConfidential)) && (
            <div className="pj-acts">
              {p.caseStudy && <a className="btn mag" href={`#/case-studies/${p.caseStudy.slug}`}><FileText size={16} aria-hidden="true" /> Case Study</a>}
              {p.githubUrl && <a className="btn ghost mag" href={p.githubUrl} {...extProps(p.githubUrl)}><Code2 size={16} aria-hidden="true" /> Source</a>}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export function Projects({ d, sec }: { d: Portfolio; sec: Sec }) {
  const gridRef = useReveal<HTMLDivElement>();
  const toolsRef = useReveal<HTMLDivElement>();
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return d.projects.filter((p) => !needle || [p.name, p.shortDescription, p.description, ...p.skills.map((s) => s.name)].join(' ').toLowerCase().includes(needle));
  }, [d.projects, q]);
  if (!d.projects.length) return null;

  return (
    <Section id={sec.key}>
      <SectionHead title={sec.title} subtitle={sec.subtitle} />
      {d.features.projectSearch && d.projects.length > 6 && (
        <div className="tools rv" ref={toolsRef}>
          <span />
          <div className="search">
            <Search size={16} aria-hidden="true" />
            <input type="search" placeholder="Search projects..." aria-label="Search projects" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
      )}
      <div className="pj-grid" ref={gridRef}>
        {list.map((p, k) => <ProjectCard key={p.id} p={p} k={k} />)}
      </div>
      {list.length === 0 && <p className="empty">No projects match that search. Try another keyword.</p>}
    </Section>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { prefersReducedMotion, useNarrow, useReveal } from '../lib/hooks';
import type { Experience as Exp, Portfolio, Section as Sec } from '../types';
import { Briefcase, GraduationCap } from 'lucide-react';
import { Arrow, Rich, Section, SectionHead, Tags, extProps } from './common';

const when = (e: Exp) => e.durationLabel || [e.startDate, e.isCurrent ? 'Present' : e.endDate].filter(Boolean).join(' – ') || e.employmentType;

/** The glowing curved timeline: the line draws as you scroll and each marker lights up when reached. */
function Curve({ items, pathD, tall }: { items: Exp[]; pathD: string; tall: boolean }) {
  const [VW, VH] = tall ? [400, 860] : [1200, 820];
  const curve = useRef<HTMLDivElement>(null);
  const prog = useRef<SVGPathElement>(null);
  const head = useRef<SVGCircleElement>(null);
  const [marks, setMarks] = useState<{ x: number; y: number; f: number }[]>([]);
  const [pebs, setPebs] = useState<{ x: number; y: number; f: number }[]>([]);
  const [p, setP] = useState(0);
  const len = useRef(0);
  const RM = useMemo(prefersReducedMotion, []);

  useEffect(() => {
    const path = prog.current;
    if (!path) return;
    const init = () => {
      len.current = path.getTotalLength();
      if (!len.current) return;
      path.style.strokeDasharray = String(len.current);
      const n = items.length;
      setMarks(items.map((_, i) => {
        const f = n === 1 ? 0.5 : 0.04 + (i * 0.92) / (n - 1);
        const pt = path.getPointAtLength(len.current * f);
        return { x: pt.x, y: pt.y, f };
      }));
      setPebs([0.2, 0.34, 0.5, 0.66, 0.8].map((f) => { const pt = path.getPointAtLength(len.current * f); return { x: pt.x, y: pt.y, f }; }));
    };
    init();
    const update = () => {
      const el = curve.current;
      if (!el || !len.current) return;
      const r = el.getBoundingClientRect();
      const v = RM ? 1 : Math.min(1, Math.max(0, (innerHeight * 0.72 - r.top) / (r.height * 0.92)));
      setP(v);
    };
    update();
    let ticking = false;
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; update(); }); } };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    return () => { removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll); };
  }, [items, RM, pathD]);

  useEffect(() => {
    const path = prog.current, h = head.current;
    if (!path || !h || !len.current) return;
    path.style.strokeDashoffset = String(len.current * (1 - p));
    if (p > 0 && p < 1) {
      const pt = path.getPointAtLength(len.current * p);
      h.setAttribute('cx', String(pt.x)); h.setAttribute('cy', String(pt.y)); h.setAttribute('opacity', '1');
    } else h.setAttribute('opacity', '0');
  }, [p, marks]);

  return (
    <div className={`curve${tall ? ' tall' : ''}`} ref={curve} style={{ aspectRatio: `${VW}/${VH}` }}>
      <svg viewBox={`0 0 ${VW} ${VH}`} aria-hidden="true">
        <defs>
          <linearGradient id="cgrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--acc)' }} />
            <stop offset="1" style={{ stopColor: '#38bdf8' }} />
          </linearGradient>
        </defs>
        <path className="croad-o" d={pathD} />
        <path className="croad" d={pathD} />
        <path className="cdash" d={pathD} />
        <path className="cprog" ref={prog} d={pathD} style={len.current ? undefined : { strokeDasharray: 99999, strokeDashoffset: 99999 }} />
        {pebs.map((b) => <circle key={b.f} className={`peb${p >= b.f ? ' on' : ''}`} cx={b.x} cy={b.y} r={tall ? 8 : 10} />)}
        <circle className="chead" ref={head} r={tall ? 9 : 11} cx="70" cy="190" opacity="0" />
      </svg>
      {marks.map((m, i) => {
        const e = items[i]!;
        return (
          <a
            key={e.id}
            href={`#/experience/${e.id}`}
            className={`m${tall ? (m.f > 0.9 ? ' b' : m.x < VW / 2 ? ' ts' : ' l') : m.x > 600 ? ' r' : ''}${p >= m.f ? ' in' : ''}`}
            style={{ left: `${(m.x / VW) * 100}%`, top: `${(m.y / VH) * 100}%` }}
            aria-label={`View experience: ${e.role}, ${e.company}, ${when(e)}`}
          >
            <i className="hit" /><i className="pt"><b>{i + 1}</b></i><i className="stem" />
            <span className="tip">View Experience <span aria-hidden="true">→</span></span>
            <div className="txt">
              <h3>{e.role}</h3>
              <p className="mono" style={{ marginTop: '.2rem' }}>{e.company} · {when(e)}</p>
              <span className="go">View Experience <span aria-hidden="true">→</span></span>
            </div>
          </a>
        );
      })}
    </div>
  );
}

const CURVE_D = 'M90 190 C430 170 1090 150 1080 320 C1070 480 130 410 120 590 C110 740 760 780 1010 720';

const CURVE_TALL = 'M64 34 C64 130 64 150 120 190 C200 235 340 210 342 300 C344 390 150 380 80 430 C20 470 40 560 120 590 C220 625 344 600 344 690 C344 760 290 780 210 800';

/** Home page: the scroll-drawn path (landscape on desktop, portrait on phones). Each experience on it links to the Experience page. */
export function Experience({ d, sec }: { d: Portfolio; sec: Sec }) {
  const tall = useNarrow();
  if (!d.experiences.length) return null;
  return (
    <Section id={sec.key}>
      <SectionHead title={sec.title} subtitle={sec.subtitle ?? 'Scroll to draw the path.'} />
      <Curve key={tall ? 't' : 'w'} items={d.experiences} pathD={tall ? CURVE_TALL : CURVE_D} tall={tall} />
    </Section>
  );
}

const KEY_RE = /^([^:]{2,48}):\s+(.+)$/;
function Point({ text }: { text: string }) {
  const m = KEY_RE.exec(text);
  return <li>{m ? <><b>{m[1]}</b> {m[2]}</> : text}</li>;
}

function ExperienceCard({ e, idx }: { e: Exp; idx: number }) {
  const ref = useReveal<HTMLLIElement>();
  const academic = e.kind === 'academic';
  return (
    <li id={`exp-${e.id}`} className={`tl-item ${academic ? 'acad' : 'pro'} rv`} ref={ref} style={{ transitionDelay: `${idx * 60}ms` }}>
      <span className="tl-node" aria-hidden="true">{academic ? <GraduationCap size={18} strokeWidth={1.8} /> : <Briefcase size={18} strokeWidth={1.8} />}</span>
      <article className="glass tl-card">
        <header>
          <div className="tl-top">
            <span className="tl-dur">{when(e)}</span>
            <span className="tl-cat">{e.employmentType}</span>
          </div>
          <h2 className="tl-title">{e.role}</h2>
          <p className="co">{e.companyUrl ? <a href={e.companyUrl} {...extProps(e.companyUrl)}>{e.company}</a> : e.company}{e.location ? ` · ${e.location}` : ''}</p>
        </header>
        <Rich html={e.summary} />
        {e.responsibilities.length > 0 && (
          <>
            <h3 className="mini">{academic ? 'Key areas of development' : 'Responsibilities & contributions'}</h3>
            <ul className={`bul tl-list${academic ? ' keyed' : ''}`}>{e.responsibilities.map((r) => <Point key={r} text={r} />)}</ul>
          </>
        )}
        {e.skills.length > 0 && (
          <>
            <h3 className="mini">{academic ? 'Technologies' : 'Technology stack'}</h3>
            <Tags items={e.skills} />
          </>
        )}
        {e.caseStudy && (
          <div className="tl-project">
            <p className="mono">Project</p>
            <h3>{e.caseStudy.title}</h3>
            {e.caseStudy.tagline && <p>{e.caseStudy.tagline}</p>}
            <a className="btn mag" href={`#/case-studies/${e.caseStudy.slug}`}>View Case Study <Arrow /></a>
          </div>
        )}
        {e.isConfidential && <p className="confnote">{e.confidentialNote || 'Some details are confidential and intentionally left out.'}</p>}
      </article>
    </li>
  );
}

export function ExperiencePage({ d, focusId }: { d: Portfolio; sec?: Sec; focusId?: string }) {
  useEffect(() => {
    if (!focusId) return;
    const t = setTimeout(() => document.getElementById(`exp-${focusId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 450);
    return () => clearTimeout(t);
  }, [focusId]);
  return (
    <Section id="experience-page" first>
      <div style={{ marginBottom: '1.4rem' }}><a className="btn ghost mag" href="#/"><span aria-hidden="true">←</span> Back to portfolio</a></div>
      <SectionHead title="Experience" subtitle="From project-based learning to professional work." />
      {d.experiences.length === 0 ? <p className="sub">No experience is published yet.</p> : (
        <ol className="tl">
          {d.experiences.map((e, i) => <ExperienceCard key={e.id} e={e} idx={i} />)}
        </ol>
      )}
    </Section>
  );
}

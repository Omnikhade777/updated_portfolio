import { useEffect, useMemo, useRef, useState } from 'react';
import { prefersReducedMotion, useReveal } from '../lib/hooks';
import type { Experience as Exp, Portfolio, Section as Sec } from '../types';
import { Rich, Section, SectionHead, Tags, extProps } from './common';

const when = (e: Exp) => e.durationLabel || [e.startDate, e.isCurrent ? 'Present' : e.endDate].filter(Boolean).join(' – ') || e.employmentType;

/** The glowing curved timeline: the line draws as you scroll and each marker lights up when reached. */
function Curve({ items, pathD }: { items: Exp[]; pathD: string }) {
  const curve = useRef<HTMLDivElement>(null);
  const prog = useRef<SVGPathElement>(null);
  const head = useRef<SVGCircleElement>(null);
  const [marks, setMarks] = useState<{ x: number; y: number; f: number }[]>([]);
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
  }, [items, RM]);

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
    <div className="curve" ref={curve}>
      <svg viewBox="0 0 1200 820" aria-hidden="true">
        <path className="cbase" d={pathD} />
        <path className="cprog" ref={prog} d={pathD} style={len.current ? undefined : { strokeDasharray: 99999, strokeDashoffset: 99999 }} />
        <circle className="chead" ref={head} r="7" cx="70" cy="190" opacity="0" />
      </svg>
      {marks.map((m, i) => {
        const e = items[i]!;
        return (
          <div key={e.id} className={`m${m.x > 600 ? ' r' : ''}${p >= m.f ? ' in' : ''}`} style={{ left: `${(m.x / 1200) * 100}%`, top: `${(m.y / 820) * 100}%` }}>
            <i className="pt" /><i className="stem" />
            <div className="txt">
              <h3>{e.role}</h3>
              <p className="mono" style={{ marginTop: '.2rem' }}>{e.company} · {when(e)}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

const CURVE_D = 'M70 190 C420 200 760 230 1000 310 C1140 360 1170 480 1090 570 C1000 660 640 700 320 770';

export function Experience({ d, sec }: { d: Portfolio; sec: Sec }) {
  const listRef = useReveal<HTMLDivElement>();
  if (!d.experiences.length) return null;
  return (
    <Section id={sec.key}>
      <SectionHead title={sec.title} subtitle={sec.subtitle ?? 'Scroll to draw the path.'} />
      <Curve items={d.experiences} pathD={CURVE_D} />
      <ul className="vtl">
        {d.experiences.map((e) => (
          <li key={e.id}><h3>{e.role}</h3><p>{e.company} · {when(e)}</p></li>
        ))}
      </ul>
      <div className="expl rv" ref={listRef}>
        {d.experiences.map((e) => (
          <article className="glass expc" key={e.id}>
            <header>
              <p className="mono">{e.employmentType}{e.location ? ` · ${e.location}` : ''} · {when(e)}</p>
              <h3>{e.role}</h3>
              <p className="co">{e.companyUrl ? <a href={e.companyUrl} {...extProps(e.companyUrl)}>{e.company}</a> : e.company}</p>
            </header>
            <Rich html={e.summary} />
            {e.responsibilities.length > 0 && <ul className="bul">{e.responsibilities.map((r) => <li key={r}>{r}</li>)}</ul>}
            <Tags items={e.skills} />
            {e.isConfidential && <p className="confnote">{e.confidentialNote || 'Some details are confidential and intentionally left out.'}</p>}
          </article>
        ))}
      </div>
    </Section>
  );
}

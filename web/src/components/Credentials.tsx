import { ChevronLeft, ChevronRight, FileText } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useReveal } from '../lib/hooks';
import { Glyph } from '../lib/icons';
import type { Portfolio, Section as Sec } from '../types';
import { Rich, Section, SectionHead, extProps } from './common';

export function Education({ d, sec }: { d: Portfolio; sec: Sec }) {
  const ref = useReveal<HTMLDivElement>();
  if (!d.education.length) return null;
  return (
    <Section id={sec.key}>
      <SectionHead title={sec.title} subtitle={sec.subtitle} />
      <div className="edu rv" ref={ref}>
        {d.education.map((e) => (
          <article className="glass expc" key={e.id}>
            <p className="mono">{[e.startYear, e.endYear].filter(Boolean).join(' – ')}</p>
            <h3>{e.degree}{e.field ? ` in ${e.field}` : ''}</h3>
            <p className="co">{e.institution}{e.location ? `, ${e.location}` : ''}</p>
            {e.grade && <p className="grade">{e.grade}</p>}
            <Rich html={e.description} />
          </article>
        ))}
      </div>
    </Section>
  );
}

/** The swipeable 3D-ish carousel from the prototype, now fed by Achievements. */
export function Achievements({ d, sec }: { d: Portfolio; sec: Sec }) {
  const items = d.achievements;
  const [ci, setCi] = useState(Math.floor((items.length - 1) / 2));
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef({ x: null as number | null, moved: false });
  const reveal = useReveal<HTMLDivElement>();
  const go = useCallback((i: number) => setCi(Math.min(items.length - 1, Math.max(0, i))), [items.length]);

  useEffect(() => { if (ci > items.length - 1) setCi(Math.max(0, items.length - 1)); }, [items.length, ci]);
  const [step, setStep] = useState(0.62);
  useEffect(() => {
    const f = () => setStep((stage.current?.clientWidth ?? 900) < 600 ? 0.5 : 0.62);
    f(); addEventListener('resize', f); return () => removeEventListener('resize', f);
  }, []);

  if (!items.length) return null;
  const w = Math.min(330, (stage.current?.clientWidth ?? 900) * 0.64);

  return (
    <Section id={sec.key}>
      <SectionHead title={sec.title} subtitle={sec.subtitle} />
      <div
        className="cstage rv" ref={(n) => { (stage as React.MutableRefObject<HTMLDivElement | null>).current = n; (reveal as React.MutableRefObject<HTMLDivElement | null>).current = n; }}
        tabIndex={0} aria-label="Achievements carousel, use left and right arrow keys"
        onKeyDown={(e) => { if (e.key === 'ArrowRight') { e.preventDefault(); go(ci + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); go(ci - 1); } }}
        onPointerDown={(e) => { drag.current = { x: e.clientX, moved: false }; }}
        onPointerUp={(e) => {
          if (drag.current.x === null) return;
          const dx = e.clientX - drag.current.x; drag.current.x = null;
          if (Math.abs(dx) > 45) { drag.current.moved = true; go(ci + (dx < 0 ? 1 : -1)); setTimeout(() => { drag.current.moved = false; }, 60); }
        }}
        onPointerCancel={() => { drag.current.x = null; }}
      >
        {items.map((a, i) => {
          const off = i - ci, ab = Math.abs(off);
          return (
            <div
              key={a.id} className={`cert glass${off === 0 ? ' cur' : ''}`} role="group" aria-label={a.title}
              style={{
                transform: `translateX(calc(-50% + ${off * step * w}px)) scale(${1 - Math.min(ab, 3) * 0.13})`,
                opacity: ab > 2 ? 0 : 1 - ab * 0.3, zIndex: 10 - ab, filter: ab ? `blur(${ab * 1.4}px)` : 'none', pointerEvents: ab > 2 ? 'none' : 'auto',
              }}
              onClick={() => { if (!drag.current.moved) go(i); }}
            >
              <div>
                <span className="ic lg"><Glyph iconKey="lucide:trophy" size={22} /></span>
                <h3>{a.title}</h3>
                <p>{a.eventName}</p>
                {a.description && <Rich html={a.description} className="certd" />}
              </div>
              <span className="mono certf">
                {[a.category, a.year].filter(Boolean).join(' · ')}
                {a.documentUrl && <a href={a.documentUrl} aria-label={`Open document for ${a.title}`} onClick={(e) => e.stopPropagation()} {...extProps(a.documentUrl)}><FileText size={14} /></a>}
              </span>
            </div>
          );
        })}
      </div>
      {items.length > 1 && (
        <>
          <div className="cdots">
            {items.map((a, i) => <button key={a.id} type="button" aria-label={`Show ${a.title}`} aria-current={i === ci} onClick={() => go(i)} />)}
          </div>
          <div className="carrows">
            <button className="ibtn" type="button" aria-label="Previous" disabled={ci === 0} onClick={() => go(ci - 1)}><ChevronLeft size={18} /></button>
            <button className="ibtn" type="button" aria-label="Next" disabled={ci === items.length - 1} onClick={() => go(ci + 1)}><ChevronRight size={18} /></button>
          </div>
        </>
      )}
    </Section>
  );
}

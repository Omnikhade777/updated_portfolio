import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { prefersReducedMotion, useReveal } from '../lib/hooks';
import { Glyph } from '../lib/icons';
import type { MediaRef, Portfolio, Section as Sec, Skill } from '../types';
import { Section, SectionHead } from './common';

interface Anim { p: number; target: number; start: number; i: number; n: number; hot: boolean; leaving: boolean }
interface Item { key: string; skill: Skill }

/** Skills orbiting the portrait. Items are React elements; the per-frame motion is applied imperatively for smoothness. */
function Orbit({ catKey, skills, photo, photoLight, label }: { catKey: string; skills: Skill[]; photo: MediaRef | null; photoLight: MediaRef | null; label: string }) {
  const stage = useRef<HTMLDivElement>(null);
  const els = useRef(new Map<string, HTMLDivElement>());
  const anim = useRef(new Map<string, Anim>());
  const [items, setItems] = useState<Item[]>([]);
  const [booted, setBooted] = useState(false);
  const [pulse, setPulse] = useState(false);
  const visible = useRef(false);
  const raf = useRef(0);
  const last = useRef(0);
  const W = useRef(560);
  const ang = useRef(0.4);
  const slow = useRef(1);
  const first = useRef(true);
  const touchT = useRef<number>(0);
  const RM = useMemo(prefersReducedMotion, []);

  const render = useCallback((ts: number, dt: number) => {
    const w = W.current, Rx = w * 0.43, Ry = w * 0.19, cs = Math.cos(-0.2094), sn = Math.sin(-0.2094);
    const gone: string[] = [];
    anim.current.forEach((o, key) => {
      const el = els.current.get(key);
      if (!el) return;
      if (ts < o.start) { el.style.opacity = '0'; return; }
      o.p += (o.target - o.p) * (RM ? 1 : 1 - Math.exp(-dt * 7));
      if (o.target === 1 && o.p > 0.996) o.p = 1;
      if (o.target === 0 && o.p < 0.03) { gone.push(key); return; }
      const a = (o.i / o.n) * Math.PI * 2 + ang.current, d = Math.sin(a);
      const x0 = Math.cos(a) * Rx * o.p, y0 = d * Ry * o.p;
      const x = x0 * cs - y0 * sn, y = x0 * sn + y0 * cs;
      const t = (d + 1) / 2, sc = (0.72 + 0.28 * t) * (0.35 + 0.65 * o.p);
      el.style.transform = `translate(-50%,-50%) translate(${x.toFixed(1)}px,${(y + w * 0.06).toFixed(1)}px) scale(${sc.toFixed(3)})`;
      el.style.opacity = ((0.66 + 0.34 * t) * Math.min(1, o.p * 1.6)).toFixed(3);
      el.style.zIndex = String(o.hot ? 20 : d >= 0 ? 8 : 2);
    });
    if (gone.length) {
      gone.forEach((k) => anim.current.delete(k));
      setItems((cur) => cur.filter((it) => !gone.includes(it.key)));
    }
  }, [RM]);

  const frame = useCallback((ts: number) => {
    if (!visible.current || document.hidden) { raf.current = 0; return; }
    raf.current = requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (ts - last.current) / 1000));
    last.current = ts;
    let hov = false;
    anim.current.forEach((o) => { if (o.hot) hov = true; });
    slow.current += ((hov ? 0.12 : 1) - slow.current) * (1 - Math.exp(-dt * 6));
    ang.current += dt * 0.38 * slow.current;
    render(ts, dt);
  }, [render]);

  const kick = useCallback(() => {
    if (RM) { render(performance.now(), 0.016); return; }
    if (!raf.current && visible.current && !document.hidden) { last.current = performance.now(); raf.current = requestAnimationFrame(frame); }
  }, [RM, frame, render]);

  // size + visibility
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const size = () => { W.current = el.clientWidth || W.current; el.style.setProperty('--s', `${W.current}px`); if (RM) kick(); };
    size();
    const ro = 'ResizeObserver' in window ? new ResizeObserver(size) : null;
    ro?.observe(el);
    const io = 'IntersectionObserver' in window
      ? new IntersectionObserver((es) => { visible.current = !!es[0]?.isIntersecting; if (visible.current) setBooted(true); kick(); }, { threshold: 0.15 })
      : null;
    if (io) io.observe(el); else { visible.current = true; setBooted(true); }
    document.addEventListener('visibilitychange', kick);
    return () => { ro?.disconnect(); io?.disconnect(); document.removeEventListener('visibilitychange', kick); cancelAnimationFrame(raf.current); raf.current = 0; };
  }, [kick, RM]);

  // swap the set of technologies whenever the shared category (or its contents) changes
  const sig = `${catKey}|${skills.map((s) => s.id + s.name + s.iconKey).join(',')}`;
  useEffect(() => {
    if (!booted) return;
    const now = performance.now();
    anim.current.forEach((o) => { o.target = 0; o.leaving = true; });
    const fresh: Item[] = skills.map((s) => ({ key: `${catKey}:${s.id}`, skill: s }));
    fresh.forEach((it, i) => {
      anim.current.set(it.key, { p: RM ? 1 : 0, target: 1, start: now + (first.current ? 150 : 320) + i * 85, i, n: fresh.length, hot: false, leaving: false });
    });
    setItems((cur) => [...cur.filter((c) => anim.current.get(c.key)?.leaving), ...fresh.filter((f) => !cur.some((c) => c.key === f.key))]);
    if (!first.current && !RM) { setPulse(true); setTimeout(() => setPulse(false), 700); }
    first.current = false;
    kick();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, booted, kick, RM]);

  const setRef = (key: string) => (el: HTMLDivElement | null) => { if (el) els.current.set(key, el); else els.current.delete(key); };
  const hit = (e: React.PointerEvent) => (e.target as Element).closest<HTMLElement>('.ob')?.dataset.key ?? null;
  const clearHot = () => anim.current.forEach((o, k) => { o.hot = false; els.current.get(k)?.classList.remove('hot'); });
  const setHot = (key: string, v: boolean) => { const o = anim.current.get(key); if (!o) return; o.hot = v; els.current.get(key)?.classList.toggle('hot', v); };

  return (
    <div className="orbit">
      <div className={`ostage${pulse ? ' pulse' : ''}`} ref={stage} role="img" aria-label={label}>
        <i className="oring c" /><i className="oring a" /><i className="oring b" />
        <div className="oglow" />
        {photo && (
          <div className="ophoto">
            <img className="im-d" src={photo.url} alt={photo.alt || ''} width={photo.width ?? 600} height={photo.height ?? 800} />
            <img className="im-l" src={(photoLight ?? photo).url} alt="" aria-hidden="true" width={photo.width ?? 600} height={photo.height ?? 800} />
          </div>
        )}
        <div
          className="olayer"
          onPointerOver={(e) => { if (e.pointerType === 'touch') return; const k = hit(e); if (k) setHot(k, true); }}
          onPointerOut={(e) => { const k = hit(e); if (k) setHot(k, false); }}
          onPointerDown={(e) => {
            if (e.pointerType !== 'touch') return;
            const k = hit(e); if (!k) return;
            clearHot(); setHot(k, true);
            clearTimeout(touchT.current);
            touchT.current = window.setTimeout(clearHot, 1800);
          }}
        >
          {items.map((it) => (
            <div key={it.key} data-key={it.key} className="ob" aria-hidden="true" ref={setRef(it.key)}>
              <Glyph iconKey={it.skill.iconKey} media={it.skill.icon} name={it.skill.name} size={24} />
              <span className="nm">{it.skill.name}</span>
            </div>
          ))}
        </div>
      </div>
      <ul className="sr">{skills.map((s) => <li key={s.id}>{s.name}</li>)}</ul>
    </div>
  );
}

export function Skills({ d, sec }: { d: Portfolio; sec: Sec }) {
  const cats = useMemo(() => d.skillCategories.filter((c) => c.skills.length > 0), [d.skillCategories]);
  const [sel, setSel] = useState<string | null>(null);
  const cat = cats.find((c) => c.id === sel) ?? cats[0];
  const tilesRef = useReveal<HTMLDivElement>();
  if (!cat) return null;
  const photo = d.profile?.photo ?? null;
  const showOrbit = d.features.techOrbit;

  return (
    <Section id={sec.key}>
      <SectionHead title={sec.title} subtitle={sec.subtitle} />
      <div className="shead" style={{ marginTop: '-1rem' }}>
        {showOrbit && (
          <Orbit catKey={cat.id} skills={cat.skills} photo={photo} photoLight={d.profile?.photoLight ?? null} label={`${d.profile?.fullName ?? 'Profile'} surrounded by orbiting technology logos`} />
        )}
        {cats.length > 1 && (
          <div className="tabs" role="tablist" aria-label="Skill categories">
            {cats.map((c) => (
              <button key={c.id} className="tab" role="tab" type="button" aria-selected={c.id === cat.id} onClick={() => setSel(c.id)}>{c.name}</button>
            ))}
          </div>
        )}
        <p className="ocap mono" aria-live="polite">{cat.name}: {cat.skills.length} {cat.skills.length === 1 ? 'technology' : 'technologies'}{showOrbit ? '. Hover or tap a logo to see its name.' : ''}</p>
      </div>
      <div className="tiles rv" ref={tilesRef} role="tabpanel">
        {cat.skills.map((s, i) => (
          <div className="tile glass" style={{ ['--k' as string]: i }} key={`${cat.id}:${s.id}`}>
            <span className="ic lg"><Glyph iconKey={s.iconKey} media={s.icon} name={s.name} size={24} /></span>
            <h3>{s.name}</h3>
          </div>
        ))}
      </div>
    </Section>
  );
}

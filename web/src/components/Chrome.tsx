import { ArrowUp, MessageCircle, Moon, Sun, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { track } from '../lib/api';
import { prefersReducedMotion, useTheme } from '../lib/hooks';
import { SocialGlyph } from '../lib/icons';
import type { Portfolio } from '../types';

/* ---------------------------------------------------------------- cursor + magnetic buttons */
export function Cursor({ enabled }: { enabled: boolean }) {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const reduced = prefersReducedMotion();
    let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my, started = false, raf = 0;

    const loop = () => {
      rx += (mx - rx) * 0.17;
      ry += (my - ry) * 0.17;
      if (ring.current) ring.current.style.transform = `translate3d(${rx}px,${ry}px,0)`;
      raf = requestAnimationFrame(loop);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const target = e.target as Element | null;
      // magnetic buttons work even if the custom cursor is switched off in the CMS
      if (!reduced) {
        const m = target?.closest?.('.mag') as HTMLElement | null;
        if (m) {
          const r = m.getBoundingClientRect();
          m.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px,${(e.clientY - r.top - r.height / 2) * 0.35}px)`;
        }
      }
      if (!enabled) return;
      mx = e.clientX; my = e.clientY;
      if (!started) { started = true; root.classList.add('has-cursor'); rx = mx; ry = my; raf = requestAnimationFrame(loop); }
      if (dot.current) dot.current.style.transform = `translate3d(${mx}px,${my}px,0)`;
      const hov = target?.closest?.('a,button,input,textarea,select,.mag,.tab,[data-cursor]');
      const lab = target?.closest?.('[data-cursor]') as HTMLElement | null;
      ring.current?.classList.toggle('hov', !!hov);
      ring.current?.classList.toggle('lab', !!lab);
      if (label.current) label.current.textContent = lab?.dataset.cursor ?? '';
    };
    const onOut = (e: PointerEvent) => {
      const m = (e.target as Element | null)?.closest?.('.mag') as HTMLElement | null;
      if (m) m.style.transform = '';
    };
    addEventListener('pointermove', onMove, { passive: true });
    addEventListener('pointerout', onOut);
    return () => {
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerout', onOut);
      cancelAnimationFrame(raf);
      root.classList.remove('has-cursor');
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <>
      <div className="cdot" ref={dot} />
      <div className="cring" ref={ring}><i /><span ref={label} /></div>
    </>
  );
}

/* ---------------------------------------------------------------- three.js background (loaded lazily) */
export function StarField({ enabled }: { enabled: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!enabled || !canvas.current) return;
    let disposed = false;
    let cleanup = () => {};
    const start = async () => {
      const THREE = await import('three');
      if (disposed || !canvas.current) return;
      const cv = canvas.current;
      const RM = prefersReducedMotion();
      const root = document.documentElement;
      let renderer: import('three').WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'low-power' });
      } catch { setFailed(true); return; }
      const pr = Math.min(devicePixelRatio || 1, 1.75);
      renderer.setPixelRatio(pr);
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
      camera.position.z = 12;

      const N = 1400, pos = new Float32Array(N * 3), seed = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 90; pos[i * 3 + 1] = (Math.random() - 0.5) * 60; pos[i * 3 + 2] = -50 + Math.random() * 56; seed[i] = Math.random();
      }
      const sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      sg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
      const SU = { uTime: { value: 0 }, uPR: { value: pr }, uC: { value: new THREE.Color('#ffffff') } };
      const sm = new THREE.ShaderMaterial({
        uniforms: SU, transparent: true, depthWrite: false,
        vertexShader: `attribute float aSeed;uniform float uTime;uniform float uPR;varying float vA;
          void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mv;
          float d=-mv.z;gl_PointSize=(0.9+aSeed*1.7)*uPR*clamp(22.0/d,0.9,2.6);
          vA=0.3+0.7*(0.5+0.5*sin(uTime*(0.5+aSeed*1.6)+aSeed*40.0));}`,
        fragmentShader: `uniform vec3 uC;varying float vA;
          void main(){float a=smoothstep(0.5,0.0,length(gl_PointCoord-0.5));gl_FragColor=vec4(uC,a*vA);}`,
      });
      const stars = new THREE.Points(sg, sm);
      scene.add(stars);

      const world = new THREE.Group();
      scene.add(world);
      const solids: { g: import('three').Group; x: number; y: number; sp: number; phase: number }[] = [];
      const mats: (import('three').MeshBasicMaterial | import('three').PointsMaterial)[] = [];
      const addSolid = (geo: import('three').BufferGeometry, x: number, y: number, z: number, sp: number, phase: number) => {
        const g = new THREE.Group();
        const m = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, wireframe: true });
        const p = new THREE.PointsMaterial({ size: 0.07, transparent: true, opacity: 0.9, depthWrite: false });
        mats.push(m, p);
        g.add(new THREE.Mesh(geo, m)); g.add(new THREE.Points(geo, p));
        g.position.set(x, y, z); world.add(g); solids.push({ g, x, y, sp, phase });
      };
      addSolid(new THREE.IcosahedronGeometry(1.5, 0), 1.4, 2.6, -2, 0.5, 0);
      addSolid(new THREE.DodecahedronGeometry(1.1, 0), 6.2, 0.2, -4, 0.4, 2);
      addSolid(new THREE.OctahedronGeometry(0.9, 0), -7, -2.6, -3, 0.6, 4);
      addSolid(new THREE.TetrahedronGeometry(0.7, 0), -1.2, -4.6, -1, 0.7, 1);
      addSolid(new THREE.IcosahedronGeometry(0.8, 1), 9.2, -5, -5, 0.3, 3);

      let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
      const render = (t: number) => {
        cx += (tx - cx) * 0.04; cy += (ty - cy) * 0.04;
        camera.position.x = cx * 1.4; camera.position.y = -cy; camera.lookAt(0, 0, 0);
        stars.position.y = scrollY * 0.0016; world.position.y = scrollY * 0.0055;
        solids.forEach((s) => {
          s.g.rotation.x = t * 0.12 * s.sp + s.phase; s.g.rotation.y = t * 0.17 * s.sp;
          s.g.position.y = s.y + Math.sin(t * 0.5 * s.sp + s.phase) * 0.35;
        });
        renderer.render(scene, camera);
      };
      const still = () => { SU.uTime.value = 3; render(0); };
      const resize = () => {
        const w = innerWidth, h = innerHeight;
        renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
        const k = Math.min(1, Math.max(0.35, w / h / 1.7));
        solids.forEach((s) => { s.g.position.x = s.x * k; });
        still();
      };
      const colors = () => {
        const cs = getComputedStyle(root), fg = cs.getPropertyValue('--fg').trim(), ac = cs.getPropertyValue('--acc').trim();
        SU.uC.value.set(fg);
        mats.forEach((m, i) => m.color.set(i % 4 < 2 ? fg : ac));
        if (RM) still();
      };
      const frame = (ms: number) => {
        if (document.hidden) { raf = 0; return; }
        raf = requestAnimationFrame(frame);
        SU.uTime.value = ms * 0.001; render(ms * 0.001);
      };
      const kick = () => { if (!RM && !raf && !document.hidden) raf = requestAnimationFrame(frame); };
      const onPointer = (e: PointerEvent) => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; };
      const onScroll = () => { if (RM) still(); };

      addEventListener('pointermove', onPointer, { passive: true });
      addEventListener('resize', resize);
      addEventListener('scroll', onScroll, { passive: true });
      addEventListener('om-theme', colors);
      document.addEventListener('visibilitychange', kick);
      colors(); resize(); kick();

      cleanup = () => {
        cancelAnimationFrame(raf);
        removeEventListener('pointermove', onPointer);
        removeEventListener('resize', resize);
        removeEventListener('scroll', onScroll);
        removeEventListener('om-theme', colors);
        document.removeEventListener('visibilitychange', kick);
        sg.dispose(); sm.dispose(); mats.forEach((m) => m.dispose()); renderer.dispose();
      };
    };
    start().catch(() => setFailed(true));
    return () => { disposed = true; cleanup(); };
  }, [enabled]);

  if (!enabled || failed) return null;
  return <canvas id="gl" ref={canvas} aria-hidden="true" />;
}

/* ---------------------------------------------------------------- announcement */
export function Announcement({ a }: { a: NonNullable<Portfolio['announcement']> }) {
  const key = `om-ann-${a.text}`;
  const [hidden, setHidden] = useState(() => { try { return sessionStorage.getItem(key) === '1'; } catch { return false; } });
  if (hidden) return null;
  return (
    <div className={`ann ${a.tone}`} role="region" aria-label="Announcement">
      <p>
        {a.text}
        {a.linkUrl && a.linkLabel && (
          <>{' '}<a href={a.linkUrl} {...(/^https?:/i.test(a.linkUrl) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{a.linkLabel}</a></>
        )}
      </p>
      {a.dismissible && (
        <button type="button" aria-label="Dismiss announcement" onClick={() => { try { sessionStorage.setItem(key, '1'); } catch { /* ignore */ } setHidden(true); }}>
          <X size={16} />
        </button>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- navigation */
/** Monogram + name + one short descriptor taken from the profile title. All text comes from the CMS. */
function Wordmark({ d }: { d: Portfolio }) {
  const name = d.site.logoText || d.profile?.fullName || '';
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
  const parts = (d.profile?.title ?? '').split('|').map((s) => s.trim()).filter(Boolean);
  const role = parts[1] ?? parts[0] ?? '';
  return (
    <>
      <span className="wm-badge" aria-hidden="true">{initials}</span>
      <span className="wm-text"><b>{name}</b>{role && <small>{role}</small>}</span>
    </>
  );
}

export function Nav({ d, links, hasBanner, cta: ctaOverride, homeHref = '#top' }: { d: Portfolio; links: { label: string; href: string; external: boolean }[]; hasBanner: boolean; cta?: { label: string; href: string } | null; homeHref?: string }) {
  const { theme, toggle } = useTheme();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState('');
  const prog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let ticking = false;
    const update = () => {
      ticking = false;
      const H = document.documentElement.scrollHeight - innerHeight;
      if (prog.current) prog.current.style.transform = `scaleX(${H > 0 ? scrollY / H : 0})`;
      setScrolled(scrollY > 30);
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    update();
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.documentElement.style.overflow = open ? 'hidden' : '';
    return () => { document.documentElement.style.overflow = ''; };
  }, [open]);

  const anchors = links.filter((l) => l.href.startsWith('#')).map((l) => l.href.slice(1)).join(',');
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => { if (e.isIntersecting) setActive(`#${e.target.id}`); }),
      { rootMargin: '-45% 0px -50% 0px' },
    );
    anchors.split(',').filter(Boolean).forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, [anchors]);

  const showTheme = d.navigation.showThemeToggle;
  const cta = ctaOverride === undefined ? d.navigation.cta : ctaOverride;
  const click = () => setOpen(false);

  return (
    <>
      <div className="prog" ref={prog} />
      <nav className={`nav${scrolled ? ' sc' : ''}${hasBanner ? ' withann' : ''}`} aria-label="Main">
        <div className="wrap">
          <a className="logo mag" href={homeHref} aria-label={`${d.site.logoText}, back to top`}>
            {d.site.logo ? <img src={d.site.logo.url} alt={d.site.logo.alt || d.site.logoText} height={28} style={{ height: 28, width: 'auto' }} /> : <Wordmark d={d} />}
          </a>
          <div className="nav-l">
            {links.map((l) => (
              <a key={l.href + l.label} href={l.href} className={active === l.href ? 'act' : undefined} {...(l.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{l.label}</a>
            ))}
          </div>
          <div className="nav-r">
            {cta && <a className="btn mag navcta" href={cta.href}>{cta.label}</a>}
            {showTheme && (
              <button className="ibtn" type="button" onClick={toggle} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>
                {theme === 'dark' ? <Moon size={18} strokeWidth={1.8} /> : <Sun size={18} strokeWidth={1.8} />}
              </button>
            )}
            <button className="mbtn" type="button" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button>
          </div>
        </div>
      </nav>
      <div className={`menu${open ? ' open' : ''}`} id="menu">
        {links.map((l) => <a key={l.href + l.label} href={l.href} onClick={click}>{l.label}</a>)}
        {cta && <a href={cta.href} onClick={click}>{cta.label}</a>}
      </div>
    </>
  );
}

/* ---------------------------------------------------------------- floating whatsapp */
export function FloatingWhatsapp({ w }: { w: Portfolio['whatsapp'] }) {
  if (!w.enabled || !w.floating || !w.url) return null;
  return (
    <a
      className={`wafab ${w.floatingPosition === 'bottom-left' ? 'left' : 'right'}`}
      href={w.url}
      aria-label={w.buttonText}
      title={w.buttonText}
      {...(w.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      <MessageCircle size={26} strokeWidth={1.8} />
    </a>
  );
}

/* ---------------------------------------------------------------- footer */
export function Footer({ d }: { d: Portfolio }) {
  const f = d.footer;
  const links = f.links.filter((l) => l.isVisible);
  return (
    <footer className="foot">
      <div className="wrap footg">
        <div>
          {f.text && <p>{f.text}</p>}
          <p className="mono" style={{ marginTop: '.5rem' }}>{d.site.copyright}</p>
        </div>
        <div className="footr">
          {f.showSocialLinks && d.socialLinks.length > 0 && (
            <ul className="socials">
              {d.socialLinks.map((s) => (
                <li key={s.id}>
                  <a className="ibtn" href={s.url} aria-label={s.label} title={s.label} onClick={() => s.trackKey && track(s.trackKey)} {...(/^https?:/i.test(s.url) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                    <SocialGlyph iconKey={s.iconKey} platform={s.platform} />
                  </a>
                </li>
              ))}
            </ul>
          )}
          {links.length > 0 && (
            <ul className="flinks">
              {links.map((l) => <li key={l.href + l.label}><a href={l.href} {...(/^https?:/i.test(l.href) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{l.label}</a></li>)}
            </ul>
          )}
          {f.showBackToTop && <a className="mono mag totop" href="#top"><ArrowUp size={14} /> Back to top</a>}
        </div>
      </div>
    </footer>
  );
}

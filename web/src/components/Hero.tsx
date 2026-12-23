import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../lib/hooks';
import type { Portfolio } from '../types';
import { Arrow, Rich, SocialButtons, WhatsappButton } from './common';

function useTerminal(d: Portfolio) {
  const ref = useRef<HTMLDivElement>(null);
  const steps: { c: string; o: string[] }[] = [];
  if (d.profile?.fullName) steps.push({ c: 'whoami', o: [d.profile.fullName] });
  if (d.profile?.title) steps.push({ c: 'cat role.txt', o: d.profile.title.split('|').map((s) => s.trim()).filter(Boolean) });
  if (d.skillCategories.length) steps.push({ c: 'ls -la skills/', o: d.skillCategories.map((c) => `drwxr-xr-x  ${c.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`) });
  if (d.availability) steps.push({ c: 'cat status.txt', o: [d.availability.label, ...(d.availability.detail ? [d.availability.detail] : [])] });
  const sig = JSON.stringify(steps);

  useEffect(() => {
    const tb = ref.current;
    if (!tb) return;
    tb.replaceChildren();
    const RM = prefersReducedMotion();
    let dead = false;
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    (async () => {
      await wait(RM ? 0 : 700);
      for (const s of steps) {
        if (dead) return;
        const row = document.createElement('div');
        const p = document.createElement('span'); p.className = 'p'; p.textContent = '$';
        const c = document.createElement('span');
        row.append(p, ' ', c); tb.appendChild(row);
        for (const ch of s.c) { if (dead) return; c.textContent += ch; await wait(RM ? 0 : 50); }
        await wait(RM ? 0 : 240);
        for (const o of s.o) {
          if (dead) return;
          const od = document.createElement('div'); od.className = 'o'; od.textContent = o; tb.appendChild(od);
          await wait(RM ? 0 : 70);
        }
      }
      if (dead) return;
      const l = document.createElement('div');
      const p = document.createElement('span'); p.className = 'p'; p.textContent = '$';
      const cur = document.createElement('span'); cur.className = 'cur';
      l.append(p, ' ', cur); tb.appendChild(l);
    })();
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  return { ref, hasSteps: steps.length > 0, steps };
}

const dot: Record<string, string> = { available: '#28c840', limited: '#febc2e', unavailable: '#ff5f57' };

export function Hero({ d }: { d: Portfolio }) {
  const h = d.hero;
  const term = useTerminal(d);
  if (!h && !d.profile) return <header id="top" className="hero" />;
  const headline = h?.headline ?? d.profile?.fullName ?? '';
  const a = d.availability;
  const p = h?.primaryCta;
  const s = h?.secondaryCta;
  const resumeOk = d.resume.enabled && d.resume.downloadUrl;
  const showSecondary = !!s?.show && (s.action === 'link' || resumeOk);
  const secondaryHref = s?.action === 'resume' ? d.resume.downloadUrl! : s?.href;

  return (
    <header className="hero" id="top">
      <div className="wrap">
        <div className={`hero-g${term.hasSteps ? '' : ' solo'}`}>
          <div>
            {(a && h?.showAvailability !== false) || (h?.showPhoto && h.photo) ? (
              <p className="pill hr" style={{ ['--d' as string]: 0 }}>
                {h?.showPhoto && h.photo && <img className="avatar" src={h.photo.url} alt={h.photo.alt || ''} width={22} height={22} />}
                {a && h?.showAvailability !== false && (
                  <>
                    <i className="statusdot" style={{ background: dot[a.status] }} aria-hidden="true" />
                    <span>{a.label}</span>
                  </>
                )}
              </p>
            ) : h?.eyebrow ? <p className="pill hr" style={{ ['--d' as string]: 0 }}><b>&gt;_</b> {h.eyebrow}</p> : null}

            <h1 className="h1 hr" style={{ ['--d' as string]: 1 }}>{headline}</h1>
            {h?.tagline && <p className="tagline hr" style={{ ['--d' as string]: 1 }}>{h.tagline}</p>}
            {h?.subheadline && <Rich html={h.subheadline} className="lead hr" />}
            {h && h.highlights.length > 0 && (
              <ul className="chips hr" style={{ ['--d' as string]: 3 }}>{h.highlights.map((x) => <li key={x}>{x}</li>)}</ul>
            )}
            <div className="cta hr" style={{ ['--d' as string]: 4 }}>
              {p?.show && <a className="btn mag" href={p.href}>{p.label} <Arrow /></a>}
              {showSecondary && s && <a className="btn ghost mag" href={secondaryHref}>{s.label}</a>}
              {h?.showWhatsapp && d.whatsapp.enabled && d.whatsapp.showInHero && <WhatsappButton w={d.whatsapp} />}
            </div>
            {h?.showSocialLinks && d.socialLinks.length > 0 && (
              <div className="hr" style={{ ['--d' as string]: 5, marginTop: '1.4rem' }}><SocialButtons links={d.socialLinks} /></div>
            )}
          </div>
          {term.hasSteps && (
            <div className="term hr" style={{ ['--d' as string]: 3 }} role="img" aria-label={`Terminal window: ${term.steps.map((x) => x.c).join(', ')}`}>
              <div className="term-h"><i className="r" /><i className="y" /><i className="g" /><span>{(d.profile?.fullName ?? 'portfolio').toLowerCase().replace(/\s+/g, '')}@portfolio ~</span></div>
              <div className="term-b" ref={term.ref} aria-hidden="true" />
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

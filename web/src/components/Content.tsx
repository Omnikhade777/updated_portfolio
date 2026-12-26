import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Glyph } from '../lib/icons';
import { useReveal } from '../lib/hooks';
import type { Portfolio, Section as Sec } from '../types';
import { Arrow, Rich, Section, SectionHead, Tags, extProps } from './common';

export function Services({ d, sec }: { d: Portfolio; sec: Sec }) {
  const ref = useReveal<HTMLDivElement>();
  const [open, setOpen] = useState(false);
  if (!d.services.length) return null;
  return (
    <Section id={sec.key}>
      <SectionHead title={sec.title} subtitle={sec.subtitle} />
      <button type="button" className="svcbar glass" aria-expanded={open} aria-controls="svc-panel" onClick={() => setOpen((o) => !o)}>
        <span><b>{open ? 'Hide services' : 'View all services'}</b><small>{d.services.length} {d.services.length === 1 ? 'service' : 'services'} I offer</small></span>
        <span className="chev" aria-hidden="true"><ChevronDown size={18} /></span>
      </button>
      <div id="svc-panel" className={`svcpanel${open ? ' open' : ''}`} aria-hidden={!open} {...(open ? {} : { inert: '' as unknown as undefined })}><div>
      <div className="pgrid rv" ref={ref}>
        {d.services.map((s, k) => (
          <article className="pcard glass svc" style={{ ['--k' as string]: k }} key={s.id}>
            <span className="ic lg"><Glyph iconKey={s.iconKey ?? 'lucide:code'} name={s.title} size={24} /></span>
            <h3>{s.title}</h3>
            <Rich html={s.description} className="d" />
            <Tags items={s.skills} />
            {s.ctaUrl && <a className="vp" href={s.ctaUrl} {...extProps(s.ctaUrl)}>{s.ctaLabel || 'Learn more'} <Arrow /></a>}
          </article>
        ))}
      </div>
      </div></div>
    </Section>
  );
}

export function Process({ d, sec }: { d: Portfolio; sec: Sec }) {
  const ref = useReveal<HTMLOListElement>();
  if (!d.process.length) return null;
  return (
    <Section id={sec.key}>
      <SectionHead title={sec.title} subtitle={sec.subtitle} />
      <ol className="proc rv" ref={ref}>
        {d.process.map((p, k) => (
          <li className="glass" style={{ ['--k' as string]: k }} key={p.id}>
            <div className="procn"><span className="mono">Step {p.step}</span><span className="ic lg"><Glyph iconKey={p.iconKey ?? 'lucide:code'} name={p.title} size={22} /></span></div>
            <h3>{p.title}</h3>
            <Rich html={p.description} />
          </li>
        ))}
      </ol>
    </Section>
  );
}

export function CaseStudyPage({ d, sec, slug }: { d: Portfolio; sec?: Sec; slug?: string }) {
  const list = slug ? d.caseStudies.filter((c) => c.slug === slug) : d.caseStudies;
  const back = slug ? { href: '#/experience', label: 'Back to experience' } : { href: '#/', label: 'Back to portfolio' };
  return (
    <Section id="case-studies" first>
      <div style={{ marginBottom: '1.4rem' }}><a className="btn ghost mag" href={back.href}><span aria-hidden="true">←</span> {back.label}</a></div>
      {!slug && <SectionHead title={sec?.title ?? 'Case Study'} subtitle={sec?.subtitle} />}
      {list.length === 0 && <p className="sub">{slug ? 'This case study is not available.' : 'No case studies are published yet.'}</p>}
      {list.map((c) => <CaseStudyCard key={c.id} c={c} />)}
    </Section>
  );
}

function CaseStudyCard({ c }: { c: Portfolio['caseStudies'][number] }) {
  const ref = useReveal<HTMLElement>();
  return (
    <article className="case glass rv" ref={ref}>
      <header>
        <p className="mono">{c.isFeatured ? 'Featured case study' : 'Case study'}{c.durationLabel ? ` · ${c.durationLabel}` : ''}</p>
        <h3 className="h2 casetitle">{c.title}</h3>
        {c.tagline && <p className="sub" style={{ marginInline: 0 }}>{c.tagline}</p>}
        {c.isConfidential && <p className="confnote">{c.confidentialNote || 'Sanitized overview. Confidential details are intentionally left out.'}</p>}
      </header>
      {c.cover && <img className="casecover" src={c.cover.url} alt={c.cover.alt} loading="lazy" />}
      {c.overview && <Rich html={c.overview} />}
      <div className="cols2">
        {c.problem && <div><h4 className="mini">Problem</h4><Rich html={c.problem} /></div>}
        {c.solution && <div><h4 className="mini">Solution</h4><Rich html={c.solution} /></div>}
      </div>
      {c.architecture.length > 0 && (
        <>
          <h4 className="mini">Architecture</h4>
          <div className="arch">
            {c.architecture.map((l) => (
              <div className="layer" key={l.layer}>
                <b className="mono">{l.layer}</b>
                <ul className="tags">{l.items.map((i) => <li key={i}>{i}</li>)}</ul>
              </div>
            ))}
          </div>
        </>
      )}
      <div className="cols3">
        {c.role.length > 0 && <div><h4 className="mini">My role</h4><ul className="bul">{c.role.map((x) => <li key={x}>{x}</li>)}</ul></div>}
        {c.features.length > 0 && <div><h4 className="mini">Key features</h4><ul className="bul">{c.features.map((x) => <li key={x}>{x}</li>)}</ul></div>}
        {c.impact.length > 0 && <div><h4 className="mini">Business impact</h4><ul className="bul">{c.impact.map((x) => <li key={x}>{x}</li>)}</ul></div>}
      </div>
      <Tags items={c.skills} />
      {c.gallery.length > 0 && (
        <div className="gallery">{c.gallery.map((g) => <img key={g.url} src={g.url} alt={g.alt} loading="lazy" />)}</div>
      )}
    </article>
  );
}

export function Testimonials({ d, sec }: { d: Portfolio; sec: Sec }) {
  const ref = useReveal<HTMLDivElement>();
  if (!d.testimonials.length) return null;
  return (
    <Section id={sec.key}>
      <SectionHead title={sec.title} subtitle={sec.subtitle} />
      <div className="pgrid rv" ref={ref}>
        {d.testimonials.map((t, k) => (
          <figure className="pcard glass" style={{ ['--k' as string]: k, margin: 0 }} key={t.id}>
            <blockquote className="d">“{t.quote}”</blockquote>
            <figcaption className="tfoot">
              {t.avatar && <img className="avatar lgav" src={t.avatar.url} alt="" width={40} height={40} loading="lazy" />}
              <span><b>{t.authorName}</b><br /><span className="mono">{[t.authorRole, t.company].filter(Boolean).join(' · ')}</span></span>
            </figcaption>
          </figure>
        ))}
      </div>
    </Section>
  );
}

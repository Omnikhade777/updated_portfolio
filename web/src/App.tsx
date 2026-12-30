import { useEffect, useMemo, useState } from 'react';
import { About } from './components/About';
import { Achievements, Education } from './components/Credentials';
import { Announcement, Cursor, Footer, FloatingWhatsapp, Nav, StarField } from './components/Chrome';
import { CaseStudyPage, Process, Services, Testimonials } from './components/Content';
import { Contact } from './components/Contact';
import { Experience, ExperiencePage } from './components/Experience';
import { Hero } from './components/Hero';
import { Projects } from './components/Projects';
import { Skills } from './components/Skills';
import { useSeo } from './lib/seo';
import { usePortfolio } from './lib/usePortfolio';
import type { Portfolio, Section } from './types';

const params = new URLSearchParams(location.search);
const PREVIEW = params.get('preview') === '1';

/** Which sections actually have something to show. Empty ones are hidden along with their nav link. */
function hasContent(key: string, d: Portfolio): boolean {
  switch (key) {
    case 'hero': return false; // rendered separately at the top
    case 'about': return !!d.about;
    case 'skills': return d.skillCategories.some((c) => c.skills.length);
    case 'services': return d.services.length > 0;
    case 'experience': return d.experiences.length > 0;
    case 'caseStudies': return d.caseStudies.length > 0;
    case 'projects': return d.projects.length > 0;
    case 'process': return d.process.length > 0;
    case 'education': return d.education.length > 0;
    case 'achievements': return d.achievements.length > 0;
    case 'testimonials': return d.testimonials.length > 0;
    case 'contact': return !!d.contact;
    default: return false;
  }
}

const RENDER: Record<string, (p: { d: Portfolio; sec: Section }) => JSX.Element | null> = {
  about: About, skills: Skills, services: Services, experience: Experience, projects: Projects,
  process: Process, education: Education, achievements: Achievements, testimonials: Testimonials, contact: Contact,
};

/** Tiny hash router. "#/case-studies" is its own page; plain "#about" anchors stay on the home page. */
function useRoute() {
  const read = () => (location.hash.startsWith('#/') ? location.hash.slice(1).split('?')[0]! : '/');
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => { const r = read(); setRoute((p) => { if (p !== r) window.scrollTo(0, 0); return r; }); };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return route;
}

export default function App() {
  const route = useRoute();
  const { state, reload } = usePortfolio(PREVIEW);
  const d = state.status === 'ready' ? state.data : null;
  useSeo(d);

  useEffect(() => {
    document.documentElement.style.scrollBehavior = d && !d.features.smoothScroll ? 'auto' : '';
    requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('ready')));
  }, [d]);

  const visible = useMemo(() => (d ? d.sections.filter((s) => hasContent(s.key, d)) : []), [d]);
  const links = useMemo(() => {
    if (!d) return [];
    const present = new Set(visible.map((s) => `#${s.key}`));
    return d.navigation.links.filter((l) => !l.href.startsWith('#') || present.has(l.href));
  }, [d, visible]);

  const onCase = route.startsWith('/case-studies');
  const onExp = route === '/experience' || route.startsWith('/experience/');
  const expId = route.startsWith('/experience/') ? decodeURIComponent(route.slice('/experience/'.length)) : undefined;
  const caseSlug = route.startsWith('/case-studies/') ? decodeURIComponent(route.slice('/case-studies/'.length)) : undefined;
  if (state.status === 'loading') return <div className="boot" role="status" aria-live="polite"><span className="bootdot" /> Loading…</div>;
  if (state.status === 'error' || !d) {
    return (
      <div className="boot err" role="alert">
        <p>The portfolio could not be loaded right now.</p>
        <button className="btn mag" type="button" onClick={() => void reload()}>Try again</button>
      </div>
    );
  }

  return (
    <>
      {/* The experience and case-study pages stay plain: no floating shapes behind the content. */}
      <StarField enabled={d.features.backgroundEffects && !onExp && !onCase} />
      <Cursor enabled={d.features.customCursor} />
      {PREVIEW && <div className="previewbar">Preview mode: unpublished drafts are visible here.</div>}
      {d.announcement && <Announcement a={d.announcement} />}
      {onCase || onExp ? (
        <>
          <Nav d={d} links={[{ label: 'Portfolio', href: '#/', external: false }]} cta={null} homeHref="#/" hasBanner={!!d.announcement} />
          <main>{onExp ? <ExperiencePage d={d} sec={d.sections.find((s) => s.key === 'experience')} focusId={expId} /> : <CaseStudyPage d={d} sec={d.sections.find((s) => s.key === 'caseStudies')} slug={caseSlug} />}</main>
        </>
      ) : (
        <>
          <Nav d={d} links={links} hasBanner={!!d.announcement} />
          <Hero d={d} />
          <main>
            {visible.map((s) => {
              const C = RENDER[s.key];
              return C ? <C key={s.key} d={d} sec={s} /> : null;
            })}
          </main>
        </>
      )}
      <Footer d={d} />
      <FloatingWhatsapp w={d.whatsapp} />
    </>
  );
}

import { useReveal, useCountUp, useSeen } from '../lib/hooks';
import type { Portfolio, Section as Sec } from '../types';
import { Rich, Section } from './common';

function Counter({ to, suffix = '+' }: { to: number; suffix?: string }) {
  const [ref, seen] = useSeen<HTMLSpanElement>();
  const v = useCountUp(to, seen);
  return <span ref={ref}>{v}{suffix}</span>;
}

export function About({ d, sec }: { d: Portfolio; sec: Sec }) {
  const a = d.about;
  const ref = useReveal<HTMLDivElement>();
  if (!a) return null;
  const stats: { n: ReactNodeLike; label: string }[] = [];
  if (d.profile?.experienceLabel) stats.push({ n: d.profile.experienceLabel, label: 'Experience' });
  if (d.projects.length) stats.push({ n: <Counter to={d.projects.length} suffix="" />, label: d.projects.length === 1 ? 'Project' : 'Projects' });
  const techs = new Set(d.skillCategories.flatMap((c) => c.skills.map((s) => s.name))).size;
  if (techs) stats.push({ n: <Counter to={techs} />, label: 'Technologies' });

  return (
    <Section id={sec.key} first>
      <div className="about glass rv" ref={ref}>
        <h2 className="h2">{a.heading || sec.title}</h2>
        <Rich html={a.background} />
        {((a.whatIBuild || a.philosophy) || (a.showStrengths && a.strengths.length > 0)) && (
          <div className="about-g">
            <div>
              {a.whatIBuild && <><h3 className="mini">What I build</h3><Rich html={a.whatIBuild} /></>}
              {a.philosophy && <><h3 className="mini" style={{ marginTop: '1rem' }}>How I think</h3><Rich html={a.philosophy} /></>}
            </div>
            {a.showStrengths && a.strengths.length > 0 && (
              <div><h3 className="mini">Strengths</h3><ul className="chips" style={{ marginTop: '.6rem' }}>{a.strengths.map((s) => <li key={s}>{s}</li>)}</ul></div>
            )}
          </div>
        )}
        {a.showApproach && a.approachSteps.length > 0 && (
          <>
            <h3 className="mini">{a.approachHeading || 'My approach'}</h3>
            <ol className="steps">{a.approachSteps.map((s) => <li key={s}>{s}</li>)}</ol>
          </>
        )}
        {stats.length > 0 && (
          <div className="stats" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
            {stats.map((s) => <div className="stat" key={s.label}><div className="num">{s.n}</div><p>{s.label}</p></div>)}
          </div>
        )}
      </div>
    </Section>
  );
}
type ReactNodeLike = import('react').ReactNode;

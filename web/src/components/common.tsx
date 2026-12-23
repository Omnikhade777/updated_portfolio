import { ArrowRight, MessageCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { track } from '../lib/api';
import { useReveal } from '../lib/hooks';
import { SocialGlyph } from '../lib/icons';
import type { Portfolio, Social } from '../types';

/** HTML here has already been sanitized by the API (allow-list of basic tags). */
export function Rich({ html, className }: { html: string; className?: string }) {
  if (!html) return null;
  const looksLikeHtml = /<\w+[^>]*>/.test(html);
  return looksLikeHtml ? <div className={className} dangerouslySetInnerHTML={{ __html: html }} /> : <p className={className}>{html}</p>;
}

export const isExternal = (u: string) => /^https?:/i.test(u);
export const extProps = (u: string) => (isExternal(u) ? { target: '_blank', rel: 'noopener noreferrer' } : {});

export function SectionHead({ title, subtitle }: { title: string; subtitle?: string | null }) {
  const ref = useReveal<HTMLDivElement>();
  const words = title.trim().split(' ');
  const last = words.length > 2 ? words.pop() : null;
  return (
    <div className="shead rv" ref={ref}>
      <h2 className="h2">{last ? <>{words.join(' ')} <em>{last}</em></> : title}</h2>
      {subtitle && <p className="sub">{subtitle}</p>}
    </div>
  );
}

export function Section({ id, children, first }: { id: string; children: ReactNode; first?: boolean }) {
  return (
    <section className="sec" id={id} style={first ? undefined : { paddingTop: 0 }}>
      <div className="wrap">{children}</div>
    </section>
  );
}

export function SocialButtons({ links }: { links: Social[] }) {
  if (!links.length) return null;
  return (
    <ul className="socials">
      {links.map((s) => (
        <li key={s.id}>
          <a className="ibtn mag" href={s.url} aria-label={s.label} title={s.label} onClick={() => s.trackKey && track(s.trackKey)} {...extProps(s.url)}>
            <SocialGlyph iconKey={s.iconKey} platform={s.platform} />
          </a>
        </li>
      ))}
    </ul>
  );
}

export function WhatsappButton({ w, className = 'btn ghost mag' }: { w: Portfolio['whatsapp']; className?: string }) {
  if (!w.enabled || !w.url) return null;
  return (
    <a className={className} href={w.url} {...(w.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
      <MessageCircle size={16} strokeWidth={2} /> {w.buttonText}
    </a>
  );
}

export const Arrow = () => <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />;

export function Tags({ items }: { items: { id?: string; name: string }[] }) {
  if (!items.length) return null;
  return <ul className="tags">{items.map((s, i) => <li key={s.id ?? i}>{s.name}</li>)}</ul>;
}

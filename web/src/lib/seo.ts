import { useEffect } from 'react';
import type { Portfolio } from '../types';

function setMeta(attr: 'name' | 'property', key: string, content: string | null) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!content) { el?.remove(); return; }
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.setAttribute('content', content);
}

/** Applies title, description, Open Graph, favicon, canonical and JSON-LD from the CMS. */
export function useSeo(d: Portfolio | null) {
  useEffect(() => {
    if (!d) return;
    document.documentElement.lang = d.site.language || 'en';
    document.title = d.seo.title;
    setMeta('name', 'description', d.seo.description);
    setMeta('name', 'robots', d.seo.noindex ? 'noindex, nofollow' : null);
    setMeta('property', 'og:title', d.seo.title);
    setMeta('property', 'og:description', d.seo.description);
    setMeta('property', 'og:type', 'website');
    setMeta('property', 'og:url', d.seo.canonicalUrl);
    setMeta('property', 'og:image', d.seo.ogImage?.url ?? null);
    setMeta('name', 'twitter:card', d.seo.ogImage ? 'summary_large_image' : 'summary');
    setMeta('name', 'twitter:site', d.seo.twitterHandle || null);

    let canon = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canon) { canon = document.createElement('link'); canon.rel = 'canonical'; document.head.appendChild(canon); }
    canon.href = d.seo.canonicalUrl;

    if (d.site.favicon) {
      let ic = document.head.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (!ic) { ic = document.createElement('link'); ic.rel = 'icon'; document.head.appendChild(ic); }
      ic.href = d.site.favicon.url;
    }

    let ld = document.getElementById('ld-json');
    if (d.seo.jsonLd) {
      if (!ld) { ld = document.createElement('script'); ld.id = 'ld-json'; (ld as HTMLScriptElement).type = 'application/ld+json'; document.head.appendChild(ld); }
      ld.textContent = JSON.stringify(d.seo.jsonLd);
    } else ld?.remove();
  }, [d]);
}

import { corsOrigins, env } from '../../config/env.js';
import { prisma } from '../../lib/prisma.js';
import { mediaUrl } from '../../storage/index.js';
import { getAllSettings } from '../settings/settings.service.js';

type MediaRow = Awaited<ReturnType<typeof prisma.media.findMany>>[number];

export function publicMedia(m: MediaRow | undefined | null) {
  if (!m || m.isPrivate) return null;
  const variants = (m.variants as { width: number; key: string }[]) ?? [];
  return {
    url: mediaUrl(m.storageKey),
    alt: m.altText,
    width: m.width,
    height: m.height,
    mimeType: m.mimeType,
    srcSet: variants.map((v) => ({ width: v.width, url: mediaUrl(v.key) })),
  };
}

export function siteBaseUrl(seoCanonical: string | null) {
  return (seoCanonical ?? corsOrigins[0] ?? env.API_PUBLIC_URL).replace(/\/$/, '');
}

export function whatsappUrl(w: { number: string; defaultMessage: string; destination: string; customUrl: string | null }) {
  if (w.destination === 'contact-form') return '#contact';
  if (w.destination === 'custom') return w.customUrl;
  if (!w.number) return null;
  const text = w.defaultMessage ? `?text=${encodeURIComponent(w.defaultMessage)}` : '';
  return `https://wa.me/${w.number}${text}`;
}

const liveWhere = (preview: boolean) => ({ isVisible: true, ...(preview ? {} : { status: 'PUBLISHED' as const }) });

/**
 * The single public payload. preview=true uses block drafts and includes DRAFT items so the admin
 * can see exactly what publishing would produce. Hidden sections contribute no content at all.
 */
export async function buildPortfolio(preview = false) {
  const [settings, sections, blocks, mediaRows] = await Promise.all([
    getAllSettings(),
    prisma.section.findMany({ orderBy: [{ sortOrder: 'asc' }, { key: 'asc' }] }),
    prisma.contentBlock.findMany(),
    prisma.media.findMany({ where: { isPrivate: false } }),
  ]);
  const media = new Map(mediaRows.map((m) => [m.id, m]));
  const pm = (id: string | null | undefined) => (id ? publicMedia(media.get(id)) : null);
  const visible = new Set(sections.filter((s) => s.isVisible).map((s) => s.key));
  const where = liveWhere(preview);
  const bySort = [{ sortOrder: 'asc' as const }, { createdAt: 'asc' as const }];

  const block = (key: string) => {
    const row = blocks.find((b) => b.key === key);
    const data = (preview ? row?.draftData ?? row?.publishedData : row?.publishedData) as Record<string, any> | null | undefined;
    if (!data) return null;
    const out: Record<string, any> = { ...data };
    for (const [k, v] of Object.entries(data)) {
      if (/MediaId$/.test(k)) {
        out[k.replace(/MediaId$/, '')] = pm(v as string | null);
        delete out[k];
      }
    }
    return out;
  };

  const skillPub = (s: { id: string; name: string; iconKey: string | null; iconMediaId: string | null }) => ({
    id: s.id,
    name: s.name,
    iconKey: s.iconKey,
    icon: pm(s.iconMediaId),
  });
  const skillSel = { include: { skill: true }, orderBy: { sortOrder: 'asc' as const } };
  const skillsOf = (joins: { skill: Parameters<typeof skillPub>[0] & { status: string; isVisible: boolean } }[]) =>
    joins.filter((j) => j.skill.isVisible && (preview || j.skill.status === 'PUBLISHED')).map((j) => skillPub(j.skill));

  const [socials, categories, experiences, caseStudies, projects, education, achievements, services, steps, testimonials] =
    await Promise.all([
      prisma.socialLink.findMany({ where, orderBy: bySort }),
      visible.has('skills')
        ? prisma.skillCategory.findMany({
            where,
            orderBy: bySort,
            include: { skills: { where, orderBy: bySort } },
          })
        : [],
      visible.has('experience')
        ? prisma.experience.findMany({ where, orderBy: bySort, include: { skills: skillSel } })
        : [],
      visible.has('caseStudies')
        ? prisma.caseStudy.findMany({ where, orderBy: bySort, include: { skills: skillSel, media: { orderBy: { sortOrder: 'asc' } } } })
        : [],
      visible.has('projects')
        ? prisma.project.findMany({ where, orderBy: bySort, include: { skills: skillSel, media: { orderBy: { sortOrder: 'asc' } } } })
        : [],
      visible.has('education') ? prisma.education.findMany({ where, orderBy: bySort }) : [],
      visible.has('achievements') ? prisma.achievement.findMany({ where, orderBy: bySort }) : [],
      visible.has('services')
        ? prisma.service.findMany({ where, orderBy: bySort, include: { skills: skillSel } })
        : [],
      visible.has('process') ? prisma.processStep.findMany({ where, orderBy: bySort }) : [],
      visible.has('testimonials') && settings.features.testimonials
        ? prisma.testimonial.findMany({ where, orderBy: bySort })
        : [],
    ]);

  const profile = block('profile');
  const hero = visible.has('hero') ? block('hero') : null;
  const about = visible.has('about') ? block('about') : null;
  const contact = visible.has('contact') ? block('contact') : null;

  const resumeMedia = settings.resume.mediaId ? await prisma.media.findUnique({ where: { id: settings.resume.mediaId } }) : null;
  const resumeLive = settings.resume.enabled && !!resumeMedia;
  const api = env.API_PUBLIC_URL.replace(/\/$/, '');

  const wa = settings.whatsapp;
  const waUrl = wa.enabled ? whatsappUrl(wa) : null;
  const whatsapp =
    wa.enabled && waUrl
      ? {
          enabled: true,
          url: waUrl,
          external: waUrl.startsWith('http'),
          buttonText: wa.buttonText,
          floating: wa.floating,
          floatingPosition: wa.floatingPosition,
          showInHero: wa.showInHero,
          showInContact: wa.showInContact,
          destination: wa.destination,
        }
      : { enabled: false };

  const sectionList = sections
    .filter((s) => s.isVisible)
    .map((s) => ({
      key: s.key,
      title: s.title,
      subtitle: s.subtitle,
      navLabel: s.navLabel,
      showInNav: s.showInNav,
      sortOrder: s.sortOrder,
      config: s.config,
    }));

  const navigation = {
    links: [
      ...sectionList.filter((s) => s.showInNav).map((s) => ({ label: s.navLabel, href: `#${s.key}`, external: false })),
      ...settings.navigation.extraLinks
        .filter((l) => l.isVisible)
        .map((l) => ({ label: l.label, href: l.href, external: /^https?:/i.test(l.href) })),
    ],
    cta: settings.navigation.cta.show ? { label: settings.navigation.cta.label, href: settings.navigation.cta.href } : null,
    showThemeToggle: settings.navigation.showThemeToggle && settings.features.themeToggle,
  };

  const year = new Date().getFullYear();
  const site = {
    title: settings.site.title,
    description: settings.site.description,
    language: settings.site.language,
    logoText: settings.site.logoText,
    logo: pm(settings.site.logoMediaId),
    favicon: pm(settings.site.faviconMediaId),
    copyright: settings.site.copyright.replaceAll('{year}', String(year)),
  };

  const socialPub = socials.map((s) => ({
    id: s.id, platform: s.platform, label: s.label, url: s.url, iconKey: s.iconKey, trackKey: s.trackKey,
  }));

  const baseUrl = siteBaseUrl(settings.seo.canonicalUrl);
  const seo = {
    title: settings.seo.title || site.title,
    description: settings.seo.description || site.description,
    ogImage: pm(settings.seo.ogImageMediaId),
    canonicalUrl: baseUrl,
    twitterHandle: settings.seo.twitterHandle,
    noindex: settings.seo.noindex,
    jsonLd:
      settings.seo.structuredData && profile
        ? {
            '@context': 'https://schema.org',
            '@type': 'Person',
            name: profile.fullName,
            jobTitle: profile.title,
            url: baseUrl,
            address: profile.location,
            sameAs: socialPub.filter((s) => /^https?:/i.test(s.url)).map((s) => s.url),
          }
        : null,
  };

  const confidentialMedia = <T,>(isConf: boolean, v: T): T | null => (isConf ? null : v);

  return {
    site,
    seo,
    navigation,
    announcement: settings.announcement.enabled && settings.announcement.text ? settings.announcement : null,
    footer: settings.footer,
    availability: settings.availability.show ? settings.availability : null,
    whatsapp,
    resume: {
      enabled: resumeLive,
      showPreview: resumeLive && settings.resume.showPreview,
      downloadLabel: settings.resume.downloadLabel,
      previewLabel: settings.resume.previewLabel,
      downloadUrl: resumeLive ? `${api}/api/public/resume/download` : null,
      previewUrl: resumeLive && settings.resume.showPreview ? `${api}/api/public/resume/preview` : null,
    },
    contactForm: {
      ...settings.contactForm,
      endpoint: `${api}/api/public/contact`,
    },
    features: settings.features,
    sections: sectionList,
    profile,
    hero,
    about,
    contact,
    socialLinks: socialPub,
    skillCategories: categories.map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      iconKey: c.iconKey,
      skills: c.skills.map(skillPub),
    })),
    experiences: experiences.map((e) => ({
      id: e.id,
      company: e.company,
      companyUrl: confidentialMedia(e.isConfidential, e.companyUrl),
      role: e.role,
      employmentType: e.employmentType,
      location: e.location,
      startDate: e.startDate,
      endDate: e.endDate,
      durationLabel: e.durationLabel,
      isCurrent: e.isCurrent,
      summary: e.summary,
      responsibilities: e.responsibilities,
      isConfidential: e.isConfidential,
      confidentialNote: e.isConfidential ? e.confidentialNote : null,
      kind: e.kind === 'academic' ? 'academic' : 'professional',
      // Only a case study that is itself public can be linked from the public site.
      caseStudy: (() => {
        const c = e.caseStudyId ? caseStudies.find((x) => x.id === e.caseStudyId) : undefined;
        return c ? { slug: c.slug, title: c.title, tagline: c.tagline } : null;
      })(),
      skills: skillsOf(e.skills as any),
    })),
    caseStudies: caseStudies.map((c) => ({
      id: c.id,
      slug: c.slug,
      title: c.title,
      tagline: c.tagline,
      overview: c.overview,
      problem: c.problem,
      solution: c.solution,
      role: c.role,
      architecture: c.architecture,
      features: c.features,
      impact: c.impact,
      durationLabel: c.durationLabel,
      isFeatured: c.isFeatured,
      isConfidential: c.isConfidential,
      confidentialNote: c.isConfidential ? c.confidentialNote : null,
      cover: confidentialMedia(c.isConfidential, pm(c.coverMediaId)),
      gallery: c.isConfidential ? [] : c.media.map((m) => pm(m.mediaId)).filter(Boolean),
      skills: skillsOf(c.skills as any),
    })),
    projects: projects.map((p) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      shortDescription: p.shortDescription,
      description: p.description,
      problem: p.problem,
      solution: p.solution,
      features: p.features,
      architecture: p.architecture,
      role: p.role,
      githubUrl: confidentialMedia(p.isConfidential, p.githubUrl),
      liveUrl: confidentialMedia(p.isConfidential, p.liveUrl),
      videoUrl: confidentialMedia(p.isConfidential, p.videoUrl),
      projectStatus: p.projectStatus,
      isFeatured: p.isFeatured,
      isConfidential: p.isConfidential,
      confidentialNote: p.isConfidential ? p.confidentialNote : null,
      thumbnail: confidentialMedia(p.isConfidential, pm(p.thumbnailId)),
      // Only a case study that is itself public can be linked from the public site.
      caseStudy: (() => {
        const c = p.caseStudyId ? caseStudies.find((x) => x.id === p.caseStudyId) : undefined;
        return c ? { slug: c.slug, title: c.title, tagline: c.tagline } : null;
      })(),
      gallery: p.isConfidential ? [] : p.media.map((m) => pm(m.mediaId)).filter(Boolean),
      skills: skillsOf(p.skills as any),
    })),
    education: education.map((e) => ({
      id: e.id, degree: e.degree, field: e.field, institution: e.institution, location: e.location,
      startYear: e.startYear, endYear: e.endYear, grade: e.grade, description: e.description,
    })),
    achievements: achievements.map((a) => ({
      id: a.id, title: a.title, eventName: a.eventName, category: a.category, description: a.description, year: a.year,
      certificate: pm(a.certificateId),
      documentUrl: pm(a.documentId)?.url ?? null,
    })),
    services: services.map((s) => ({
      id: s.id, title: s.title, description: s.description, iconKey: s.iconKey,
      ctaLabel: s.ctaLabel, ctaUrl: s.ctaUrl, skills: skillsOf(s.skills as any),
    })),
    process: steps.map((s, i) => ({ id: s.id, step: i + 1, title: s.title, description: s.description, iconKey: s.iconKey })),
    testimonials: testimonials.map((t) => ({
      id: t.id, authorName: t.authorName, authorRole: t.authorRole, company: t.company, quote: t.quote, avatar: pm(t.avatarId),
    })),
  };
}

export type Portfolio = Awaited<ReturnType<typeof buildPortfolio>>;

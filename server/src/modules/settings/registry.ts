import { z } from 'zod';
import { externalUrl, linkHref, mediaId, optText, reqText, rich, text } from '../../lib/fields.js';

const link = z.object({ label: reqText(60), href: linkHref, isVisible: z.boolean().default(true) });
const phoneDigits = z
  .string()
  .trim()
  .max(30)
  .transform((s) => s.replace(/[^\d]/g, ''))
  .refine((s) => s === '' || (s.length >= 8 && s.length <= 15), 'Use the full number with country code (8 to 15 digits)');

interface Def<T extends z.ZodTypeAny = z.ZodTypeAny> {
  label: string;
  group: string;
  /** Exposed (after the public serializer) on the public site. Private keys never leave the admin API. */
  public: boolean;
  schema: T;
  defaults: z.input<T>;
}
const def = <T extends z.ZodTypeAny>(d: Def<T>) => d;

export const SETTINGS = {
  site: def({
    label: 'Website',
    group: 'General',
    public: true,
    schema: z.object({
      title: reqText(120),
      description: text(400),
      language: text(10),
      logoMediaId: mediaId,
      faviconMediaId: mediaId,
      logoText: text(60),
      copyright: text(200),
    }),
    defaults: {
      title: 'Om Nikhade | Full Stack Developer',
      description: 'Full Stack Developer and freelancer building scalable web applications with React, Node.js and PostgreSQL.',
      language: 'en',
      logoMediaId: null,
      faviconMediaId: null,
      logoText: 'Om Nikhade',
      copyright: '© {year} Om Nikhade. All rights reserved.',
    },
  }),
  seo: def({
    label: 'SEO & social sharing',
    group: 'General',
    public: true,
    schema: z.object({
      title: text(120),
      description: text(300),
      ogImageMediaId: mediaId,
      canonicalUrl: externalUrl,
      twitterHandle: text(40),
      noindex: z.boolean(),
      structuredData: z.boolean(),
    }),
    defaults: {
      title: 'Om Nikhade | Full Stack Developer & Freelancer in Pune',
      description: 'Problem solver first, developer second. Freelance full-stack development with React, Node.js and PostgreSQL.',
      ogImageMediaId: null,
      canonicalUrl: null,
      twitterHandle: '',
      noindex: false,
      structuredData: true,
    },
  }),
  navigation: def({
    label: 'Navigation',
    group: 'General',
    public: true,
    schema: z.object({
      extraLinks: z.array(link).max(10),
      cta: z.object({ show: z.boolean(), label: text(40), href: linkHref }),
      showThemeToggle: z.boolean(),
    }),
    defaults: { extraLinks: [], cta: { show: true, label: "Let's Talk", href: '#contact' }, showThemeToggle: true },
  }),
  footer: def({
    label: 'Footer',
    group: 'General',
    public: true,
    schema: z.object({
      text: text(300),
      showSocialLinks: z.boolean(),
      showBackToTop: z.boolean(),
      links: z.array(link).max(10),
    }),
    defaults: { text: 'Designed and built by Om Nikhade.', showSocialLinks: true, showBackToTop: true, links: [] },
  }),
  announcement: def({
    label: 'Announcement bar',
    group: 'General',
    public: true,
    schema: z.object({
      enabled: z.boolean(),
      text: text(240),
      linkLabel: text(40),
      linkUrl: z.preprocess((v) => (v === '' ? null : v), linkHref.nullable()),
      dismissible: z.boolean(),
      tone: z.enum(['info', 'success', 'warning']),
    }),
    defaults: { enabled: false, text: '', linkLabel: '', linkUrl: null, dismissible: true, tone: 'info' },
  }),
  availability: def({
    label: 'Availability',
    group: 'Freelance',
    public: true,
    schema: z.object({
      show: z.boolean(),
      status: z.enum(['available', 'limited', 'unavailable']),
      label: text(80),
      detail: text(200),
      openToFreelance: z.boolean(),
      openToFullTime: z.boolean(),
    }),
    defaults: {
      show: true,
      status: 'available',
      label: 'Available for Freelance Projects',
      detail: 'Also open to full-time opportunities',
      openToFreelance: true,
      openToFullTime: true,
    },
  }),
  whatsapp: def({
    label: 'WhatsApp contact',
    group: 'Freelance',
    public: true,
    schema: z.object({
      enabled: z.boolean(),
      number: phoneDigits,
      defaultMessage: text(400),
      buttonText: text(60),
      floating: z.boolean(),
      floatingPosition: z.enum(['bottom-right', 'bottom-left']),
      showInHero: z.boolean(),
      showInContact: z.boolean(),
      /** whatsapp = open chat, contact-form = scroll to the form, custom = customUrl */
      destination: z.enum(['whatsapp', 'contact-form', 'custom']),
      customUrl: z.preprocess((v) => (v === '' ? null : v), linkHref.nullable()),
    }),
    defaults: {
      enabled: true,
      // Assumes India (+91) because the number was given without a country code. Change in admin if wrong.
      number: '919322422586',
      defaultMessage: "Hi Om, I came across your portfolio and I'd like to discuss a project.",
      buttonText: 'Chat on WhatsApp',
      floating: true,
      floatingPosition: 'bottom-right',
      showInHero: true,
      showInContact: true,
      destination: 'whatsapp',
      customUrl: null,
    },
  }),
  resume: def({
    label: 'Resume',
    group: 'Freelance',
    public: true,
    schema: z.object({
      enabled: z.boolean(),
      mediaId: mediaId,
      showPreview: z.boolean(),
      downloadLabel: text(40),
      previewLabel: text(40),
      downloadFileName: text(80),
    }),
    defaults: {
      enabled: true,
      mediaId: null,
      showPreview: true,
      downloadLabel: 'Download Resume',
      previewLabel: 'Preview Resume',
      downloadFileName: 'Om-Nikhade-Resume.pdf',
    },
  }),
  contactForm: def({
    label: 'Contact form',
    group: 'Contact',
    public: true,
    schema: z.object({
      enabled: z.boolean(),
      title: text(120),
      submitLabel: text(40),
      successMessage: text(300),
      errorMessage: text(300),
      inquiryTypes: z
        .array(z.object({ value: z.string().trim().min(1).max(60).regex(/^[a-z0-9_-]+$/), label: reqText(80) }))
        .min(1)
        .max(12)
        .refine((a) => new Set(a.map((x) => x.value)).size === a.length, 'Inquiry type values must be unique'),
      subjectRequired: z.boolean(),
      showSubject: z.boolean(),
      maxMessageLength: z.number().int().min(100).max(5000),
    }),
    defaults: {
      enabled: true,
      title: "Let's work together",
      submitLabel: 'Send message',
      successMessage: "Thanks! Your message has been sent. I'll get back to you soon.",
      errorMessage: 'Something went wrong. Please try again or email me directly.',
      inquiryTypes: [
        { value: 'freelance-project', label: 'Freelance Project' },
        { value: 'full-time-opportunity', label: 'Full-Time Opportunity' },
        { value: 'general-inquiry', label: 'General Inquiry' },
        { value: 'other', label: 'Other' },
      ],
      subjectRequired: true,
      showSubject: true,
      maxMessageLength: 3000,
    },
  }),
  features: def({
    label: 'Feature switches',
    group: 'Features',
    public: true,
    schema: z.object({
      themeToggle: z.boolean(),
      customCursor: z.boolean(),
      backgroundEffects: z.boolean(),
      techOrbit: z.boolean(),
      projectSearch: z.boolean(),
      smoothScroll: z.boolean(),
      testimonials: z.boolean(),
    }),
    defaults: {
      themeToggle: true,
      customCursor: true,
      backgroundEffects: true,
      techOrbit: true,
      projectSearch: true,
      smoothScroll: true,
      testimonials: false,
    },
  }),
  notifications: def({
    label: 'Email notifications',
    group: 'Contact',
    public: false,
    schema: z.object({
      enabled: z.boolean(),
      toEmail: z.preprocess((v) => (v === '' ? null : v), z.string().trim().email().max(200).nullable()),
    }),
    defaults: { enabled: true, toEmail: null },
  }),
} satisfies Record<string, Def>;

export type SettingKey = keyof typeof SETTINGS;
export const isSettingKey = (k: string): k is SettingKey => k in SETTINGS;
void rich;
void optText;

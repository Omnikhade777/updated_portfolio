import { z } from 'zod';
import { externalUrl, linkHref, mediaId, optText, reqText, rich, stringList, text } from '../../lib/fields.js';

const cta = z.object({ show: z.boolean(), label: text(60), href: linkHref });

export const profileSchema = z.object({
  fullName: reqText(100),
  title: reqText(200),
  location: text(120),
  email: z.string().trim().email().max(200),
  phone: text(40),
  experienceLabel: text(80),
  introduction: rich(2000),
  positioning: rich(2000),
  photoMediaId: mediaId,
  /** Transparent cut-out used while the light theme is active (e.g. different shirt). Optional. */
  photoLightMediaId: mediaId.optional(),
  showEmail: z.boolean().default(true),
  showPhone: z.boolean().default(true),
  showLocation: z.boolean().default(true),
});

export const heroSchema = z.object({
  eyebrow: optText(120),
  headline: reqText(200),
  subheadline: rich(1000),
  tagline: optText(300),
  highlights: stringList(8, 120),
  showPhoto: z.boolean(),
  photoMediaId: mediaId,
  showAvailability: z.boolean(),
  primaryCta: cta,
  secondaryCta: cta.extend({ action: z.enum(['resume', 'link']) }),
  showSocialLinks: z.boolean(),
  showWhatsapp: z.boolean(),
  showScrollHint: z.boolean().default(true),
});

export const aboutSchema = z.object({
  heading: reqText(120),
  background: rich(3000),
  whatIBuild: rich(2000),
  philosophy: rich(2000),
  strengths: stringList(20, 100),
  approachHeading: text(120),
  approachSteps: stringList(12, 200),
  showStrengths: z.boolean(),
  showApproach: z.boolean(),
  showPhoto: z.boolean(),
  photoMediaId: mediaId,
});

export const contactBlockSchema = z.object({
  heading: reqText(120),
  intro: rich(1500),
  email: z.string().trim().email().max(200),
  phone: text(40),
  location: text(120),
  showEmail: z.boolean(),
  showPhone: z.boolean(),
  showLocation: z.boolean(),
  showForm: z.boolean(),
  formTitle: text(120),
  responseTimeNote: optText(200),
});

export const BLOCKS = {
  profile: { schema: profileSchema, label: 'Personal information' },
  hero: { schema: heroSchema, label: 'Hero section' },
  about: { schema: aboutSchema, label: 'About me' },
  contact: { schema: contactBlockSchema, label: 'Contact information' },
} as const;

export type BlockKey = keyof typeof BLOCKS;
export const isBlockKey = (k: string): k is BlockKey => k in BLOCKS;
void externalUrl;

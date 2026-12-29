import { z, type ZodObject, type ZodRawShape } from 'zod';
import {
  externalUrl,
  iconKey,
  idList,
  linkHref,
  mediaId,
  optText,
  reqText,
  rich,
  status,
  stringList,
  text,
} from '../../lib/fields.js';

export interface RelationDef {
  field: 'skillIds' | 'mediaIds';
  join: string; // prisma delegate name of the join table
  parentKey: string;
  childKey: 'skillId' | 'mediaId';
  accessor: 'skills' | 'media'; // relation field on the parent model
}

export interface CollectionDef {
  path: string;
  entityType: string;
  model: string; // prisma delegate name
  schema: ZodObject<ZodRawShape>;
  relations: RelationDef[];
  mediaFields: string[];
  searchFields: string[];
  filterFields: string[];
  slugFrom?: string;
  /** Field copied with " (copy)" when duplicating */
  titleField: string;
  /** Items are hidden by default (e.g. testimonials) */
  orderBy?: object[];
}

const common = { status: status.optional(), isVisible: z.boolean().optional() };
const opt = <T extends z.ZodTypeAny>(t: T) => t.optional();
const skillRel = (join: string, parentKey: string): RelationDef => ({
  field: 'skillIds', join, parentKey, childKey: 'skillId', accessor: 'skills',
});
const mediaRel = (join: string, parentKey: string): RelationDef => ({
  field: 'mediaIds', join, parentKey, childKey: 'mediaId', accessor: 'media',
});

const architectureLayer = z.object({ layer: reqText(60), items: stringList(15, 100) });

export const COLLECTIONS: CollectionDef[] = [
  {
    path: 'experiences',
    entityType: 'experience',
    model: 'experience',
    titleField: 'company',
    schema: z.object({
      company: reqText(120),
      companyUrl: opt(externalUrl),
      role: reqText(160),
      employmentType: reqText(60),
      location: opt(optText(120)),
      startDate: opt(optText(40)),
      endDate: opt(optText(40)),
      durationLabel: opt(optText(60)),
      isCurrent: opt(z.boolean()),
      summary: opt(rich(3000)),
      responsibilities: opt(stringList(25, 500)),
      isConfidential: opt(z.boolean()),
      confidentialNote: opt(optText(400)),
      kind: opt(z.enum(['professional', 'academic'])),
      caseStudyId: opt(mediaId),
      skillIds: opt(idList),
      ...common,
    }),
    relations: [skillRel('experienceSkill', 'experienceId')],
    mediaFields: [],
    searchFields: ['company', 'role', 'summary'],
    filterFields: ['status', 'isVisible', 'isConfidential'],
  },
  {
    path: 'case-studies',
    entityType: 'caseStudy',
    model: 'caseStudy',
    titleField: 'title',
    slugFrom: 'title',
    schema: z.object({
      slug: opt(z.string().trim().min(1).max(80).regex(/^[a-z0-9-]+$/)),
      title: reqText(160),
      tagline: opt(text(400)),
      overview: opt(rich(4000)),
      problem: opt(rich(4000)),
      solution: opt(rich(4000)),
      role: opt(stringList(20, 400)),
      architecture: opt(z.array(architectureLayer).max(10)),
      features: opt(stringList(20, 400)),
      impact: opt(stringList(20, 400)),
      durationLabel: opt(optText(60)),
      isFeatured: opt(z.boolean()),
      isConfidential: opt(z.boolean()),
      confidentialNote: opt(optText(400)),
      coverMediaId: opt(mediaId),
      skillIds: opt(idList),
      mediaIds: opt(idList),
      ...common,
    }),
    relations: [skillRel('caseStudySkill', 'caseStudyId'), mediaRel('caseStudyMedia', 'caseStudyId')],
    mediaFields: ['coverMediaId'],
    searchFields: ['title', 'tagline', 'overview'],
    filterFields: ['status', 'isVisible', 'isFeatured', 'isConfidential'],
  },
  {
    path: 'projects',
    entityType: 'project',
    model: 'project',
    titleField: 'name',
    slugFrom: 'name',
    schema: z.object({
      slug: opt(z.string().trim().min(1).max(80).regex(/^[a-z0-9-]+$/)),
      name: reqText(120),
      shortDescription: opt(text(400)),
      description: opt(rich(10000)),
      problem: opt(rich(4000)),
      solution: opt(rich(4000)),
      features: opt(stringList(30, 400)),
      architecture: opt(rich(4000)),
      role: opt(rich(3000)),
      githubUrl: opt(externalUrl),
      liveUrl: opt(externalUrl),
      videoUrl: opt(externalUrl),
      projectStatus: opt(z.enum(['COMPLETED', 'IN_DEVELOPMENT', 'LIVE', 'ARCHIVED'])),
      isFeatured: opt(z.boolean()),
      isConfidential: opt(z.boolean()),
      confidentialNote: opt(optText(400)),
      thumbnailId: opt(mediaId),
      caseStudyId: opt(mediaId),
      skillIds: opt(idList),
      mediaIds: opt(idList),
      ...common,
    }),
    relations: [skillRel('projectSkill', 'projectId'), mediaRel('projectMedia', 'projectId')],
    mediaFields: ['thumbnailId'],
    searchFields: ['name', 'shortDescription', 'description'],
    filterFields: ['status', 'isVisible', 'isFeatured', 'isConfidential', 'projectStatus'],
  },
  {
    path: 'skill-categories',
    entityType: 'skillCategory',
    model: 'skillCategory',
    titleField: 'name',
    slugFrom: 'name',
    schema: z.object({
      slug: opt(z.string().trim().min(1).max(60).regex(/^[a-z0-9-]+$/)),
      name: reqText(80),
      iconKey: opt(iconKey),
      ...common,
    }),
    relations: [],
    mediaFields: [],
    searchFields: ['name'],
    filterFields: ['status', 'isVisible'],
  },
  {
    path: 'skills',
    entityType: 'skill',
    model: 'skill',
    titleField: 'name',
    schema: z.object({
      categoryId: reqText(40),
      name: reqText(80),
      iconKey: opt(iconKey),
      iconMediaId: opt(mediaId),
      proficiency: opt(z.number().int().min(0).max(100).nullable()),
      ...common,
    }),
    relations: [],
    mediaFields: ['iconMediaId'],
    searchFields: ['name'],
    filterFields: ['status', 'isVisible', 'categoryId'],
  },
  {
    path: 'education',
    entityType: 'education',
    model: 'education',
    titleField: 'degree',
    schema: z.object({
      degree: reqText(160),
      field: opt(text(160)),
      institution: reqText(160),
      location: opt(optText(120)),
      startYear: opt(optText(10)),
      endYear: opt(optText(10)),
      grade: opt(optText(60)),
      description: opt(rich(2000)),
      ...common,
    }),
    relations: [],
    mediaFields: [],
    searchFields: ['degree', 'institution'],
    filterFields: ['status', 'isVisible'],
  },
  {
    path: 'achievements',
    entityType: 'achievement',
    model: 'achievement',
    titleField: 'title',
    schema: z.object({
      title: reqText(160),
      eventName: opt(text(160)),
      category: opt(text(80)),
      description: opt(rich(2000)),
      year: opt(optText(10)),
      certificateId: opt(mediaId),
      documentId: opt(mediaId),
      ...common,
    }),
    relations: [],
    mediaFields: ['certificateId', 'documentId'],
    searchFields: ['title', 'eventName', 'category'],
    filterFields: ['status', 'isVisible', 'category'],
  },
  {
    path: 'services',
    entityType: 'service',
    model: 'service',
    titleField: 'title',
    schema: z.object({
      title: reqText(160),
      description: opt(rich(2000)),
      iconKey: opt(iconKey),
      ctaLabel: opt(optText(60)),
      ctaUrl: opt(z.preprocess((v) => (v === '' ? null : v), linkHref.nullable())),
      skillIds: opt(idList),
      ...common,
    }),
    relations: [skillRel('serviceSkill', 'serviceId')],
    mediaFields: [],
    searchFields: ['title', 'description'],
    filterFields: ['status', 'isVisible'],
  },
  {
    path: 'process-steps',
    entityType: 'processStep',
    model: 'processStep',
    titleField: 'title',
    schema: z.object({
      title: reqText(120),
      description: opt(rich(1500)),
      iconKey: opt(iconKey),
      ...common,
    }),
    relations: [],
    mediaFields: [],
    searchFields: ['title', 'description'],
    filterFields: ['status', 'isVisible'],
  },
  {
    path: 'testimonials',
    entityType: 'testimonial',
    model: 'testimonial',
    titleField: 'authorName',
    schema: z.object({
      authorName: reqText(100),
      authorRole: opt(optText(120)),
      company: opt(optText(120)),
      quote: reqText(1500),
      avatarId: opt(mediaId),
      ...common,
    }),
    relations: [],
    mediaFields: ['avatarId'],
    searchFields: ['authorName', 'company', 'quote'],
    filterFields: ['status', 'isVisible'],
  },
  {
    path: 'social-links',
    entityType: 'socialLink',
    model: 'socialLink',
    titleField: 'label',
    schema: z.object({
      platform: reqText(40),
      label: reqText(60),
      url: linkHref,
      iconKey: opt(iconKey),
      trackKey: opt(z.enum(['github', 'linkedin', 'email']).nullable()),
      ...common,
    }),
    relations: [],
    mediaFields: [],
    searchFields: ['platform', 'label'],
    filterFields: ['status', 'isVisible'],
  },
];

import type { F } from './forms';

const cta: F[] = [
  { key: 'show', label: 'Show button', type: 'bool' },
  { key: 'label', label: 'Label', type: 'text', half: true, max: 60 },
  { key: 'href', label: 'Link', type: 'text', half: true, hint: 'https://…, mailto:, #anchor or /path' },
];
const STATUS_HINT = 'Draft items are never shown on the public site.';
void STATUS_HINT;

/* ---------- content blocks (draft / publish) ---------- */
export const BLOCK_DEFS: Record<string, { label: string; blurb: string; fields: F[] }> = {
  profile: {
    label: 'Personal information', blurb: 'Name, title, contact details and your photo. Used across the site.',
    fields: [
      { key: 'fullName', label: 'Full name', type: 'text', half: true, max: 100 },
      { key: 'title', label: 'Professional title', type: 'text', half: true, max: 200 },
      { key: 'location', label: 'Location', type: 'text', half: true },
      { key: 'experienceLabel', label: 'Experience label', type: 'text', half: true, hint: 'e.g. 6 months' },
      { key: 'email', label: 'Email', type: 'email', half: true },
      { key: 'phone', label: 'Phone', type: 'text', half: true },
      { key: 'introduction', label: 'Short introduction', type: 'rich', max: 2000 },
      { key: 'positioning', label: 'Positioning statement', type: 'rich', max: 2000 },
      { key: 'photoMediaId', label: 'Profile photo (transparent PNG)', type: 'media', purpose: 'PROFILE' },
      { key: 'photoLightMediaId', label: 'Profile photo for light theme (optional)', type: 'media', purpose: 'PROFILE', hint: 'Shown instead of the main photo while the light theme is active.' },
      { key: 'showEmail', label: 'Show email publicly', type: 'bool', init: true },
      { key: 'showPhone', label: 'Show phone publicly', type: 'bool', init: true },
      { key: 'showLocation', label: 'Show location publicly', type: 'bool', init: true },
    ],
  },
  hero: {
    label: 'Hero section', blurb: 'The first screen: headline, terminal highlights and buttons.',
    fields: [
      { key: 'eyebrow', label: 'Eyebrow text', type: 'text', max: 120 },
      { key: 'headline', label: 'Headline', type: 'text', max: 200 },
      { key: 'subheadline', label: 'Subheadline', type: 'rich', max: 1000 },
      { key: 'tagline', label: 'Tagline', type: 'text', max: 300 },
      { key: 'highlights', label: 'Highlights', type: 'list', max: 8, hint: 'Short lines shown in the hero terminal.' },
      { key: 'showPhoto', label: 'Show photo', type: 'bool' },
      { key: 'photoMediaId', label: 'Hero photo override', type: 'media', purpose: 'PROFILE', hint: 'Leave empty to use the profile photo.' },
      { key: 'showAvailability', label: 'Show availability badge', type: 'bool' },
      { key: 'primaryCta', label: 'Primary button', type: 'group', fields: cta },
      { key: 'secondaryCta', label: 'Secondary button', type: 'group', fields: [...cta, { key: 'action', label: 'Action', type: 'select', options: [['resume', 'Download resume'], ['link', 'Open link']] }] },
      { key: 'showSocialLinks', label: 'Show social links', type: 'bool' },
      { key: 'showWhatsapp', label: 'Show WhatsApp button', type: 'bool' },
      { key: 'showScrollHint', label: 'Show scroll hint', type: 'bool', init: true },
    ],
  },
  about: {
    label: 'About me', blurb: 'Background, what you build, philosophy, strengths and approach.',
    fields: [
      { key: 'heading', label: 'Heading', type: 'text', max: 120 },
      { key: 'background', label: 'Background', type: 'rich', max: 3000 },
      { key: 'whatIBuild', label: 'What I build', type: 'rich', max: 2000 },
      { key: 'philosophy', label: 'Philosophy', type: 'rich', max: 2000 },
      { key: 'strengths', label: 'Strengths', type: 'list', max: 20 },
      { key: 'showStrengths', label: 'Show strengths', type: 'bool' },
      { key: 'approachHeading', label: 'Approach heading', type: 'text', max: 120 },
      { key: 'approachSteps', label: 'Approach steps', type: 'listarea', max: 12 },
      { key: 'showApproach', label: 'Show approach', type: 'bool' },
      { key: 'showPhoto', label: 'Show photo', type: 'bool' },
      { key: 'photoMediaId', label: 'About photo', type: 'media', purpose: 'PROFILE' },
    ],
  },
  contact: {
    label: 'Contact information', blurb: 'The contact section text and which details are visible.',
    fields: [
      { key: 'heading', label: 'Heading', type: 'text', max: 120 },
      { key: 'intro', label: 'Introduction', type: 'rich', max: 1500 },
      { key: 'email', label: 'Email', type: 'email', half: true },
      { key: 'phone', label: 'Phone', type: 'text', half: true },
      { key: 'location', label: 'Location', type: 'text' },
      { key: 'showEmail', label: 'Show email', type: 'bool' },
      { key: 'showPhone', label: 'Show phone', type: 'bool' },
      { key: 'showLocation', label: 'Show location', type: 'bool' },
      { key: 'showForm', label: 'Show contact form', type: 'bool' },
      { key: 'formTitle', label: 'Form title', type: 'text', max: 120 },
      { key: 'responseTimeNote', label: 'Response time note', type: 'text', max: 200, hint: 'e.g. I usually reply within 24 hours.' },
    ],
  },
};

/* ---------- settings (live immediately) ---------- */
const linkRow: F[] = [
  { key: 'label', label: 'Label', type: 'text', half: true },
  { key: 'href', label: 'Link', type: 'text', half: true },
  { key: 'isVisible', label: 'Visible', type: 'bool', init: true },
];
export const SETTING_DEFS: Record<string, { fields: F[]; blurb: string }> = {
  site: { blurb: 'Basic site identity.', fields: [
    { key: 'title', label: 'Site title', type: 'text' }, { key: 'description', label: 'Description', type: 'area', max: 400 },
    { key: 'language', label: 'Language code', type: 'text', half: true }, { key: 'logoText', label: 'Logo text', type: 'text', half: true },
    { key: 'copyright', label: 'Copyright line', type: 'text', hint: '{year} is replaced with the current year.' },
    { key: 'logoMediaId', label: 'Logo image', type: 'media', purpose: 'BRANDING' }, { key: 'faviconMediaId', label: 'Favicon', type: 'media', purpose: 'BRANDING' },
  ] },
  seo: { blurb: 'Search and social sharing.', fields: [
    { key: 'title', label: 'SEO title', type: 'text', max: 120 }, { key: 'description', label: 'SEO description', type: 'area', max: 300 },
    { key: 'ogImageMediaId', label: 'Social sharing image', type: 'media', purpose: 'BRANDING' },
    { key: 'canonicalUrl', label: 'Canonical URL', type: 'url' }, { key: 'twitterHandle', label: 'X / Twitter handle', type: 'text' },
    { key: 'noindex', label: 'Ask search engines not to index the site', type: 'bool' }, { key: 'structuredData', label: 'Add structured data (JSON-LD)', type: 'bool' },
  ] },
  navigation: { blurb: 'Header links and the call-to-action button.', fields: [
    { key: 'cta', label: 'Header button', type: 'group', fields: cta },
    { key: 'extraLinks', label: 'Extra links', type: 'rows', fields: linkRow, maxRows: 10 },
    { key: 'showThemeToggle', label: 'Show light/dark toggle', type: 'bool' },
  ] },
  footer: { blurb: 'Footer text and links.', fields: [
    { key: 'text', label: 'Footer text', type: 'text', max: 300 }, { key: 'showSocialLinks', label: 'Show social links', type: 'bool' },
    { key: 'showBackToTop', label: 'Show back-to-top', type: 'bool' }, { key: 'links', label: 'Footer links', type: 'rows', fields: linkRow, maxRows: 10 },
  ] },
  announcement: { blurb: 'A bar shown above the header, e.g. for availability news.', fields: [
    { key: 'enabled', label: 'Show announcement bar', type: 'bool' }, { key: 'text', label: 'Text', type: 'text', max: 240 },
    { key: 'linkLabel', label: 'Link label', type: 'text', half: true }, { key: 'linkUrl', label: 'Link URL', type: 'text', half: true },
    { key: 'tone', label: 'Tone', type: 'select', options: [['info', 'Info'], ['success', 'Success'], ['warning', 'Warning']] },
    { key: 'dismissible', label: 'Visitors can dismiss it', type: 'bool' },
  ] },
  availability: { blurb: 'Freelance availability badge.', fields: [
    { key: 'show', label: 'Show availability', type: 'bool' },
    { key: 'status', label: 'Status', type: 'select', options: [['available', 'Available'], ['limited', 'Limited availability'], ['unavailable', 'Unavailable']] },
    { key: 'label', label: 'Label', type: 'text' }, { key: 'detail', label: 'Detail line', type: 'text' },
    { key: 'openToFreelance', label: 'Open to freelance', type: 'bool' }, { key: 'openToFullTime', label: 'Open to full-time', type: 'bool' },
  ] },
  whatsapp: { blurb: 'WhatsApp button: visibility, text, destination and number.', fields: [
    { key: 'enabled', label: 'Enable WhatsApp', type: 'bool' },
    { key: 'number', label: 'Number with country code', type: 'text', hint: 'Digits only, e.g. 919322422586 for +91 93224 22586.' },
    { key: 'buttonText', label: 'Button text', type: 'text', max: 60 },
    { key: 'defaultMessage', label: 'Pre-filled message', type: 'area', max: 400 },
    { key: 'destination', label: 'Button opens', type: 'select', options: [['whatsapp', 'WhatsApp chat'], ['contact-form', 'The contact form'], ['custom', 'A custom link']] },
    { key: 'customUrl', label: 'Custom link', type: 'text', when: (v) => v.destination === 'custom' },
    { key: 'showInHero', label: 'Show in hero', type: 'bool' }, { key: 'showInContact', label: 'Show in contact section', type: 'bool' },
    { key: 'floating', label: 'Floating button', type: 'bool' },
    { key: 'floatingPosition', label: 'Floating position', type: 'select', options: [['bottom-right', 'Bottom right'], ['bottom-left', 'Bottom left']], when: (v) => v.floating },
  ] },
  resume: { blurb: 'Labels and visibility. Upload the file on the Resume page.', fields: [
    { key: 'enabled', label: 'Show resume buttons', type: 'bool' }, { key: 'showPreview', label: 'Allow preview in the browser', type: 'bool' },
    { key: 'downloadLabel', label: 'Download button text', type: 'text', half: true }, { key: 'previewLabel', label: 'Preview button text', type: 'text', half: true },
    { key: 'downloadFileName', label: 'Downloaded file name', type: 'text' },
  ] },
  contactForm: { blurb: 'Contact form wording and inquiry types.', fields: [
    { key: 'enabled', label: 'Enable form', type: 'bool' }, { key: 'title', label: 'Title', type: 'text' },
    { key: 'submitLabel', label: 'Submit button text', type: 'text' },
    { key: 'successMessage', label: 'Success message', type: 'area' }, { key: 'errorMessage', label: 'Error message', type: 'area' },
    { key: 'showSubject', label: 'Show subject field', type: 'bool' }, { key: 'subjectRequired', label: 'Subject is required', type: 'bool' },
    { key: 'maxMessageLength', label: 'Max message length', type: 'num', hint: '100 to 5000' },
    { key: 'inquiryTypes', label: 'Inquiry types', type: 'rows', maxRows: 12, itemTitle: (r) => r.label, fields: [
      { key: 'label', label: 'Label', type: 'text', half: true }, { key: 'value', label: 'Value', type: 'text', half: true, hint: 'lowercase letters, digits, - and _' },
    ] },
  ] },
  features: { blurb: 'Turn visual features on or off.', fields: [
    { key: 'themeToggle', label: 'Theme toggle', type: 'bool' }, { key: 'customCursor', label: 'Custom cursor', type: 'bool' },
    { key: 'backgroundEffects', label: 'Starfield background', type: 'bool' }, { key: 'techOrbit', label: 'Tech orbit around the photo', type: 'bool' },
    { key: 'projectSearch', label: 'Project search', type: 'bool' }, { key: 'smoothScroll', label: 'Smooth scrolling', type: 'bool' },
    { key: 'testimonials', label: 'Testimonials', type: 'bool' },
  ] },
  notifications: { blurb: 'Private: where contact form emails are sent.', fields: [
    { key: 'enabled', label: 'Email me when someone writes', type: 'bool' },
    { key: 'toEmail', label: 'Send to', type: 'email', hint: 'Leave empty to use the server default (NOTIFY_EMAIL).' },
  ] },
};

/* ---------- collections ---------- */
const common: F[] = [
  { key: 'status', label: 'Status', type: 'select', half: true, init: 'DRAFT', options: [['DRAFT', 'Draft (hidden)'], ['PUBLISHED', 'Published']] },
  { key: 'isVisible', label: 'Visible on site', type: 'bool', init: true, hint: 'Turn off to hide without unpublishing.' },
];
const conf: F[] = [
  { key: 'isConfidential', label: 'Confidential (hides screenshots, links and private details publicly)', type: 'bool' },
  { key: 'confidentialNote', label: 'Public confidentiality note', type: 'text', max: 400, when: (v) => v.isConfidential, hint: 'e.g. Client details are confidential.' },
];
export interface CDef { path: string; label: string; singular: string; fields: F[]; cols: { label: string; get: (r: any) => string }[]; reorder?: boolean; search?: boolean; hasStatus?: boolean }
export const COLLECTION_DEFS: CDef[] = [
  { path: 'experiences', label: 'Experience', singular: 'experience', reorder: true, search: true, cols: [{ label: 'Company', get: (r) => r.company }, { label: 'Role', get: (r) => r.role }],
    fields: [
      { key: 'company', label: 'Company or title line', type: 'text', half: true }, { key: 'role', label: 'Role', type: 'text', half: true },
      { key: 'companyUrl', label: 'Company website', type: 'url', half: true }, { key: 'employmentType', label: 'Employment type', type: 'text', half: true, hint: 'Freelance, Full-time, Internship…' },
      { key: 'location', label: 'Location', type: 'text', half: true }, { key: 'durationLabel', label: 'Duration label', type: 'text', half: true, hint: 'e.g. 6 months' },
      { key: 'startDate', label: 'Start', type: 'text', half: true, hint: 'e.g. Jun 2025' }, { key: 'endDate', label: 'End', type: 'text', half: true },
      { key: 'isCurrent', label: 'Current position', type: 'bool' },
      { key: 'summary', label: 'Summary', type: 'rich', max: 3000 }, { key: 'responsibilities', label: 'Responsibilities', type: 'listarea', max: 25 },
      { key: 'kind', label: 'Type', type: 'select', half: true, init: 'professional', options: [['professional', 'Professional work'], ['academic', 'Academic / project-based']], hint: 'Academic entries get their own look on the Experience page.' },
      { key: 'caseStudyId', label: 'Case study button', type: 'casestudy', half: true, hint: 'Shows a “View case study” button inside the card. Only appears once that case study is published.' },
      ...conf, { key: 'skillIds', label: 'Technologies used', type: 'skills' }, ...common,
    ] },
  { path: 'case-studies', label: 'Case studies', singular: 'case study', reorder: true, search: true, cols: [{ label: 'Title', get: (r) => r.title }],
    fields: [
      { key: 'title', label: 'Title', type: 'text', max: 160 }, { key: 'slug', label: 'URL slug', type: 'text', hint: 'Leave empty to generate from the title.', half: true },
      { key: 'durationLabel', label: 'Duration', type: 'text', half: true }, { key: 'tagline', label: 'Tagline', type: 'text', max: 400 },
      { key: 'overview', label: 'Overview', type: 'rich', max: 4000 }, { key: 'problem', label: 'Problem', type: 'rich', max: 4000 }, { key: 'solution', label: 'Solution', type: 'rich', max: 4000 },
      { key: 'role', label: 'My role', type: 'listarea', max: 20 }, { key: 'features', label: 'Key features', type: 'listarea', max: 20 }, { key: 'impact', label: 'Impact', type: 'listarea', max: 20, hint: 'Only non-confidential, qualitative or approved results.' },
      { key: 'architecture', label: 'Architecture layers', type: 'rows', maxRows: 10, itemTitle: (r) => r.layer, fields: [{ key: 'layer', label: 'Layer', type: 'text', max: 60 }, { key: 'items', label: 'Items', type: 'list', max: 15 }] },
      { key: 'isFeatured', label: 'Featured', type: 'bool' }, ...conf,
      { key: 'coverMediaId', label: 'Cover image', type: 'media', purpose: 'PROJECT' }, { key: 'mediaIds', label: 'Gallery', type: 'medias' },
      { key: 'skillIds', label: 'Technologies', type: 'skills' }, ...common,
    ] },
  { path: 'projects', label: 'Projects', singular: 'project', reorder: true, search: true, cols: [{ label: 'Name', get: (r) => r.name }, { label: 'State', get: (r) => (r.projectStatus ?? '').toLowerCase().replace('_', ' ') }],
    fields: [
      { key: 'name', label: 'Name', type: 'text', half: true, max: 120 }, { key: 'slug', label: 'URL slug', type: 'text', half: true, hint: 'Leave empty to generate.' },
      { key: 'projectStatus', label: 'Project state', type: 'select', half: true, options: [['', '—'], ['COMPLETED', 'Completed'], ['IN_DEVELOPMENT', 'In development'], ['LIVE', 'Live'], ['ARCHIVED', 'Archived']] },
      { key: 'isFeatured', label: 'Featured', type: 'bool' },
      { key: 'shortDescription', label: 'Short description', type: 'text', max: 400 }, { key: 'description', label: 'Description', type: 'rich', max: 10000 },
      { key: 'problem', label: 'Problem', type: 'rich', max: 4000 }, { key: 'solution', label: 'Solution', type: 'rich', max: 4000 },
      { key: 'features', label: 'Features', type: 'listarea', max: 30 }, { key: 'architecture', label: 'Architecture', type: 'rich', max: 4000 }, { key: 'role', label: 'My role', type: 'rich', max: 3000 },
      { key: 'githubUrl', label: 'GitHub URL', type: 'url', half: true }, { key: 'liveUrl', label: 'Live (deployed) URL', type: 'url', half: true, hint: 'The project name on the site opens this link.' }, { key: 'caseStudyId', label: 'Case study button', type: 'casestudy', hint: 'Shows a “Case Study” button on the project card that opens the case study page. Only appears once that case study is published.' }, { key: 'videoUrl', label: 'Demo video URL', type: 'url' },
      ...conf, { key: 'thumbnailId', label: 'Thumbnail', type: 'media', purpose: 'PROJECT' }, { key: 'mediaIds', label: 'Screenshots', type: 'medias', hint: 'Hidden publicly when the project is confidential.' },
      { key: 'skillIds', label: 'Technologies', type: 'skills' }, ...common,
    ] },
  { path: 'skill-categories', label: 'Skill categories', singular: 'category', reorder: true, cols: [{ label: 'Name', get: (r) => r.name }, { label: 'Skills', get: (r) => String(r.skillCount ?? 0) }],
    fields: [{ key: 'name', label: 'Name', type: 'text', max: 80 }, { key: 'slug', label: 'Slug', type: 'text', half: true }, { key: 'iconKey', label: 'Icon key', type: 'icon', half: true }, ...common] },
  { path: 'skills', label: 'Skills', singular: 'skill', reorder: true, search: true, cols: [{ label: 'Name', get: (r) => r.name }, { label: 'Icon', get: (r) => r.iconKey ?? '' }],
    fields: [
      { key: 'name', label: 'Name', type: 'text', half: true, max: 80 }, { key: 'categoryId', label: 'Category', type: 'category', half: true },
      { key: 'iconKey', label: 'Icon key', type: 'icon', half: true },
      { key: 'proficiency', label: 'Proficiency (0-100, optional)', type: 'num', half: true },
      { key: 'iconMediaId', label: 'Custom icon image', type: 'media', purpose: 'ICON' }, ...common,
    ] },
  { path: 'education', label: 'Education', singular: 'education entry', reorder: true, cols: [{ label: 'Degree', get: (r) => r.degree }, { label: 'Institution', get: (r) => r.institution }],
    fields: [
      { key: 'degree', label: 'Degree', type: 'text', half: true }, { key: 'field', label: 'Field of study', type: 'text', half: true },
      { key: 'institution', label: 'Institution', type: 'text', half: true }, { key: 'location', label: 'Location', type: 'text', half: true },
      { key: 'startYear', label: 'Start year', type: 'text', half: true }, { key: 'endYear', label: 'End year', type: 'text', half: true },
      { key: 'grade', label: 'Grade / CGPA', type: 'text' }, { key: 'description', label: 'Description', type: 'rich', max: 2000 }, ...common,
    ] },
  { path: 'achievements', label: 'Achievements', singular: 'achievement', reorder: true, cols: [{ label: 'Title', get: (r) => r.title }, { label: 'Event', get: (r) => r.eventName }],
    fields: [
      { key: 'title', label: 'Title', type: 'text' }, { key: 'eventName', label: 'Event', type: 'text', half: true }, { key: 'category', label: 'Category', type: 'text', half: true },
      { key: 'year', label: 'Year', type: 'text' }, { key: 'description', label: 'Description', type: 'rich', max: 2000 },
      { key: 'certificateId', label: 'Certificate image', type: 'media', purpose: 'CERTIFICATE' }, { key: 'documentId', label: 'Certificate PDF', type: 'pdf', purpose: 'DOCUMENT' }, ...common,
    ] },
  { path: 'services', label: 'Services', singular: 'service', reorder: true, cols: [{ label: 'Title', get: (r) => r.title }],
    fields: [
      { key: 'title', label: 'Title', type: 'text' }, { key: 'description', label: 'Description', type: 'rich', max: 2000 },
      { key: 'iconKey', label: 'Icon key', type: 'icon', half: true },
      { key: 'ctaLabel', label: 'Button text', type: 'text', half: true }, { key: 'ctaUrl', label: 'Button link', type: 'text' },
      { key: 'skillIds', label: 'Related technologies', type: 'skills' }, ...common,
    ] },
  { path: 'process-steps', label: 'Process steps', singular: 'step', reorder: true, cols: [{ label: 'Title', get: (r) => r.title }],
    fields: [{ key: 'title', label: 'Title', type: 'text' }, { key: 'description', label: 'Description', type: 'rich', max: 1500 }, { key: 'iconKey', label: 'Icon key', type: 'icon' }, ...common] },
  { path: 'testimonials', label: 'Testimonials', singular: 'testimonial', reorder: true, cols: [{ label: 'Author', get: (r) => r.authorName }, { label: 'Company', get: (r) => r.company ?? '' }],
    fields: [
      { key: 'authorName', label: 'Author', type: 'text', half: true }, { key: 'authorRole', label: 'Role', type: 'text', half: true }, { key: 'company', label: 'Company', type: 'text' },
      { key: 'quote', label: 'Quote', type: 'area', max: 1500 }, { key: 'avatarId', label: 'Photo', type: 'media', purpose: 'PROFILE' }, ...common,
    ] },
  { path: 'social-links', label: 'Social links', singular: 'link', reorder: true, cols: [{ label: 'Label', get: (r) => r.label }, { label: 'URL', get: (r) => r.url }],
    fields: [
      { key: 'platform', label: 'Platform', type: 'text', half: true, hint: 'github, linkedin, leetcode, email…' }, { key: 'label', label: 'Label', type: 'text', half: true },
      { key: 'url', label: 'URL', type: 'text', hint: 'https://…, mailto: or tel:' }, { key: 'iconKey', label: 'Icon key', type: 'icon', half: true },
      { key: 'trackKey', label: 'Count clicks as', type: 'select', half: true, options: [['', 'Not tracked'], ['github', 'GitHub click'], ['linkedin', 'LinkedIn click'], ['email', 'Email click']] },
      ...common,
    ] },
];

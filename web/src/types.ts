export interface MediaRef {
  url: string;
  alt: string;
  width: number | null;
  height: number | null;
  mimeType: string;
  srcSet: { width: number; url: string }[];
}
export interface Skill { id: string; name: string; iconKey: string | null; icon: MediaRef | null }
export interface Cta { show: boolean; label: string; href: string }
export interface Section { key: string; title: string; subtitle: string | null; navLabel: string; showInNav: boolean; sortOrder: number; config: Record<string, unknown> }

export interface Profile {
  fullName: string; title: string; location: string; email: string; phone: string; experienceLabel: string;
  introduction: string; positioning: string; photo: MediaRef | null; photoLight?: MediaRef | null;
  showEmail: boolean; showPhone: boolean; showLocation: boolean;
}
export interface Hero {
  eyebrow: string | null; headline: string; subheadline: string; tagline: string | null; highlights: string[];
  showPhoto: boolean; photo: MediaRef | null; showAvailability: boolean;
  primaryCta: Cta; secondaryCta: Cta & { action: 'resume' | 'link' };
  showSocialLinks: boolean; showWhatsapp: boolean; showScrollHint: boolean;
}
export interface About {
  heading: string; background: string; whatIBuild: string; philosophy: string; strengths: string[];
  approachHeading: string; approachSteps: string[]; showStrengths: boolean; showApproach: boolean; showPhoto: boolean; photo: MediaRef | null;
}
export interface ContactBlock {
  heading: string; intro: string; email: string; phone: string; location: string;
  showEmail: boolean; showPhone: boolean; showLocation: boolean; showForm: boolean; formTitle: string; responseTimeNote: string | null;
}
export interface Social { id: string; platform: string; label: string; url: string; iconKey: string | null; trackKey: 'github' | 'linkedin' | 'email' | null }
export interface SkillCategory { id: string; slug: string; name: string; iconKey: string | null; skills: Skill[] }
export interface Experience {
  id: string; company: string; companyUrl: string | null; role: string; employmentType: string; location: string | null;
  startDate: string | null; endDate: string | null; durationLabel: string | null; isCurrent: boolean; summary: string;
  responsibilities: string[]; isConfidential: boolean; confidentialNote: string | null; skills: Skill[];
  kind: 'professional' | 'academic'; caseStudy: { slug: string; title: string; tagline: string } | null;
}
export interface CaseStudy {
  id: string; slug: string; title: string; tagline: string; overview: string; problem: string; solution: string;
  role: string[]; architecture: { layer: string; items: string[] }[]; features: string[]; impact: string[];
  durationLabel: string | null; isFeatured: boolean; isConfidential: boolean; confidentialNote: string | null;
  cover: MediaRef | null; gallery: MediaRef[]; skills: Skill[];
}
export interface Project {
  id: string; slug: string; name: string; shortDescription: string; description: string; problem: string; solution: string;
  features: string[]; architecture: string; role: string; githubUrl: string | null; liveUrl: string | null; videoUrl: string | null;
  projectStatus: 'COMPLETED' | 'IN_DEVELOPMENT' | 'LIVE' | 'ARCHIVED'; isFeatured: boolean; isConfidential: boolean;
  confidentialNote: string | null; thumbnail: MediaRef | null; gallery: MediaRef[]; skills: Skill[];
  caseStudy: { slug: string; title: string; tagline: string } | null;
}
export interface Education { id: string; degree: string; field: string; institution: string; location: string | null; startYear: string | null; endYear: string | null; grade: string | null; description: string }
export interface Achievement { id: string; title: string; eventName: string; category: string; description: string; year: string | null; certificate: MediaRef | null; documentUrl: string | null }
export interface Service { id: string; title: string; description: string; iconKey: string | null; ctaLabel: string | null; ctaUrl: string | null; skills: Skill[] }
export interface ProcessStep { id: string; step: number; title: string; description: string; iconKey: string | null }
export interface Testimonial { id: string; authorName: string; authorRole: string | null; company: string | null; quote: string; avatar: MediaRef | null }

export interface Whatsapp {
  enabled: boolean; url?: string; external?: boolean; buttonText?: string; floating?: boolean;
  floatingPosition?: 'bottom-right' | 'bottom-left'; showInHero?: boolean; showInContact?: boolean; destination?: string;
}
export interface Portfolio {
  site: { title: string; description: string; language: string; logoText: string; logo: MediaRef | null; favicon: MediaRef | null; copyright: string };
  seo: { title: string; description: string; ogImage: MediaRef | null; canonicalUrl: string; twitterHandle: string; noindex: boolean; jsonLd: unknown | null };
  navigation: { links: { label: string; href: string; external: boolean }[]; cta: { label: string; href: string } | null; showThemeToggle: boolean };
  announcement: { enabled: boolean; text: string; linkLabel: string; linkUrl: string | null; dismissible: boolean; tone: 'info' | 'success' | 'warning' } | null;
  footer: { text: string; showSocialLinks: boolean; showBackToTop: boolean; links: { label: string; href: string; isVisible: boolean }[] };
  availability: { show: boolean; status: 'available' | 'limited' | 'unavailable'; label: string; detail: string; openToFreelance: boolean; openToFullTime: boolean } | null;
  whatsapp: Whatsapp;
  resume: { enabled: boolean; showPreview: boolean; downloadLabel: string; previewLabel: string; downloadUrl: string | null; previewUrl: string | null };
  contactForm: {
    enabled: boolean; title: string; submitLabel: string; successMessage: string; errorMessage: string;
    inquiryTypes: { value: string; label: string }[]; subjectRequired: boolean; showSubject: boolean; maxMessageLength: number; endpoint: string;
  };
  features: { themeToggle: boolean; customCursor: boolean; backgroundEffects: boolean; techOrbit: boolean; projectSearch: boolean; smoothScroll: boolean; testimonials: boolean };
  sections: Section[];
  profile: Profile | null; hero: Hero | null; about: About | null; contact: ContactBlock | null;
  socialLinks: Social[]; skillCategories: SkillCategory[]; experiences: Experience[]; caseStudies: CaseStudy[]; projects: Project[];
  education: Education[]; achievements: Achievement[]; services: Service[]; process: ProcessStep[]; testimonials: Testimonial[];
}

/**
 * Seeds Om Nikhade's initial content. Safe to run repeatedly: it only creates what is missing and never
 * overwrites content that was edited in the admin dashboard.
 *
 *   npm run db:seed                      create admin (from ADMIN_EMAIL / ADMIN_PASSWORD) + initial content
 *   npm run db:seed -- --reset-password  also reset the admin password from ADMIN_PASSWORD
 */
import 'dotenv/config';
import { env } from '../src/config/env.js';
import { prisma } from '../src/lib/prisma.js';
import { hashPassword, passwordPolicy } from '../src/modules/auth/auth.routes.js';
import { BLOCKS } from '../src/modules/blocks/blocks.schemas.js';
import { SECTION_DEFAULTS } from '../src/modules/sections/sections.routes.js';

export async function seedAdmin(resetPassword = false) {
  const email = env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.warn('! ADMIN_EMAIL / ADMIN_PASSWORD not set: skipping admin account creation');
    return;
  }
  passwordPolicy(password);
  const existing = await prisma.adminUser.findFirst();
  if (!existing) {
    await prisma.adminUser.create({ data: { email, passwordHash: await hashPassword(password) } });
    console.log(`+ admin account created for ${email}`);
  } else if (resetPassword) {
    await prisma.adminUser.update({ where: { id: existing.id }, data: { email, passwordHash: await hashPassword(password) } });
    await prisma.adminSession.deleteMany({ where: { userId: existing.id } });
    console.log(`~ admin credentials reset for ${email}`);
  } else {
    console.log('= admin account already exists (use --reset-password to change it)');
  }
}

const blocks = {
  profile: {
    fullName: 'Om Nikhade',
    title: 'Software Developer | Full Stack Developer | Freelancer',
    location: 'Baner, Pune, India',
    email: 'om.nikhade93226@gmail.com',
    phone: '9322422586',
    experienceLabel: '6 months',
    introduction:
      'Full Stack Developer experienced in building scalable web applications using React.js, Node.js, and PostgreSQL. Strong in frontend, backend, and databases. Passionate about developing production-ready applications and solving real-world problems.',
    positioning:
      "I'm a problem solver first and a developer second. I enjoy working as a freelancer, understanding business challenges, and transforming requirements into reliable, scalable software solutions. I don't restrict myself to one technology or framework. I adapt to the technology that best solves the problem.",
    photoMediaId: null,
    showEmail: true,
    showPhone: true,
    showLocation: true,
  },
  hero: {
    eyebrow: 'Software Developer | Full Stack Developer | Freelancer',
    headline: "Hi, I'm Om Nikhade",
    subheadline:
      "I'm a problem solver first and a developer second. I build complete, scalable software for real-world problems and I love working directly with clients.",
    tagline: 'Problem solver first, developer second.',
    highlights: [
      'Freelance software development',
      'Full-stack application development',
      'Backend engineering and scalable systems',
      'Building real-world software solutions',
    ],
    showPhoto: true,
    photoMediaId: null,
    showAvailability: true,
    primaryCta: { show: true, label: "Let's Talk", href: '#contact' },
    secondaryCta: { show: true, label: 'Download Resume', href: '#', action: 'resume' },
    showSocialLinks: true,
    showWhatsapp: true,
    showScrollHint: true,
  },
  about: {
    heading: 'About Me',
    background:
      "<p>Full-stack developer and freelancer in Pune. I build production-grade web applications with React, Node.js and PostgreSQL, and turn business requirements into reliable software, with a focus on AI-driven workflows and automation.</p>",
    whatIBuild:
      'Real applications, not just static sites: from requirements and architecture to deployment and maintenance.',
    philosophy: '',
    strengths: ['React.js', 'Node.js', 'TypeScript', 'PostgreSQL', 'REST APIs', 'AI automation'],
    approachHeading: '',
    approachSteps: [],
    showStrengths: true,
    showApproach: false,
    showPhoto: false,
    photoMediaId: null,
  },
  contact: {
    heading: "Let's build something together",
    intro:
      "Have a project in mind, or a role to discuss? Send a message and I'll get back to you. I'm available for freelance projects and open to full-time opportunities.",
    email: 'om.nikhade93226@gmail.com',
    phone: '9322422586',
    location: 'Baner, Pune, India',
    showEmail: true,
    showPhone: true,
    showLocation: true,
    showForm: true,
    formTitle: 'Send me a message',
    responseTimeNote: null,
  },
} as const;

const categories: { name: string; icon: string; skills: [string, string][] }[] = [
  { name: 'Frontend', icon: 'lucide:layout', skills: [['React.js', 'si:react'], ['JavaScript', 'si:javascript'], ['TypeScript', 'si:typescript'], ['HTML', 'si:html5'], ['CSS', 'si:css3'], ['Tailwind CSS', 'si:tailwindcss']] },
  { name: 'Backend', icon: 'lucide:server', skills: [['Node.js', 'si:nodedotjs'], ['Express.js', 'si:express'], ['JavaScript', 'si:javascript'], ['TypeScript', 'si:typescript'], ['REST APIs', 'lucide:webhook']] },
  { name: 'Database', icon: 'lucide:database', skills: [['PostgreSQL', 'si:postgresql'], ['Prisma ORM', 'si:prisma'], ['SQL', 'lucide:database']] },
  { name: 'AI & Automation', icon: 'lucide:sparkles', skills: [['AI Integrations', 'lucide:sparkles'], ['n8n', 'si:n8n'], ['Workflow Automation', 'lucide:workflow']] },
  { name: 'Tools & DevOps', icon: 'lucide:wrench', skills: [['Git', 'si:git'], ['GitHub', 'si:github'], ['Docker', 'si:docker'], ['Postman', 'si:postman']] },
];

const services: [string, string, string, string[]][] = [
  ['Full-Stack Web Application Development', 'Complete applications built from scratch: frontend, backend, database and deployment, designed around your actual requirements.', 'lucide:layers', ['React.js', 'Node.js', 'PostgreSQL']],
  ['Backend Development and REST API Development', 'Reliable, scalable backend services and well-structured REST APIs with proper validation, authentication and error handling.', 'lucide:server', ['Node.js', 'Express.js', 'REST APIs']],
  ['Frontend Development using React.js', 'Responsive, accessible user interfaces built with React.js, TypeScript and Tailwind CSS.', 'lucide:layout', ['React.js', 'TypeScript', 'Tailwind CSS']],
  ['Database Design and Optimization', 'Schema design, queries and indexing for PostgreSQL, with Prisma ORM for maintainable data access.', 'lucide:database', ['PostgreSQL', 'Prisma ORM', 'SQL']],
  ['AI Integrations and Workflow Automation', 'Add AI features to your product and automate repetitive business workflows.', 'lucide:sparkles', ['AI Integrations', 'n8n', 'Workflow Automation']],
  ['Application Maintenance and Improvements', 'Long-term maintenance, monitoring, bug fixes and new features for existing applications.', 'lucide:wrench', ['Git', 'Docker']],
];

const steps: [string, string, string][] = [
  ['Discovery', "Understand the client's problem, goals, and requirements.", 'lucide:search'],
  ['Planning & Documentation', 'Analyze requirements, document functionality, and identify edge cases.', 'lucide:file-text'],
  ['Architecture & Technology Selection', 'Choose appropriate technologies and design the software architecture based on the actual requirements.', 'lucide:layers'],
  ['Development', 'Build the frontend, backend, database, and required integrations.', 'lucide:code'],
  ['Testing', 'Test application functionality, handle edge cases, and improve reliability and user experience.', 'lucide:flask-conical'],
  ['Deployment', 'Deploy the application and ensure it is ready for real-world use.', 'lucide:rocket'],
  ['Maintenance', 'Monitor, maintain, improve, and scale the application over time.', 'lucide:wrench'],
];

export async function seedContent() {
  // sections
  await prisma.section.createMany({
    data: SECTION_DEFAULTS.map((s, i) => ({
      key: s.key, title: s.title, subtitle: (s as any).subtitle ?? null, navLabel: s.navLabel,
      showInNav: s.showInNav, isVisible: (s as any).isVisible ?? true, sortOrder: i,
    })),
    skipDuplicates: true,
  });

  // singleton blocks (validated against the same schemas the admin API uses)
  for (const [key, data] of Object.entries(blocks)) {
    if (await prisma.contentBlock.findUnique({ where: { key } })) continue;
    const parsed = BLOCKS[key as keyof typeof BLOCKS].schema.parse(data) as any;
    await prisma.contentBlock.create({ data: { key, draftData: parsed, publishedData: parsed, publishedAt: new Date() } });
    console.log(`+ block ${key}`);
  }

  // skills
  if ((await prisma.skillCategory.count()) === 0) {
    let ci = 0;
    for (const c of categories) {
      const cat = await prisma.skillCategory.create({
        data: { name: c.name, slug: c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), iconKey: c.icon, sortOrder: ci++, status: 'PUBLISHED' },
      });
      await prisma.skill.createMany({
        data: c.skills.map(([name, iconKey], i) => ({ categoryId: cat.id, name, iconKey, sortOrder: i, status: 'PUBLISHED' as const })),
      });
    }
    console.log('+ skills');
  }
  const skills = new Map((await prisma.skill.findMany()).map((s) => [s.name, s.id]));
  const ids = (names: string[]) => names.map((n) => skills.get(n)).filter(Boolean) as string[];
  const link = (names: string[]) => ({ create: ids(names).map((skillId, i) => ({ skillId, sortOrder: i })) });

  if ((await prisma.experience.count()) === 0) {
    // Order matters: study and project-based development first, then the professional engagement.
    await prisma.experience.create({
      data: {
        company: 'Academic & Project-Based Development',
        role: 'Full Stack Development & Project-Based Learning',
        employmentType: 'Academic / Project-Based Learning',
        kind: 'academic',
        durationLabel: '2 Years',
        summary:
          'Two years of continuous learning and practical software development through academic projects, personal projects and hands-on implementation. Focused on understanding software engineering by building working applications and solving real-world problems.',
        responsibilities: [
          'Frontend Development: React.js and modern frontend development practices.',
          'Backend Development: Node.js and Express.js.',
          'Database Management: PostgreSQL, SQL, database design and query optimization.',
          'API Development: Designing and implementing RESTful APIs.',
          'Full-Stack Development: Building complete applications from frontend to backend.',
          'Software Engineering: Application architecture, code organization and maintainability.',
          'Problem Solving: Debugging, implementing solutions and handling complex application logic.',
          'Deployment & Testing: Testing application functionality and deploying projects.',
        ],
        isConfidential: false,
        status: 'PUBLISHED',
        sortOrder: 0,
        skills: link(['React.js', 'Node.js', 'Express.js', 'PostgreSQL', 'SQL', 'REST APIs']),
      },
    });
    await prisma.experience.create({
      data: {
        company: 'ScaleUp CFO',
        companyUrl: 'https://scaleupcfo.in',
        role: 'Full Stack Developer / AI Automation Engineer',
        employmentType: 'Freelance / Professional Experience',
        kind: 'professional',
        durationLabel: '6 Months',
        summary:
          'Worked on developing and maintaining production-oriented software solutions, focusing on end-to-end application development, backend systems, frontend interfaces and AI-driven automation workflows.',
        responsibilities: [
          'Developed interactive frontend dashboards using React.js, TypeScript and Tailwind CSS.',
          'Designed and implemented backend APIs using Node.js.',
          'Worked with Prisma ORM and PostgreSQL for database management.',
          'Implemented AI-powered intent detection and classification workflows.',
          'Developed automated data processing workflows.',
          'Collaborated on product requirements and business-oriented features.',
          'Contributed to end-to-end product development and ongoing maintenance.',
        ],
        isConfidential: true,
        confidentialNote: 'Part of this work was an internal company product, so details are intentionally kept high level.',
        status: 'PUBLISHED',
        sortOrder: 1,
        skills: link(['React.js', 'TypeScript', 'Tailwind CSS', 'Node.js', 'Prisma ORM', 'PostgreSQL', 'AI Integrations', 'Workflow Automation']),
      },
    });
    console.log('+ experience');
  }

  if ((await prisma.caseStudy.count()) === 0) {
    const radar = await prisma.caseStudy.create({
      data: {
        slug: 'cfo-intent-radar',
        title: 'CFO Intent Radar',
        tagline:
          'An AI-powered intent detection platform designed to help CFOs and finance teams identify potential buying-intent signals from unstructured data.',
        overview:
          'A sanitized overview of an internal product built during my freelance engagement at ScaleUp CFO.',
        problem:
          'Finance and sales teams struggle to identify real buying intent from large volumes of unstructured data, leading to missed opportunities and slow decision-making.',
        solution:
          'Built an end-to-end system with React.js dashboards, Node.js services, and AI-driven automation to detect, analyze, and surface intent signals aligned with business goals.',
        role: [
          'Designed and built frontend dashboards.',
          'Developed backend APIs and workflows.',
          'Implemented AI automation for intent classification.',
          'Collaborated with product and sales teams.',
          'Built and maintained the complete software solution for six months.',
        ],
        architecture: [
          { layer: 'Frontend', items: ['React.js', 'TypeScript', 'Tailwind CSS'] },
          { layer: 'Backend', items: ['Node.js', 'Express.js'] },
          { layer: 'Database', items: ['PostgreSQL', 'Prisma ORM'] },
          { layer: 'AI Layer', items: ['Intent detection', 'Intent classification', 'AI-driven automation'] },
        ],
        features: [
          'CFO intent signal detection.',
          'Automated data-processing workflows.',
          'Business-focused insights dashboard.',
          'Scalable backend services.',
        ],
        impact: [
          'Improved visibility into CFO buying intent.',
          'Enabled faster GTM decision-making.',
          'Reduced manual analysis through automation.',
        ],
        durationLabel: '6 months',
        isFeatured: true,
        isConfidential: true,
        confidentialNote: 'Screenshots, data, algorithms and customer details are not shown because this was an internal company product.',
        status: 'PUBLISHED',
        sortOrder: 0,
        skills: link(['React.js', 'TypeScript', 'Tailwind CSS', 'Node.js', 'Express.js', 'PostgreSQL', 'Prisma ORM', 'AI Integrations']),
      },
    });
    await prisma.experience.updateMany({ where: { company: 'ScaleUp CFO', caseStudyId: null }, data: { caseStudyId: radar.id } });
    console.log('+ case study');
  }

  if ((await prisma.project.count()) === 0) {
    // Names only were provided. They are published so the Projects section shows; the live link, description,
    // screenshots and case study are added from the dashboard and appear on the cards as soon as they are set.
    const names = ['SurplusLink', 'Naukari.com', 'Thinkory', 'Manomitra AI'];
    for (const [i, name] of names.entries()) {
      await prisma.project.create({
        data: { slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), name, status: 'PUBLISHED', sortOrder: i },
      });
    }
    console.log('+ projects (placeholders)');
  }

  if ((await prisma.education.count()) === 0) {
    await prisma.education.create({
      data: { degree: 'B.Tech', field: 'Information Technology', institution: "SVKM's NMIMS", startYear: '2022', endYear: '2026', grade: 'CGPA 7.8/10', status: 'PUBLISHED' },
    });
  }

  if ((await prisma.achievement.count()) === 0) {
    await prisma.achievement.createMany({
      data: [
        { title: 'Top 50 Finalist', eventName: 'KPIT Hackathon', category: 'Hackathon', status: 'PUBLISHED', sortOrder: 0 },
        { title: 'Selected among the Top 100 teams', eventName: 'Smart India Hackathon (SIH)', category: 'Hackathon', status: 'PUBLISHED', sortOrder: 1 },
      ],
    });
  }

  if ((await prisma.service.count()) === 0) {
    for (const [i, [title, description, iconKey, sk]] of services.entries()) {
      await prisma.service.create({ data: { title, description, iconKey, status: 'PUBLISHED', sortOrder: i, skills: link(sk) } });
    }
  }

  if ((await prisma.processStep.count()) === 0) {
    await prisma.processStep.createMany({
      data: steps.map(([title, description, iconKey], i) => ({ title, description, iconKey, sortOrder: i, status: 'PUBLISHED' as const })),
    });
  }

  if ((await prisma.socialLink.count()) === 0) {
    await prisma.socialLink.createMany({
      data: [
        { platform: 'github', label: 'GitHub', url: 'https://github.com/Omnikhade777', iconKey: 'si:github', trackKey: 'github' },
        { platform: 'linkedin', label: 'LinkedIn', url: 'https://www.linkedin.com/in/om-nikhade-91a8a0257/', iconKey: 'si:linkedin', trackKey: 'linkedin' },
        { platform: 'leetcode', label: 'LeetCode', url: 'https://leetcode.com/u/Omnforge/', iconKey: 'si:leetcode', trackKey: null },
        { platform: 'email', label: 'Email', url: 'mailto:om.nikhade93226@gmail.com', iconKey: 'lucide:mail', trackKey: 'email' },
      ].map((s, i) => ({ ...s, sortOrder: i, status: 'PUBLISHED' as const })),
    });
  }
}

async function main() {
  await seedAdmin(process.argv.includes('--reset-password'));
  await seedContent();
  console.log('Seed complete.');
}

if (process.argv[1] && /seed\.(ts|js)$/.test(process.argv[1])) {
  main()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}

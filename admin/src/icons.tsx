import {
  Award, Bot, Box, Brain, Briefcase, Bug, Cloud, Code, Cpu, Database, FileText, FlaskConical, Globe, GitBranch, GraduationCap,
  Layers, LayoutTemplate, Lightbulb, Mail, MapPin, Monitor, Palette, Phone, Rocket, Search, Server, Shield, Smartphone, Sparkles,
  Star, Terminal, Trophy, Users, Webhook, Workflow, Wrench, Zap, type LucideIcon,
} from 'lucide-react';
import siIcons from './data/simple-icons.json';

/** Icon keys stored in the CMS look like "si:react" (brand logo) or "lucide:server" (generic icon). */
const LUCIDE: Record<string, LucideIcon> = {
  award: Award, bot: Bot, box: Box, brain: Brain, briefcase: Briefcase, bug: Bug, cloud: Cloud, code: Code, cpu: Cpu,
  database: Database, 'file-text': FileText, 'flask-conical': FlaskConical, globe: Globe, 'git-branch': GitBranch,
  'graduation-cap': GraduationCap, layers: Layers, layout: LayoutTemplate, lightbulb: Lightbulb, mail: Mail, 'map-pin': MapPin,
  monitor: Monitor, palette: Palette, phone: Phone, rocket: Rocket, search: Search, server: Server, shield: Shield,
  smartphone: Smartphone, sparkles: Sparkles, star: Star, terminal: Terminal, trophy: Trophy, users: Users, webhook: Webhook,
  workflow: Workflow, wrench: Wrench, zap: Zap,
};

interface Si { t: string; p: string; c: string; i?: string }
const SI = siIcons as Record<string, Si>;

const lum = (h: string) => {
  const r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export function parseKey(key: string | null | undefined): { kind: 'si' | 'lucide'; name: string } | null {
  if (!key) return null;
  const [kind, name] = key.split(':');
  if ((kind === 'si' || kind === 'lucide') && name) return { kind, name };
  return null;
}

export function hasGlyph(key: string | null | undefined) {
  const k = parseKey(key);
  return !!k && (k.kind === 'si' ? !!SI[k.name] : !!LUCIDE[k.name]);
}


export const SI_KEYS = Object.keys(SI).sort().map((k) => `si:${k}`);
export const LUCIDE_KEYS = Object.keys(LUCIDE).sort().map((k) => `lucide:${k}`);
export const siTitle = (key: string) => SI[key.replace(/^si:/, '')]?.t ?? key.replace(/^lucide:/, '');

/** Preview of an icon key as it will appear on the site. Unknown keys show a dashed box. */
export function IconPreview({ iconKey, size = 22 }: { iconKey?: string | null; size?: number }) {
  const k = parseKey(iconKey);
  if (k?.kind === 'si' && SI[k.name]) {
    const d = SI[k.name]!;
    if (d.i) return <img src={d.i} alt="" width={size} height={size} aria-hidden="true" style={{ borderRadius: '50%' }} />;
    const dark = lum(d.c) < 0.35;
    return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d={d.p} fill={dark ? 'currentColor' : `#${d.c}`} /></svg>;
  }
  if (k?.kind === 'lucide' && LUCIDE[k.name]) {
    const I = LUCIDE[k.name]!;
    return <I size={size} strokeWidth={1.8} aria-hidden="true" />;
  }
  return <span aria-hidden="true" style={{ width: size, height: size, border: '1px dashed var(--line)', borderRadius: 4, display: 'inline-block' }} />;
}

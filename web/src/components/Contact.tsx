import { Eye, FileDown, MapPin, Mail, Phone, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { sendContact, track } from '../lib/api';
import { useReveal } from '../lib/hooks';
import type { Portfolio, Section as Sec } from '../types';
import { Arrow, Rich, Section, SectionHead, SocialButtons, WhatsappButton } from './common';

function ResumeModal({ url, title, onClose }: { url: string; title: string; onClose: () => void }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const r = requestAnimationFrame(() => setShown(true));
    document.documentElement.style.overflow = 'hidden';
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', key);
    return () => { cancelAnimationFrame(r); document.documentElement.style.overflow = ''; removeEventListener('keydown', key); };
  }, [onClose]);
  return (
    <div className={`modal${shown ? ' open' : ''}`} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="mbox pdfbox">
        <button className="mx" type="button" aria-label="Close preview" onClick={onClose}><X size={18} /></button>
        <iframe title={title} src={url} className="pdf" />
      </div>
    </div>
  );
}

export function Contact({ d, sec }: { d: Portfolio; sec: Sec }) {
  const c = d.contact;
  const infoRef = useReveal<HTMLDivElement>();
  const formRef = useReveal<HTMLFormElement>();
  const cf = d.contactForm;
  const [status, setStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState('');
  const [preview, setPreview] = useState(false);
  const [type, setType] = useState(cf.inquiryTypes[0]?.value ?? '');

  if (!c) return null;
  const formOn = c.showForm && cf.enabled;
  const rows = [
    c.showEmail && c.email && { k: 'email', icon: <Mail size={18} strokeWidth={1.8} />, label: 'Email', text: c.email, href: `mailto:${c.email}`, onClick: () => track('email') },
    c.showPhone && c.phone && { k: 'phone', icon: <Phone size={18} strokeWidth={1.8} />, label: 'Phone', text: c.phone, href: `tel:${c.phone.replace(/[^\d+]/g, '')}` },
    c.showLocation && c.location && { k: 'loc', icon: <MapPin size={18} strokeWidth={1.8} />, label: 'Location', text: c.location, href: null },
  ].filter(Boolean) as { k: string; icon: React.ReactNode; label: string; text: string; href: string | null; onClick?: () => void }[];

  const copy = async () => {
    try { await navigator.clipboard.writeText(c.email); setCopied('Copied to clipboard.'); }
    catch { setCopied('Press Ctrl+C or Cmd+C after selecting the email above.'); }
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const f = new FormData(form);
    setBusy(true); setStatus(null);
    const r = await sendContact(cf.endpoint, {
      name: String(f.get('name') ?? ''), email: String(f.get('email') ?? ''), subject: String(f.get('subject') ?? ''),
      inquiryType: String(f.get('inquiryType') ?? ''), message: String(f.get('message') ?? ''), website: String(f.get('website') ?? ''),
    });
    setBusy(false);
    if (r.ok) { setStatus({ kind: 'ok', text: cf.successMessage || r.message || 'Message sent.' }); form.reset(); setType(cf.inquiryTypes[0]?.value ?? ''); }
    else setStatus({ kind: 'err', text: r.error ?? cf.errorMessage });
  };

  const resumeLinks = d.resume.enabled && d.resume.downloadUrl;

  return (
    <Section id={sec.key}>
      <SectionHead title={c.heading || sec.title} subtitle={sec.subtitle} />
      <div className={`contact${formOn ? '' : ' solo'}`}>
        <div className="cinfo glass rv" ref={infoRef}>
          <Rich html={c.intro} />
          {c.responseTimeNote && <p className="mono" style={{ marginTop: '.6rem' }}>{c.responseTimeNote}</p>}
          {rows.length > 0 && (
            <div className="rows">
              {rows.map((r) => (
                <div className="row" key={r.k}>
                  <span className="ic">{r.icon}</span>
                  <div><b>{r.label}</b>{r.href ? <a href={r.href} onClick={r.onClick}>{r.text}</a> : <span>{r.text}</span>}</div>
                </div>
              ))}
            </div>
          )}
          <div className="cta" style={{ marginTop: '1.4rem' }}>
            {c.showEmail && c.email && <button className="btn ghost mag" type="button" onClick={copy}>Copy email</button>}
            {d.whatsapp.enabled && d.whatsapp.showInContact && <WhatsappButton w={d.whatsapp} />}
            {resumeLinks && <a className="btn ghost mag" href={d.resume.downloadUrl!}><FileDown size={16} /> {d.resume.downloadLabel}</a>}
            {d.resume.showPreview && d.resume.previewUrl && <button className="btn ghost mag" type="button" onClick={() => setPreview(true)}><Eye size={16} /> {d.resume.previewLabel}</button>}
          </div>
          <p className="note" aria-live="polite">{copied}</p>
          <SocialButtons links={d.socialLinks} />
        </div>

        {formOn && (
          <form className="cform glass rv" ref={formRef} style={{ ['--d' as string]: 2 }} onSubmit={submit} noValidate>
            {(c.formTitle || cf.title) && <h3 className="formt">{c.formTitle || cf.title}</h3>}
            <div className="fld"><label htmlFor="f-name">Name</label><input id="f-name" name="name" type="text" autoComplete="name" required maxLength={100} placeholder="Your name" /></div>
            <div className="fld"><label htmlFor="f-mail">Email</label><input id="f-mail" name="email" type="email" autoComplete="email" required maxLength={200} placeholder="you@company.com" /></div>
            {cf.showSubject && <div className="fld"><label htmlFor="f-sub">Subject</label><input id="f-sub" name="subject" type="text" required={cf.subjectRequired} maxLength={200} placeholder="What is this about?" /></div>}
            <div className="fld">
              <label htmlFor="f-type">Inquiry type</label>
              <select id="f-type" name="inquiryType" value={type} onChange={(e) => setType(e.target.value)} required>
                {cf.inquiryTypes.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            </div>
            <div className="fld"><label htmlFor="f-msg">Message</label><textarea id="f-msg" name="message" required minLength={10} maxLength={cf.maxMessageLength} placeholder="Tell me about your project" /></div>
            <div className="hp" aria-hidden="true"><label htmlFor="f-web">Website</label><input id="f-web" name="website" type="text" tabIndex={-1} autoComplete="off" /></div>
            <button className="btn mag" type="submit" disabled={busy}>{busy ? 'Sending…' : cf.submitLabel} <Arrow /></button>
            <p className={`note ${status?.kind === 'err' ? 'err' : ''}`} role="status" aria-live="polite">{status?.text}</p>
          </form>
        )}
      </div>
      {preview && d.resume.previewUrl && <ResumeModal url={d.resume.previewUrl} title={d.resume.previewLabel} onClose={() => setPreview(false)} />}
    </Section>
  );
}

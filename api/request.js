/* Hear Unbound appointment requests.
   The scheduling page and Ava post here. Each request is delivered to whichever of these
   are set as environment variables in Vercel (Project > Settings > Environment Variables):

     REQUEST_WEBHOOK_URL   A GoHighLevel "Inbound Webhook" workflow trigger URL (or Zapier / Make).
                           Receives the request as JSON, ready to map to a contact.
     RESEND_API_KEY        Optional email copy through Resend (resend.com).
     REQUEST_EMAIL_TO      Where that email goes, for example info@hearunbound.com.
     REQUEST_EMAIL_FROM    A sender on a domain verified in Resend, for example
                           "Hear Unbound <requests@hearunbound.com>".

   If none are set, it answers 503 and the page falls back to preparing an email, so no
   request is lost. Requests are never logged. */

const FIELDS = [
  ['area', 'Area'],
  ['experience', 'Hearing aid experience'],
  ['ever', 'Ever had a hearing evaluation'],
  ['maker', 'Preferred manufacturer'],
  ['model', 'Model considering'],
  ['color', 'Color preference'],
  ['evaluation', 'Hearing evaluation in the last 6 months'],
  ['founders', 'Founders Rate'],
  ['name', 'Name'],
  ['phone', 'Phone'],
  ['email', 'Email'],
  ['contact', 'Best way to reach me'],
  ['time', 'Best time'],
  ['language', 'Language used on the site'],
  ['source', 'Request source']
];
const AREAS = ['North of Orlando', 'West of Orlando', 'South of Orlando'];

const clean = (v, max = 200) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return null; } }
  return null;
}

async function post(url, init) {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('status ' + r.status);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ ok: false }); }

  const body = readBody(req);
  if (!body || typeof body !== 'object') return res.status(400).json({ ok: false, reason: 'bad-request' });

  // Quiet spam checks: a hidden field people never fill, and forms sent faster than a person could.
  if (clean(body.hp)) return res.status(200).json({ ok: true });
  if (Number(body.t) > 0 && Number(body.t) < 1500) return res.status(200).json({ ok: true });

  const raw = body.fields && typeof body.fields === 'object' ? body.fields : {};
  const f = {};
  for (const [k] of FIELDS) if (raw[k] != null && clean(raw[k])) f[k] = clean(raw[k]);

  const digits = (f.phone || '').replace(/\D/g, '');
  const problems = [];
  if (!f.name || f.name.length > 80) problems.push('name');
  if (digits.length < 10 || digits.length > 11) problems.push('phone');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email || '') || f.email.length > 120) problems.push('email');
  if (!f.area || !AREAS.some(a => f.area.startsWith(a))) problems.push('area');
  if (body.consent !== true) problems.push('consent');
  if (problems.length) return res.status(422).json({ ok: false, reason: 'invalid', fields: problems });

  const lines = ['Hello Hear Unbound,', '', "I'd like to schedule a hearing evaluation appointment.", ''];
  for (const [k, label] of FIELDS) if (f[k]) lines.push(label + ': ' + f[k]);
  lines.push('', 'I agree to be contacted by phone, text or email about scheduling.');
  const summary = lines.join('\n');
  const subject = 'Hearing evaluation request: ' + f.area.split(' (')[0];

  const webhook = process.env.REQUEST_WEBHOOK_URL;
  const resendKey = process.env.RESEND_API_KEY, to = process.env.REQUEST_EMAIL_TO;
  const jobs = [];

  if (webhook && /^https:\/\//i.test(webhook)) {
    const [first, ...rest] = f.name.split(' ');
    jobs.push(post(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        first_name: first, last_name: rest.join(' '), full_name: f.name,
        phone: f.phone, email: f.email,
        service_area: f.area, experience: f.experience || '', ever_had_evaluation: f.ever || '',
        preferred_manufacturer: f.maker || '', model: f.model || '', color: f.color || '',
        evaluation_last_6_months: f.evaluation || '', founders_rate: f.founders || '',
        best_way_to_reach: f.contact || '', best_time: f.time || '', language: f.language || '',
        source: f.source || 'Website', consent_to_contact: true,
        tags: ['hear-unbound', 'website-request'],
        subject, summary, submitted_at: new Date().toISOString()
      })
    }));
  }
  if (resendKey && to) {
    jobs.push(post('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + resendKey },
      body: JSON.stringify({
        from: process.env.REQUEST_EMAIL_FROM || 'Hear Unbound <onboarding@resend.dev>',
        to: to.split(',').map(s => s.trim()).filter(Boolean),
        reply_to: f.email, subject, text: summary
      })
    }));
  }
  if (!jobs.length) return res.status(503).json({ ok: false, reason: 'not-configured' });

  const results = await Promise.allSettled(jobs);
  if (results.some(r => r.status === 'fulfilled')) return res.status(200).json({ ok: true });
  return res.status(502).json({ ok: false, reason: 'delivery-failed' });
}

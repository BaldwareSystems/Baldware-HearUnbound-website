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
   request is lost. Requests are never logged.

   Abuse protection, in order: POST only; the request must come from this site's own pages
   (Origin / Sec-Fetch-Site) as JSON under 8 KB; a per-visitor rate limit; a hidden spam field
   and a minimum fill time; strict checks on every field (only known values for choices, no
   links in names); the same person within 30 minutes is not delivered twice; and a cap on
   deliveries per minute and per day. These limits live in memory, so they reset when Vercel
   starts a fresh instance: pair them with a Vercel Firewall rate limit rule on /api/request. */

const AREAS = [
  ['North of Orlando', 'North of Orlando (Altamonte Springs/Winter Park area)'],
  ['West of Orlando', 'West of Orlando (near Clermont)'],
  ['South of Orlando', 'South of Orlando (near Kissimmee)']
];
const CHOICES = {
  experience: ['Experienced hearing aid wearer', 'First time considering hearing aids'],
  ever: ['Yes', 'No'],
  maker: ['Phonak', 'Oticon', 'ReSound', 'Signia', 'Widex', 'Starkey', 'No preference'],
  model: ['Phonak Audéo EON Sphere 90', 'Oticon Reveal 1', 'Oticon Zeal 1', 'ReSound Sensia 960S',
    'Signia Pure Charge&Go MaX 7', 'Widex Allure AI 440', 'Starkey Omega AI 24', 'Not sure yet'],
  evaluation: ['Yes', 'No', 'Not sure', 'Not answered', 'Never had a hearing evaluation'],
  founders: ['Yes, apply it if still available', 'Not requested'],
  contact: ['Phone call', 'Text message', 'Email'],
  time: ['Morning (9 am to 12 pm)', 'Afternoon (12 pm to 5 pm)'],
  language: ['English', 'Spanish'],
  source: ['Website assistant (Ava)', 'Website scheduling page', 'Website scheduling page (Founders Rate pop-up)']
};
const LABELS = [
  ['area', 'Area'], ['experience', 'Hearing aid experience'], ['ever', 'Ever had a hearing evaluation'],
  ['maker', 'Preferred manufacturer'], ['model', 'Model considering'], ['color', 'Color preference'],
  ['evaluation', 'Hearing evaluation in the last 6 months'], ['founders', 'Founders Rate'],
  ['name', 'Name'], ['phone', 'Phone'], ['email', 'Email'], ['contact', 'Best way to reach me'],
  ['time', 'Best time'], ['language', 'Language used on the site'], ['source', 'Request source']
];

const MIN = 60e3, DAY = 24 * 60 * MIN;
const PER_VISITOR_10_MIN = 4, PER_VISITOR_DAY = 12, PER_MINUTE = 20, PER_DAY = 300, MAX_BYTES = 8192;
const hits = new Map();     // visitor -> request times (last 24 hours)
const seen = new Map();     // phone|email -> last delivery time
let sentTimes = [];         // delivery times (last 24 hours)

// Text clean-up: Unicode normalized; control, zero-width and direction-override characters removed.
const clean = (v, max = 120) => String(v == null ? '' : v).slice(0, max * 4).normalize('NFKC')
  .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, ' ')
  .replace(/\s+/g, ' ').trim().slice(0, max);
const header = (req, k) => { const v = req.headers[k]; return String(Array.isArray(v) ? v[0] : (v || '')); };

function visitor(req) {
  let ip = (header(req, 'x-real-ip') || header(req, 'x-forwarded-for').split(',')[0] || (req.socket && req.socket.remoteAddress) || '').trim().toLowerCase().slice(0, 64);
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);          // IPv4 written as IPv6
  if (ip.includes(':')) {                                  // IPv6: one visitor per /64 network
    const [head, tail = ''] = ip.split('::');
    const h = head ? head.split(':') : [], t = tail ? tail.split(':') : [];
    const full = ip.includes('::') ? [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t] : h;
    ip = full.slice(0, 4).map(x => x.replace(/^0+(?=.)/, '')).join(':') + '::/64';
  }
  return ip || 'unknown';
}
function overLimit(id, now) {
  if (hits.size > 10000) for (const [k, l] of hits) if (now - l[l.length - 1] > 10 * MIN) hits.delete(k);
  if (hits.size > 20000) hits.clear();
  const list = (hits.get(id) || []).filter(t => now - t < DAY);
  const recent = list.filter(t => now - t < 10 * MIN).length;
  list.push(now); hits.set(id, list);
  return recent >= PER_VISITOR_10_MIN || list.length > PER_VISITOR_DAY;
}
function sameSite(req) {
  const site = header(req, 'sec-fetch-site');
  if (site && site !== 'same-origin') return false;
  const origin = header(req, 'origin'), host = header(req, 'x-forwarded-host') || header(req, 'host');
  if (!origin || !host) return false;
  try { return new URL(origin).host === host; } catch { return false; }
}
function readBody(req) {
  try {
    const b = req.body; // Vercel parses JSON lazily and throws on malformed input
    if (b && typeof b === 'object') return b;
    if (typeof b === 'string') return JSON.parse(b);
  } catch { /* fall through */ }
  return null;
}
async function post(url, init) {
  const r = await fetch(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('status ' + r.status);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ ok: false }); }
  if (!sameSite(req)) return res.status(403).json({ ok: false });
  if (header(req, 'content-type').split(';')[0].trim().toLowerCase() !== 'application/json') return res.status(415).json({ ok: false });
  if (Number(header(req, 'content-length')) > MAX_BYTES) return res.status(413).json({ ok: false });

  const now = Date.now();
  if (overLimit(visitor(req), now)) { res.setHeader('Retry-After', '600'); return res.status(429).json({ ok: false, reason: 'too-many' }); }

  const body = readBody(req);
  if (!body || typeof body !== 'object' || Array.isArray(body)) return res.status(400).json({ ok: false });
  let size = 0;
  try { size = JSON.stringify(body).length; } catch { size = Infinity; }
  if (size > MAX_BYTES) return res.status(413).json({ ok: false });

  // Quiet spam checks: a hidden field people never fill, and forms sent faster than a person could.
  if (clean(body.hp)) return res.status(200).json({ ok: true });
  if (Number(body.t) > 0 && Number(body.t) < 1500) return res.status(200).json({ ok: true });

  const raw = body.fields && typeof body.fields === 'object' && !Array.isArray(body.fields) ? body.fields : {};
  const f = {}, problems = [];

  const areaIn = clean(raw.area), area = AREAS.find(([p]) => areaIn.startsWith(p));
  if (area) f.area = area[1]; else problems.push('area');

  // Names: letters (any language), spaces and . ' - only, starting with a letter. A name containing a link is spam.
  const nameIn = clean(raw.name, 200);
  if (/https?:|www\.|\.(com|net|org|ru|xyz|top|info|io|co)\b|@/i.test(nameIn)) return res.status(200).json({ ok: true });
  f.name = nameIn.replace(/<[^>]*>/g, ' ').replace(/[^\p{L}\p{M} .'’-]/gu, '').replace(/^[^\p{L}]+/u, '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!/\p{L}/u.test(f.name)) problems.push('name');

  const phoneIn = clean(raw.phone, 30), digits = phoneIn.replace(/\D/g, '');
  if (/^[0-9+().\s-]+$/.test(phoneIn) && (digits.length === 10 || (digits.length === 11 && digits[0] === '1'))) f.phone = phoneIn;
  else problems.push('phone');

  const email = clean(raw.email).toLowerCase();
  if (email.length <= 120 && /^[a-z0-9][a-z0-9._%+'-]{0,63}@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\.[a-z]{2,24}$/.test(email)) f.email = email;
  else problems.push('email');

  if (body.consent !== true) problems.push('consent');
  if (problems.length) return res.status(422).json({ ok: false, reason: 'invalid', fields: problems });

  // Choices: only values the site itself offers are kept; anything else is dropped.
  for (const k of Object.keys(CHOICES)) { const v = clean(raw[k], 80); if (CHOICES[k].includes(v)) f[k] = v; }
  const color = clean(raw.color, 60);
  if (/^[A-Za-z][A-Za-z :'-]{0,59}$/.test(color)) f.color = color;

  // The same person twice within 30 minutes (a double click, a retry) is delivered once.
  const who = digits.slice(-10) + '|' + f.email;
  for (const [k, t] of seen) if (now - t > 30 * MIN) seen.delete(k);
  if (seen.has(who)) return res.status(200).json({ ok: true });

  sentTimes = sentTimes.filter(t => now - t < DAY);
  if (sentTimes.filter(t => now - t < MIN).length >= PER_MINUTE || sentTimes.length >= PER_DAY) {
    res.setHeader('Retry-After', '120');
    return res.status(503).json({ ok: false, reason: 'busy' });
  }

  const lines = ['Hello Hear Unbound,', '', "I'd like to schedule a hearing evaluation appointment.", ''];
  for (const [k, label] of LABELS) if (f[k]) lines.push(label + ': ' + f[k]);
  lines.push('', 'I agree to be contacted by phone, text or email about scheduling.');
  const summary = lines.join('\n');
  const subject = 'Hearing evaluation request: ' + area[0];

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
        subject, summary, submitted_at: new Date(now).toISOString()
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
  if (results.some(r => r.status === 'fulfilled')) {
    seen.set(who, now); sentTimes.push(now);
    return res.status(200).json({ ok: true });
  }
  return res.status(502).json({ ok: false, reason: 'delivery-failed' });
}

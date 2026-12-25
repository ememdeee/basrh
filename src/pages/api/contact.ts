// Runs on the server (a Vercel Function), never in the browser, so the bot token stays private.
// Needs three environment variables: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID and TURNSTILE_SECRET_KEY.
import type { APIRoute } from 'astro';
import { quiz, limits } from '../../data/quiz';
import { email } from '../../data/site';
import { turnstileKey } from '../../data/turnstile';

export const prerender = false;

const clean = (v: unknown, max: number, lines = false) => {
  const s = typeof v === 'string' ? v.replace(lines ? /[\u0000-\u0009\u000b-\u001f\u007f]/g : /[\u0000-\u001f\u007f]+/g, ' ').trim() : '';
  return s.slice(0, max);
};
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// A light brake on repeat sending. It only counts within one running copy of the function.
const recent = new Map<string, number[]>();
const tooMany = (ip: string) => {
  const t = Date.now(), list = (recent.get(ip) || []).filter(x => t - x < 600_000);
  if (recent.size > 500) recent.clear();
  recent.set(ip, [...list, t]);
  return list.length >= 5;
};

// Asks Cloudflare whether the visitor's Turnstile token is real. Each token works once, for five minutes.
const isHuman = async (secret: string, response: string, ip?: string) => {
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(6000),
    body: JSON.stringify({ secret, response, ...(ip && { remoteip: ip }) }),
  });
  const v = await r.json() as { success?: boolean; 'error-codes'?: string[] }, codes = v['error-codes'] || [];
  if (v.success) return true;
  // These mean the setup or Cloudflare is at fault, not the visitor.
  if (codes.some(c => c.includes('secret') || c === 'internal-error')) throw new Error(codes.join());
  return false;
};

export const POST: APIRoute = async ({ request }) => {
  const json = (request.headers.get('content-type') || '').includes('application/json');
  const answer = (status: number, title: string, text: string) => json
    ? Response.json({ ok: status === 200, message: text }, { status, headers: { 'cache-control': 'no-store' } })
    // Visitors without JavaScript send a plain form and get a plain page back.
    : new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>${title}</title><body style="font:20px/1.5 system-ui;margin:12vh auto;max-width:28em;padding:0 20px"><h1>${title}</h1><p>${text}</p><p><a href="/#contact" style="color:inherit">Back to the site</a></p>`, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
  const failed = `Please email me at ${email} instead.`;

  if (Number(request.headers.get('content-length') || 0) > 20_000) return answer(413, 'That was too long', failed);
  let body: Record<string, unknown>;
  try { body = json ? await request.json() : Object.fromEntries(await request.formData()); } catch { return answer(400, 'That did not send', failed); }
  if (!body || typeof body !== 'object') return answer(400, 'That did not send', failed);

  // People never see this field, so only a bot fills it in. Say thanks and drop it.
  if (clean(body.website, 10)) return answer(200, 'Got it', 'Thanks.');

  const name = clean(body.name, limits.name), reply = clean(body.reply, limits.reply), message = clean(body.message, limits.message, true);
  const picks = quiz.map((q, i) => { const v = body[`q${i + 1}`]; return typeof v === 'string' && /^\d$/.test(v) ? q.options[+v] : undefined; });
  if (picks.some(p => !p)) return answer(400, 'One question is still open', 'Please answer all five questions.');
  if (!name) return answer(400, 'Your name is missing', 'Please add your name.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(reply) && (reply.includes("@") || reply.replace(/\D/g, "").length < 7)) return answer(400, 'I can’t reply to that', 'Please add a full email address or a WhatsApp number.');

  const token = process.env.TELEGRAM_BOT_TOKEN?.trim(), chat = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chat) { console.error('contact: TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is not set'); return answer(503, 'That did not send', failed); }
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim(), ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim();
  if (turnstileKey && !secret) { console.error('contact: TURNSTILE_SECRET_KEY is not set'); return answer(503, 'That did not send', failed); }
  if (tooMany(ip || 'unknown')) return answer(429, 'Too many tries', failed);

  if (turnstileKey) {
    const pass = clean(body['cf-turnstile-response'], 2048);
    if (!pass) return answer(400, 'The spam check did not finish', json ? 'The spam check did not finish. Please try again.' : `The spam check needs JavaScript. ${failed}`);
    try { if (!await isHuman(secret!, pass, ip)) return answer(400, 'The spam check did not pass', 'The spam check did not pass. Please try again.'); }
    catch (e) { console.error('contact: Turnstile check failed:', (e as Error).message); return answer(502, 'That did not send', failed); }
  }

  const text = [`<b>New lead from basrh.com</b>`, '', `<b>${esc(name)}</b>`, esc(reply), '', ...quiz.map((q, i) => `${q.short}: <b>${esc(picks[i]!)}</b>`), ...(message ? ['', esc(message)] : [])].join('\n');
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(9000),
      body: JSON.stringify({ chat_id: chat, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true } }),
    });
    if (r.ok) return answer(200, 'Got it', 'Your answers reached me. I’ll get back to you.');
    const why = await r.json().catch(() => ({})) as { description?: string };
    console.error('contact: Telegram said', r.status, why.description || '');
  } catch (e) { console.error('contact: could not reach Telegram:', (e as Error).name); } // the name only, because the address holds the token
  return answer(502, 'That did not send', failed);
};

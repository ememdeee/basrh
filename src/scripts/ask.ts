// The five questions and the form. Works without this file too: then every question shows at once and the browser sends it.
const form = document.querySelector<HTMLFormElement>('#ask')!;
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const steps = [...form.querySelectorAll('fieldset')], cubes = [...form.querySelectorAll('.cubes i')], last = steps.length - 1;
const back = $<HTMLButtonElement>('.back'), next = $<HTMLButtonElement>('.next'), send = $<HTMLButtonElement>('.send'), err = $('#err'), at = $('#at');
const picked = (i: number) => steps[i].querySelector<HTMLInputElement>('input:checked');
const wave = (e: Element, o = {}) => { const r = e.getBoundingClientRect(); document.dispatchEvent(new CustomEvent('boxwave', { detail: { x: r.left + r.width / 2, y: r.top + r.height / 2, ...o } })); };
let step = 0, timer = 0, busy = false;

// Cloudflare Turnstile, the check that keeps bots out. The script loads with the first answer and the box appears on the last step.
const human = document.querySelector<HTMLElement>('#human'), CF = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const ts = () => (window as any).turnstile;
let pass = '', widget = '', tick = false, broken = false, waiting: ((t: string) => void) | undefined;
const settle = (t: string) => { pass = t; waiting?.(t); waiting = undefined; };
const show = () => {
  if (!human || widget || !ts() || step !== last) return;
  human.textContent = '';
  widget = ts().render(human, {
    sitekey: human.dataset.key, theme: 'light', language: 'en', size: human.clientWidth < 300 ? 'compact' : 'flexible', 'response-field': false,
    callback: (t: string) => { tick = false; settle(t); }, 'expired-callback': () => { pass = ''; },
    'before-interactive-callback': () => { tick = true; settle(''); }, 'after-interactive-callback': () => { tick = false; },
    'error-callback': (code: string) => { console.warn('Turnstile', code); return true; },
  });
};
const load = () => {
  if (!human || document.querySelector(`script[src="${CF}"]`)) return;
  const s = document.createElement('script'); s.src = CF; s.async = true; broken = false;
  s.onload = show; s.onerror = () => { s.remove(); broken = true; settle(''); };
  document.head.append(s);
};
// The token, or an empty string if it doesn't come within 15 seconds.
const token = () => pass || tick || broken ? Promise.resolve(pass) : new Promise<string>(ok => { waiting = ok; setTimeout(() => { if (waiting === ok) settle(''); }, 15000); });

const paint = () => {
  steps.forEach((s, i) => s.classList.toggle('on', i === step));
  cubes.forEach((c, i) => c.classList.toggle('in', !!picked(i)));
  at.textContent = step < last ? `Question ${step + 1} of ${last}` : 'Last bit';
  back.disabled = step === 0; next.disabled = step === last || !picked(step);
};
const go = (n: number) => {
  clearTimeout(timer); if (n < 0 || n > last || n === step) return;
  form.style.setProperty('--from', n > step ? '40px' : '-40px'); step = n; paint();
  steps[step].querySelector('legend')!.focus({ preventScroll: true });
  if (step === last) { load(); show(); }
  // On a small screen the reader may have scrolled past the top of the question.
  const y = form.getBoundingClientRect().top, bar = $('#nav').offsetHeight + 8; if (y < bar) scrollBy({ top: y - bar, behavior: 'instant' });
};

form.noValidate = true; form.classList.add('stepped'); paint();
back.addEventListener('click', () => go(step - 1));
next.addEventListener('click', () => go(step + 1));
form.addEventListener('change', e => { if ((e.target as HTMLInputElement).type === 'radio') { load(); paint(); wave((e.target as Element).parentElement!); } });
// A tap moves on by itself. Arrow keys only change the answer; Enter or the arrow button moves on.
form.addEventListener('click', e => { const t = e.target as HTMLInputElement; if (t.type === 'radio' && (e as MouseEvent).detail > 0) { clearTimeout(timer); const s = step; timer = window.setTimeout(() => { if (s === step) go(step + 1); }, 320); } });

const fail = (text: string, field?: HTMLElement, mail = false) => {
  err.textContent = text;
  if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); }
  if (mail) {
    const d = new FormData(form), a = document.createElement('a');
    const lines = steps.slice(0, last).map((s, i) => `${s.querySelector('legend')!.textContent} ${picked(i)?.nextElementSibling?.textContent || ''}`);
    a.href = `mailto:${$('#copy').dataset.email}?subject=${encodeURIComponent('New project')}&body=${encodeURIComponent([...lines, '', d.get('message') || '', '', d.get('name')].join('\n'))}`;
    a.textContent = 'Email me the same answers'; err.append(' ', a, '.');
  }
};
form.addEventListener('input', e => { (e.target as HTMLElement).removeAttribute('aria-invalid'); err.textContent = ''; });

form.addEventListener('submit', async e => {
  e.preventDefault(); if (busy) return;
  if (step < last) { if (picked(step)) go(step + 1); return; }
  const open = steps.slice(0, last).findIndex((_, i) => !picked(i)); if (open >= 0) { go(open); return; }
  const data = Object.fromEntries(new FormData(form)) as Record<string, string>, name = form.elements.namedItem('name') as HTMLInputElement, reply = form.elements.namedItem('reply') as HTMLInputElement;
  if (!data.name.trim()) return fail('Please add your name.', name);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.reply.trim()) && (data.reply.includes('@') || data.reply.replace(/\D/g, '').length < 7)) return fail('Please add a full email address or a WhatsApp number.', reply);
  busy = true; send.textContent = 'Sending…'; send.setAttribute('aria-disabled', 'true'); err.textContent = '';
  const free = () => { busy = false; send.textContent = 'Send it'; send.removeAttribute('aria-disabled'); };
  if (human) {
    const t = await token(); if (!t) { free(); return tick ? fail('Please tick the box above, then send it.') : fail('The spam check didn’t finish. Your answers are still here.', undefined, true); }
    data['cf-turnstile-response'] = t;
  }
  let status = 0, message = '';
  try { const r = await fetch(form.action, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data), signal: AbortSignal.timeout(15000) }); status = r.status; message = (await r.json()).message; } catch {}
  free();
  if (status !== 200 && widget) { pass = ''; ts().reset(widget); } // a token works only once
  if (status === 400 && message) return fail(message);
  if (status !== 200) return fail('That didn’t send. Your answers are still here.', undefined, true);
  [0, .28, .56].forEach(wait => wave(send, { wait, big: 1.8 }));
  $('#who').textContent = data.name.trim(); $('#where').textContent = data.reply.trim();
  form.hidden = true; const done = $('#done'); done.hidden = false; done.focus({ preventScroll: true });
  const y = done.getBoundingClientRect().top, bar = $('#nav').offsetHeight + 24; if (y < bar) scrollBy({ top: y - bar, behavior: 'instant' });
});

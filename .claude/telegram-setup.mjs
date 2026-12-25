// A private page for typing the bot token from a phone. It lives only in the local server, never on Vercel.
// It answers only at /setup/<code>, where the code is in .env.setup.local, and it closes itself once Telegram works.
import fs from "node:fs"; import crypto from "node:crypto";
const CODE = ".env.setup.local", ENV = ".env.local";
let token = "", bot = null, found = [], tries = 0;
const tg = async (method, body = {}) => { try { return await (await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(9000) })).json(); } catch { return { ok: false, description: "Telegram tidak bisa dihubungi" }; } };
export const save = o => { let s = ""; try { s = fs.readFileSync(ENV, "utf8"); } catch {} for (const [k, v] of Object.entries(o)) { const l = `${k}=${v}`, re = new RegExp(`^${k}=.*$`, "m"); s = re.test(s) ? s.replace(re, () => l) : s + (s && !s.endsWith("\n") ? "\n" : "") + l + "\n"; } fs.writeFileSync(ENV, s); };
const same = (a, b) => { const h = x => crypto.createHash("sha256").update(x).digest(); return crypto.timingSafeEqual(h(a), h(b)); };

export async function setup(q, r, url, raw) {
  let code = ""; try { code = fs.readFileSync(CODE, "utf8").trim(); } catch {}
  r.setHeader("cache-control", "no-store, no-transform"); r.setHeader("referrer-policy", "no-referrer"); r.setHeader("x-robots-tag", "noindex");
  if (code.length < 20 || !same(url.pathname.slice(7), code)) { r.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("Halaman ini sudah ditutup."); return; }
  if (q.method === "GET") { r.setHeader("content-security-policy", "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'"); r.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(PAGE); return; }
  const say = o => r.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(o));
  let b = {}; try { b = JSON.parse(raw); } catch {}
  if (b.do === "token") {
    if (++tries > 20) return say({ error: "Terlalu banyak percobaan. Minta aku buka ulang halamannya di chat." });
    const t = String(b.token || "").trim(); if (!/^\d{5,}:[\w-]{30,}$/.test(t)) return say({ error: "Bentuk tokennya belum pas. Contohnya: angka, titik dua, lalu huruf acak yang panjang." });
    token = t; const m = await tg("getMe"); if (!m.ok) { token = ""; return say({ error: "Telegram menolak token ini. Salin ulang dari BotFather." }); }
    bot = m.result.username; return say({ bot });
  }
  if (!token) return say({ error: "Isi tokennya dulu.", restart: true });
  if (b.do === "find") {
    const u = await tg("getUpdates", { allowed_updates: ["message"], limit: 100 }); if (!u.ok) return say({ error: "Telegram bilang: " + u.description });
    const by = new Map(); for (const x of u.result) { const c = x.message?.chat; if (c?.type === "private") by.set(c.id, { id: String(c.id), name: [c.first_name, c.last_name].filter(Boolean).join(" "), user: c.username || "" }); }
    found = [...by.values()]; return say({ found });
  }
  if (b.do === "pick") {
    const c = found.find(x => x.id === String(b.id)); if (!c) return say({ error: "Orang itu tidak ada di daftar." });
    const s = await tg("sendMessage", { chat_id: c.id, text: "Tersambung. Isian form dari basrh.com akan masuk ke sini." }); if (!s.ok) return say({ error: "Pesan tes gagal: " + s.description });
    save({ TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: c.id }); fs.rmSync(CODE, { force: true }); token = ""; found = []; console.log("telegram: connected"); return say({ done: true, id: c.id });
  }
  say({ error: "Tidak dikenal" });
}

const PAGE = `<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sambungkan Telegram</title>
<style>*{box-sizing:border-box}body{margin:0;background:#000;color:#fff;font:18px/1.5 system-ui,sans-serif;padding:32px 20px 60px}main{max-width:520px;margin:auto}h1{font-size:34px;line-height:1.1;margin:0 0 24px}section{border:1px solid #fff;padding:20px;margin-top:-1px}section[hidden]{display:none}h2{font-size:21px;margin:0 0 8px}p{margin:0 0 14px}label{display:block;font-weight:600;margin-bottom:6px}input{width:100%;height:52px;background:#000;color:#fff;border:1px solid #fff;border-radius:0;padding:0 14px;font:16px ui-monospace,monospace}button,.b{display:flex;align-items:center;justify-content:center;width:100%;min-height:52px;margin-top:12px;border:1px solid #fff;border-radius:0;background:#fff;color:#000;font:600 17px system-ui;text-decoration:none;cursor:pointer}button.o{background:#000;color:#fff}button:disabled{opacity:.5}:focus-visible{outline:3px solid #fff;outline-offset:3px}#e{border:2px dashed #fff;padding:12px 14px;margin:20px 0 0}#e:empty{display:none}small{color:#bbb;font-size:15px}</style>
<main><h1>Sambungkan bot Telegram</h1>
<section id="a"><h2>1. Tempel token bot</h2><p>Dari @BotFather, sesudah kamu bikin bot dengan /newbot.</p><label for="t">Token</label><input id="t" type="password" autocomplete="off" autocapitalize="off" spellcheck="false"><button id="go">Cek token</button><p style="margin:14px 0 0"><small>Token disimpan di PC-mu dan tidak masuk ke chat.</small></p></section>
<section id="b" hidden><h2>2. Sapa botnya</h2><p>Buka <b id="n"></b>, tekan <b>Start</b>, lalu balik ke sini.</p><a class="b" id="o" target="_blank" rel="noopener noreferrer">Buka bot</a><button class="o" id="f">Sudah kutekan Start</button><div id="w"></div></section>
<section id="c" hidden><h2>Selesai</h2><p>Pesan tes sudah dikirim ke Telegram-mu. Halaman ini sekarang tertutup.</p><p>Chat ID kamu: <b id="i"></b><br><small>Catat angka ini. Nanti dipakai di Vercel bareng tokennya.</small></p></section>
<p id="e" role="alert"></p></main>
<script>const $=i=>document.getElementById(i),call=async(o,b)=>{$('e').textContent='';b.disabled=true;let j;try{j=await(await fetch(location.pathname,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(o)})).json()}catch{j={error:'Tidak tersambung ke PC. Coba lagi.'}}b.disabled=false;if(j.error)$('e').textContent=j.error;if(j.restart){$('a').hidden=false;$('b').hidden=true}return j};
$('go').onclick=async e=>{const j=await call({do:'token',token:$('t').value},e.target);if(j.bot){$('t').value='';$('a').hidden=true;$('b').hidden=false;$('n').textContent='@'+j.bot;$('o').href='https://t.me/'+j.bot}};
$('f').onclick=async e=>{const j=await call({do:'find'},e.target);if(!j.found)return;$('w').textContent='';if(!j.found.length){$('e').textContent='Belum ada pesan masuk. Tekan Start di bot, lalu coba lagi.';return}const p=document.createElement('p');p.style.margin='18px 0 0';p.textContent='Yang mana kamu?';$('w').append(p);for(const c of j.found){const b=document.createElement('button');b.textContent=c.name+(c.user?' (@'+c.user+')':'');b.onclick=async()=>{const k=await call({do:'pick',id:c.id},b);if(k.done){$('b').hidden=true;$('c').hidden=false;$('i').textContent=k.id}};$('w').append(b)}};
</script></html>`;

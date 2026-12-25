// Local page for the two Turnstile keys. It answers only in a browser on this PC, and it is never part of the Vercel build.
// The secret goes to .env.local (git-ignored). The site key is public and goes into src/data/turnstile.ts, so rebuild afterwards.
import fs from "node:fs"; import { save } from "./telegram-setup.mjs";
const check = async secret => { const j = await (await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ secret, response: "x" }), signal: AbortSignal.timeout(9000) })).json(); return !(j["error-codes"] || []).some(c => c.includes("secret")); };

export async function turnstile(q, r, raw) {
  const host = q.headers.host || "", here = /^(::1|127\.|::ffff:127\.)/.test(q.socket.remoteAddress || "") && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  r.setHeader("cache-control", "no-store"); r.setHeader("x-robots-tag", "noindex");
  if (!here || (q.method === "POST" && q.headers.origin !== "http://" + host)) { r.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("Buka halaman ini di PC, lewat localhost."); return; }
  if (q.method !== "POST") { r.setHeader("content-security-policy", "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'"); r.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(PAGE); return; }
  const say = o => r.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(o));
  let b = {}; try { b = JSON.parse(raw); } catch {}
  const site = String(b.site || "").trim(), secret = String(b.secret || "").trim(), ok = /^[0-3]x[\w-]{18,60}$/;
  if (!ok.test(site)) return say({ error: "Site key belum pas. Bentuknya diawali 0x4." });
  if (!ok.test(secret)) return say({ error: "Secret key belum pas. Bentuknya diawali 0x4 dan lebih panjang dari site key." });
  if (site === secret) return say({ error: "Dua kolomnya berisi key yang sama. Isi satu dengan site key, satu dengan secret key." });
  try {
    if (!await check(secret)) return say({ error: await check(site) ? "Kebalik. Yang di kolom Site key itu secret key-nya. Tukar isinya." : "Cloudflare menolak secret key ini. Salin ulang dari dashboard." });
  } catch { return say({ error: "Cloudflare tidak bisa dihubungi. Coba lagi." }); }
  save({ TURNSTILE_SECRET_KEY: secret });
  const f = "src/data/turnstile.ts"; fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace(/turnstileKey = '[^']*'/, () => `turnstileKey = '${site}'`));
  console.log("turnstile: keys saved"); say({ done: true });
}

const PAGE = `<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pasang Turnstile</title>
<style>*{box-sizing:border-box}body{margin:0;background:#000;color:#fff;font:18px/1.5 system-ui,sans-serif;padding:32px 20px 60px}main{max-width:520px;margin:auto}h1{font-size:34px;line-height:1.1;margin:0 0 24px}form,#c{border:1px solid #fff;padding:20px}[hidden]{display:none}p{margin:0 0 14px}label{display:block;font-weight:600;margin-bottom:16px}input{display:block;width:100%;height:52px;margin-top:6px;background:#000;color:#fff;border:1px solid #fff;border-radius:0;padding:0 14px;font:16px ui-monospace,monospace}button{width:100%;min-height:52px;border:1px solid #fff;border-radius:0;background:#fff;color:#000;font:600 17px system-ui;cursor:pointer}button:disabled{opacity:.5}:focus-visible{outline:3px solid #fff;outline-offset:3px}#e{border:2px dashed #fff;padding:12px 14px;margin:20px 0 0}#e:empty{display:none}small{color:#bbb;font-size:15px}</style>
<main><h1>Pasang Turnstile</h1>
<form id="f"><p>Dua key ini muncul di Cloudflare sesudah widget dibuat.</p><label>Site key<input id="a" autocomplete="off" spellcheck="false"></label><label>Secret key<input id="b" type="password" autocomplete="off" spellcheck="false"></label><button id="g">Simpan</button><p style="margin:14px 0 0"><small>Secret key disimpan di PC-mu dan tidak masuk ke chat.</small></p></form>
<div id="c" hidden><p style="margin:0">Tersimpan. Balik ke chat dan bilang “sudah”, nanti situsnya kubangun ulang.</p></div>
<p id="e" role="alert"></p></main>
<script>const $=i=>document.getElementById(i);$('f').onsubmit=async e=>{e.preventDefault();$('e').textContent='';$('g').disabled=true;let j;try{j=await(await fetch(location.pathname,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({site:$('a').value,secret:$('b').value})})).json()}catch{j={error:'Tidak tersambung ke server lokal. Coba lagi.'}}$('g').disabled=false;if(j.done){$('b').value='';$('f').hidden=true;$('c').hidden=false}else $('e').textContent=j.error};
</script></html>`;

// Local stand-in for Vercel: serves the finished build in .vercel/output and runs the same server function Vercel will run.
// node .claude/serve.mjs [port]    Reads the keys from .env.local on every request, so no restart after changing it.
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib"; import { pathToFileURL } from "node:url";
import { setup } from "./telegram-setup.mjs"; import { turnstile } from "./turnstile-setup.mjs";
process.chdir(path.join(import.meta.dirname, ".."));
const out = path.resolve(".vercel/output"), root = path.join(out, "static"), fn = path.join(out, "functions/_render.func/.vercel/output/server/entry.mjs"), port = +process.argv[2] || 4350;
const T = {".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".svg":"image/svg+xml",".webp":"image/webp",".jpg":"image/jpeg",".png":"image/png",".ico":"image/x-icon",".xml":"application/xml",".txt":"text/plain",".pdf":"application/pdf",".webmanifest":"application/manifest+json",".woff2":"font/woff2"};
const env = () => { let s = ""; try { s = fs.readFileSync(".env.local", "utf8"); } catch {} for (const k of ["TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID", "TURNSTILE_SECRET_KEY"]) { const m = s.match(new RegExp("^" + k + "=(.*)$", "m")); if (m?.[1].trim()) process.env[k] = m[1].trim().replace(/^["']|["']$/g, ""); else delete process.env[k]; } };
const read = q => new Promise((ok, no) => { const c = []; let n = 0; q.on("data", d => { n += d.length; if (n > 1e5) { no(new Error("too big")); q.destroy(); } else c.push(d); }).on("end", () => ok(Buffer.concat(c))).on("error", no); });
http.createServer(async (q, r) => {
  try {
    const url = new URL(q.url, `${q.headers["x-forwarded-proto"] || "http"}://${q.headers.host}`);
    if (/trycloudflare\.com$/.test(url.hostname)) r.setHeader("x-robots-tag", "noindex");
    if (url.pathname.startsWith("/setup/")) { await setup(q, r, url, q.method === "POST" ? await read(q) : null); return; }
    if (url.pathname === "/turnstile-setup") { await turnstile(q, r, q.method === "POST" ? await read(q) : null); return; }
    if (url.pathname.startsWith("/api/")) {
      env(); const app = (await import(pathToFileURL(fn) + "?" + fs.statSync(fn).mtimeMs)).default;
      const a = await app.fetch(new Request(url, { method: q.method, headers: q.headers, body: /GET|HEAD/.test(q.method) ? undefined : await read(q) }));
      r.writeHead(a.status, Object.fromEntries(a.headers)).end(Buffer.from(await a.arrayBuffer())); return;
    }
    let p; try { p = path.join(root, decodeURIComponent(url.pathname)); } catch { r.writeHead(400).end(); return; }
    if ((p !== root && !p.startsWith(root + path.sep)) || /[\\/]\./.test(p.slice(root.length))) { r.writeHead(404).end(); return; }
    if (p.endsWith(path.sep) || p === root) p = path.join(p, "index.html");
    fs.readFile(p, (e, d) => {
      if (e) { r.writeHead(404, {"content-type": "text/plain"}).end("Not found"); return; }
      const x = path.extname(p), h = {"content-type": T[x] || "application/octet-stream", "cache-control": url.pathname.startsWith("/_astro/") ? "public, max-age=31536000, immutable" : "no-cache, no-transform"};
      if (/html|css|js|svg|xml/.test(x) && /gzip/.test(q.headers["accept-encoding"] || "")) { d = zlib.gzipSync(d); h["content-encoding"] = "gzip"; }
      r.writeHead(200, h).end(d);
    });
  } catch (e) { console.error(e.name, e.message); if (!r.headersSent) r.writeHead(500); r.end(); }
}).listen(port, "0.0.0.0", 511, () => console.log("http://localhost:" + port));

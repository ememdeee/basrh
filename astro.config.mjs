import { defineConfig, fontProviders } from 'astro/config';
import vercel from '@astrojs/vercel';

export default defineConfig({
  site: 'https://www.basrh.com',
  // The page is still built ahead of time. Only src/pages/api/contact.ts runs on the server.
  adapter: vercel(),
  // One page: put the CSS in the HTML so the first paint needs no extra request.
  build: { inlineStylesheets: 'always' },
  compressHTML: true,
  devToolbar: { enabled: false },
  server: { host: true, port: 4350 },
  // Astro downloads both fonts at build time and serves them from this site.
  fonts: [
    { provider: fontProviders.google(), name: 'Handjet', cssVariable: '--font-box', weights: ['100 900'], styles: ['normal'], subsets: ['latin'], fallbacks: ['Arial Narrow', 'sans-serif'] },
    { provider: fontProviders.google(), name: 'Host Grotesk', cssVariable: '--font-text', weights: ['300 800'], styles: ['normal'], subsets: ['latin'], fallbacks: ['Segoe UI', 'system-ui', 'sans-serif'] },
  ],
});

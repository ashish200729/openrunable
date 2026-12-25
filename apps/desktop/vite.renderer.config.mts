import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/** Build only: the development server needs inline scripts and a websocket for hot reload. */
const contentSecurityPolicy: Plugin = {
  name: 'openrunable-content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [{
    tag: 'meta',
    injectTo: 'head-prepend',
    attrs: {
      'http-equiv': 'Content-Security-Policy',
      content: [
        "default-src 'none'",
        "script-src 'self'",
        "style-src 'self'",
        "img-src 'self' data:",
        "font-src 'self' data:",
        "base-uri 'none'",
        "form-action 'none'",
      ].join('; '),
    },
  }],
};

export default defineConfig({
  root: 'src/renderer',
  build: {
    outDir: path.resolve(process.cwd(), '.vite/renderer/main_window'),
    emptyOutDir: true
  },
  plugins: [react(), tailwindcss(), contentSecurityPolicy]
});

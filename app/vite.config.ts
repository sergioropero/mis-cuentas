import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const isDemo = process.env.VITE_DEMO === '1';
const BACKGROUND = '#1e1d25';

/** Once built, the app can only talk to Google Apps Script. */
const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self' data:",
  "manifest-src 'self'",
  "worker-src 'self'",
  "connect-src 'self' https://script.google.com https://script.googleusercontent.com",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');
const contentSecurityPolicy: Plugin = {
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', injectTo: 'head-prepend', attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY } },
  ],
};

const pwa = VitePWA({
  disable: isDemo,
  registerType: 'prompt',
  injectRegister: null,
  includeAssets: ['icon-180.png'],
  workbox: { globPatterns: ['**/*.{js,css,html,woff2,png}'], navigateFallback: 'index.html' },
  manifest: {
    name: 'Mis cuentas',
    short_name: 'Mis cuentas',
    description: 'Tus cuentas, tarjetas y gastos',
    lang: 'es-CO',
    start_url: './',
    scope: './',
    display: 'standalone',
    background_color: BACKGROUND,
    theme_color: BACKGROUND,
    icons: [
      { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  },
});

export default defineConfig({
  base: './',
  build: { outDir: isDemo ? 'dist-demo' : 'dist', target: 'safari17', assetsInlineLimit: 0 },
  plugins: [react(), ...(isDemo ? [] : [contentSecurityPolicy]), pwa],
});

import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  telemetry: false,
  // Public pages have readable HTML. Account data loads in the browser only.
  ssr: true,
  css: ['@fontsource-variable/inter/index.css', '~/assets/css/main.css'],
  vite: {
    plugins: [tailwindcss()],
    server: {
      allowedHosts: ['miracker.test'],
      fs: {
        deny: [
          '.env',
          '.env.*',
          '*.{crt,pem}',
          '**/.git/**',
          '**/private/**',
          '**/data/**',
          '**/*.db*',
          '**/*.pdf',
          '**/*_Brief.md',
          '**/*_Plan.md',
          '**/*.private.md',
          '**/client_secret*.json',
        ],
      },
    },
  },
  runtimeConfig: {
    vapidPublic: '',
    vapidPrivate: '',
    vapidSubject: '',
    reminderSecret: '',
    mirackerDbUrl: '',
    mirackerDbToken: '',
    public: { googleClientId: '' },
  },
  app: {
    head: {
      title: 'Miracker',
      htmlAttrs: { lang: 'en' },
      meta: [{ name: 'theme-color', content: '#080808' }],
      link: [
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'icon', href: '/mark.svg' },
        { rel: 'apple-touch-icon', href: '/miracker.png' },
      ],
    },
  },
  routeRules: {
    '/api/**': { headers: { 'cache-control': 'private, no-store' } },
    '/**': {
      headers: {
        'x-content-type-options': 'nosniff',
        'x-frame-options': 'DENY',
        'referrer-policy': 'strict-origin-when-cross-origin',
      },
    },
  },
})

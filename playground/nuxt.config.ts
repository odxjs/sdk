import process from 'node:process'
import { defineNuxtConfig } from 'nuxt/config'

const northwindUrl = 'https://services.odata.org/V2/Northwind/Northwind.svc'

export default defineNuxtConfig({
  // Nuxt 4 compatibility
  compatibilityDate: '2026-03-17',

  future: {
    compatibilityVersion: 4,
  },

  modules: [
    '@odxjs/nuxt',
    '@nuxt/ui',
  ],

  devtools: { enabled: true },

  ui: { fonts: false },

  css: ['~/app.css'],

  odata: {
    defaultProxyMode: 'stream',
    services: [
      {
        name: 'V2Service',
        url: 'edmx/v2.edmx',
        route: 'v2',
        icon: 'i-lucide-box',
      },
      {
        name: 'V4Service',
        url: 'edmx/v4.edmx',
        route: 'v4',
        icon: 'i-lucide-package',
        rules: [
          { type: 'allowOnlyMethods', value: ['GET'] },
        ],
      },
      ...(process.env.ODX_PLAYGROUND_NORTHWIND === '1'
        ? [
            {
              name: 'Northwind',
              url: northwindUrl,
              route: 'northwind',
              icon: 'i-lucide-globe',
            },
            {
              name: 'NorthwindDirect',
              url: northwindUrl,
              strategy: 'direct' as const,
              icon: 'i-lucide-zap',
            },
          ]
        : []),
    ],
  },
})

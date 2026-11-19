import { defineNuxtConfig } from 'nuxt/config'
import ODataModule from '../../src/module'

export default defineNuxtConfig({
  compatibilityDate: '2026-03-17',

  modules: [
    [ODataModule, {
      devtools: {
        enabled: false,
      },
      metadataFiles: {
        DestinationCatalog: 'edmx/minimal.edmx',
      },
      services: [
        {
          name: 'MinimalLocal',
          url: 'edmx/minimal.edmx',
          route: 'minimal',
        },
        {
          name: 'Sales-Order',
          url: 'edmx/minimal.edmx',
          route: 'sales-order',
        },
        {
          name: 'DestinationCatalog',
          destination: 'SAP_CATALOG',
        },
      ],
    }],
  ],
})

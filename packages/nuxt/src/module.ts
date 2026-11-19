import type { ModuleOptions, ODataProxyConfig, ODataPublicConfig } from '@odxjs/core'
import type { NitroConfig } from 'nitropack'
import { createRequire } from 'node:module'
import {
  addImportsDir,
  addServerHandler,
  createResolver,
  defineNuxtModule,
} from '@nuxt/kit'
import { createPublicODataConfig, resolveModuleConfig } from './config'
import { setupDevToolsUI } from './devtools'
import { setupTypeGeneration } from './generate'

export default defineNuxtModule<ModuleOptions>({
  meta: {
    name: '@odxjs/nuxt',
    configKey: 'odata',
    compatibility: { nuxt: '>=4.6.3 <5' },
  },
  defaults: {
    mode: 'sdk',
    basePath: '/api/odx',
    forwardAuthHeader: true,
    rejectUnauthorized: true,
    services: [],
    devtools: {
      enabled: true,
      maxLogs: 100,
      logPayloads: true,
      maxPayloadBytes: 32 * 1024,
      logStore: {
        provider: 'memory',
      },
    },
  },
  async setup(options, nuxt) {
    const resolver = createResolver(import.meta.url)

    // 1. Resolve and Validate Configuration
    const odataConfig = resolveModuleConfig(options, nuxt.options)

    // 2. Register Runtime & Public Config
    nuxt.options.runtimeConfig.odata = odataConfig as typeof nuxt.options.runtimeConfig.odata
    nuxt.options.runtimeConfig.public.odata = createPublicODataConfig(odataConfig) as typeof nuxt.options.runtimeConfig.public.odata

    // 3. Register Composables & Middleware
    addImportsDir(resolver.resolve('./runtime/composables'))
    addServerHandler({
      handler: resolver.resolve('./runtime/server-middleware'),
    })

    // 4. Integrate with Nitro
    nuxt.options.nitro.odata = odataConfig
    const nitroModules = nuxt.options.nitro.modules ??= []
    const proxyModuleId = '@odxjs/proxy/nitro'
    if (!nitroModules.includes(proxyModuleId)) {
      // Nitro resolves bare module IDs from the app, which only installs this module.
      const proxyModulePath = createRequire(import.meta.url).resolve(proxyModuleId)
      if (!nitroModules.includes(proxyModulePath))
        nitroModules.push(proxyModulePath)
    }

    // 5. Setup Type Generation
    setupTypeGeneration(nuxt, odataConfig, options.metadataFiles)

    // 6. Setup DevTools
    if (odataConfig.devtools?.enabled && nuxt.options.dev) {
      setupDevToolsUI(nuxt, resolver)
    }
  },
})

declare module '@nuxt/schema' {
  interface NuxtConfig {
    odata?: ModuleOptions
  }
  interface NuxtOptions {
    odata: ModuleOptions
    nitro: NitroConfig
  }
  interface RuntimeConfig {
    odata: ODataProxyConfig
  }
  interface PublicRuntimeConfig {
    odata: ODataPublicConfig
  }
}

declare module 'h3' {
  interface H3EventContext {
    odataConfig: ODataProxyConfig
    odataAuth?: string
  }
}

declare module 'nitropack' {
  interface NitroConfig {
    odata?: ODataProxyConfig
  }
}

# ODX.js SDK and Explorer

[![Nuxt](https://img.shields.io/badge/Nuxt-4-green.svg)](https://nuxt.com)

ODX.js brings together the ODX SDK, ODX Explorer, and ODX UI. This repository contains the SDK and Explorer. The SDK connects applications to OData services through generated TypeScript clients and a server-side proxy. Explorer lets developers inspect schemas, entity data, and proxy traffic. ODX UI builds metadata-driven application behavior on those contracts.

SDK and Explorer reference guides are in [this repository](./docs/content/en).
The shared ODX.js entry point, interactive examples, and product roadmap are
maintained in the [ODX UI documentation](https://github.com/odxjs/ui/tree/main/apps/docs).

ODX works with any standard OData V2/V4 endpoint. Additionally, it comes with first-class support for SAP systems out of the box (handling NetWeaver routing, basic auth, and automated CSRF-Token pre-fetching).

The ODX.js SDK is maintained in the ODX.js GitHub organization and uses the @odxjs npm scope.

## 📦 Packages

This repository is a monorepo managed with `pnpm`.
All five ODX product packages below are configured for public publication, but
have not yet been published. `pnpm release:check` verifies the complete publish
order with dry-run packages and defaults to the `next` dist-tag; only the
explicit publish path can mutate the registry, and `latest` additionally
requires an explicit post-prerelease promotion. The
`packages/approuter` workspace is a private SAP BTP deployment module, not a
reusable npm package.


| Package | Description |
| :--- | :--- |
| [`@odxjs/metadata`](./packages/metadata) | Loss-aware, framework-neutral XML and JSON CSDL ingestion. |
| [`@odxjs/core`](./packages/core) | Core OData types and framework-agnostic utilities. |
| [`@odxjs/proxy`](./packages/proxy) | H3-based server proxy for OData backends. |
| [`@odxjs/nuxt`](./packages/nuxt) | The main Nuxt module and client-side composables. |
| [`@odxjs/explorer`](./packages/explorer) | Standalone UI for the ODX DevTools. |

## Repository Documentation

- [`ARCHITECTURE.md`](./ARCHITECTURE.md) - package boundaries, runtime flows, generation, deployment shape, and extension points.
- [`API.md`](./API.md) - durable module, composable, proxy, hook, and internal endpoint contracts.
- [`DEPLOYMENT.md`](./DEPLOYMENT.md) - local development, SAP BTP MTA deployment, AppRouter routes, and operational checks.
- [`SECURITY.md`](./SECURITY.md) - trust boundaries, auth, headers, secrets, logging, CSRF, and review triggers.
- [`DOMAIN_MODEL.md`](./DOMAIN_MODEL.md) - stable ODX, OData, proxy, generation, and Explorer concepts.
- [`DESIGN.md`](./DESIGN.md) - Nuxt UI design system guidance for the docs site and Explorer.
- [research/](./research/) - durable ecosystem and architecture research, including the Nuxt Fiori direction.

## ✨ Features

- **Loss-Aware Metadata:** Versioned XML and JSON CSDL ingestion for semantic tooling.
- **Type-Safe SDK:** Automated TypeScript model generation from EDMX schemas using `odata2ts`.
- **Nuxt DevTools:** Integrated Traffic Monitor, Schema Explorer, and Entity Data browser.
- **Server Proxy:** Automated handling of authentication, CSRF tokens, and mock data.
- **Binary Media:** Safe default and named OData stream reads and replacements through `$value`.
- **V2 Service Operations:** Typed, protocol-correct FunctionImport calls with metadata-declared GET or POST semantics.
- **Enterprise Optimized:** Specifically built for the nuances of OData V2 and V4.
- **Flexible Mocking:** Serve local mock data based on JSON files or EDMX definitions.
- **API Reference Automation:** Automatically extracted documentation from source code via `ts-morph`.

## 🚀 Quick Start

To try the SDK before publication, follow the [local Playground setup](./DEPLOYMENT.md#local-development).
You can browse the local V2 and V4 services and inspect requests in Explorer.
The registry installation below applies once the first SDK prerelease is published.

1. Install the module:

```bash
pnpm add @odxjs/nuxt
```

2. Configure your services in `nuxt.config.ts`:

```typescript
export default defineNuxtConfig({
  modules: ['@odxjs/nuxt'],
  odata: {
    services: [
      {
        name: 'Northwind',
        url: 'https://services.odata.org/V2/Northwind/Northwind.svc',
        route: 'northwind',
        icon: 'i-lucide-globe',
      },
    ]
  }
})
```

For a server-hosted SAP BTP application, the destination can own target
resolution without exposing or duplicating its backend URL:

```typescript
export default defineNuxtConfig({
  modules: ['@odxjs/nuxt'],
  odata: {
    services: [{
      name: 'BusinessPartner',
      destination: 'S4_BUSINESS_PARTNER',
      route: 'business-partner',
    }],
  },
})
```

The proxy resolves that destination on the server. Nuxt type generation skips
remote download for destination-only services; provide generated or fixture
metadata through the application layer when compile-time models are required.

3. Use typed composables in your components:

```vue
<script setup lang="ts">
// Full type autocomplete for services and entity sets
const { data, refresh } = await useOData('Northwind').entitySet('Products').list()
</script>
```

For count-aware tables, `listPage()` returns an SSR-safe
`{ items, totalCount, continuation }` object and supports V4 `$count` as well
as V2 `$inlinecount` queries. `fetchPage()` provides the same result for
imperative reads. If a continuation is present, pass it unchanged to
`listNextPage()` or `fetchNextPage()` on the same entity set. ODX retains the
backend's exact query component but anchors it to the configured entity-set
path instead of following an absolute next-link URL.
When a tracked V4 collection returns `@odata.deltaLink` or `@deltaLink`, the same page object
exposes an opaque `delta` cursor. `listDelta()` and `fetchDelta()` retrieve
subsequent changes without trusting a backend-provided origin or resource path.

## 🛠️ Development
The workspace toolchain is Node.js 22.22.3+ or 24.15+ with pnpm 11.28.9+. The repository
pins the pnpm version used by CI through `packageManager`.


```bash
# Install dependencies
pnpm install

# Prepare for development (generates types and stubs)
pnpm run dev:prepare

# Start development server with playground
pnpm run dev

# Run the complete repository gate
pnpm run verify

# Build all publishable packages
pnpm run build

# Build the SAP BTP deployment archive
pnpm run build:deployment

# Regenerate API Reference
pnpm run docs:api
```

The API reference is automatically updated during `pnpm run docs:prepare`.

### Package verification

`pnpm run verify` is the complete repository gate. Use
`pnpm run verify:packages` when you specifically need the package-local checks
without the surrounding lint, workspace typecheck, and publication checks.

| Command | What it verifies |
| :--- | :--- |
| `pnpm run example:core` | Runs the standalone core example against local fixtures, covering EDMX version detection, entity extraction, query stringification, OData response flattening, and the low-level `$odata` helper. |
| `pnpm run example:proxy` | Starts a local fixture backend and H3 proxy, then verifies proxied OData reads and header forwarding through `@odxjs/proxy`. |
| `pnpm run examples` | Runs the core and proxy standalone examples together for a quick package isolation smoke check. |
| `pnpm run verify:packages` | Runs the package-local verify scripts for metadata, core, proxy, Nuxt, Explorer, AppRouter, and docs without replacing broad `lint`, `typecheck`, or workspace `test`. |
| `pnpm run bench:proxy` | Runs the proxy performance benchmark and reports direct, buffered proxy, streamed proxy, concurrent, and DevTools logging timing baselines. |
| `pnpm --filter @odxjs/metadata run verify` | Runs the loss-aware CSDL parser corpus, security cases, serialization, and deterministic hashing checks. |
| `pnpm --filter @odxjs/core run verify` | Runs the focused core Vitest tests and standalone fixture check through the package-local script. |
| `pnpm --filter @odxjs/proxy run verify` | Runs the proxy package Vitest suite and standalone fixture check through the package-local script. |
| `pnpm --filter @odxjs/nuxt run verify` | Runs the Nuxt package Vitest suite and minimal playground check through the package-local script. |
| `pnpm --filter @odxjs/nuxt run test:live:northwind` | Opt-in live smoke against the public Northwind V2 and V4 services; it is intentionally outside the repository gate. |
| `pnpm --filter @odxjs/explorer run verify` | Runs the Explorer package Vitest suite without the full workspace test run. |
| `pnpm --filter odx-approuter run verify` | Runs the AppRouter deployment config consistency check against `mta.yaml`. |
| `pnpm --filter docs run verify` | Runs docs metadata extraction and API reference extraction without starting the docs dev server. |

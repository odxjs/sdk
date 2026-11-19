# @odxjs/nuxt

The official Nuxt module for the ODX ecosystem. It provides type-safe OData composables, automated SDK generation, and native DevTools integration.

The initial unpublished package now requires Node 22.22.3+ or 24.15+ within
Node 22/24, matching its Nuxt Kit 4.6 toolchain. The workspace pins pnpm
11.28.9. This tooling update does not replace the framework-neutral core or
proxy runtime contracts.

The supported Nuxt host floor is 4.6.3, with Nuxt DevTools 4 selected explicitly
by the application (see its official v4 upgrade guide). The Explorer appears
under **Nuxt → ODX** as a native iframe dock. Installed packages serve the
verified client without spawning another server. In repository source hosts,
opening ODX starts its development client automatically, with status, terminal
access and explicit Retry on failure. Each host owns its allocated port and
temporary Nuxt/Vite cache, reused for restarts and removed on host close.
The v3 custom-tab integration is not retained in this unpublished release.
Disabling ODX DevTools or building production registers neither dock nor client.

Nuxt auto-imports `useOData` in application code. Nitro server routes use
explicit request-context-aware read and mutation services instead of rebuilding
proxy paths or calling an upstream origin directly:

```ts
import { createODataServerReadService } from '@odxjs/nuxt/server'

export default defineEventHandler(async (event) => {
  const catalog = createODataServerReadService(event, 'catalog')
  return catalog.entitySet('Products').fetchPage({
    $select: ['ID', 'Name'],
    $top: 30,
    $count: true,
  })
})
```

The optional `basePath` is an app-local, non-root route prefix. Module setup
normalizes trailing slashes and rejects absolute, protocol-relative, traversal,
query, fragment, backslash, whitespace, and empty-segment forms before the path
is exposed to Nitro or browser runtime configuration.
Each optional service `route` is likewise normalized to one local segment.
Unsafe aliases and case-insensitive collisions with another alias or fallback
service name fail during module setup instead of selecting the first service.

The server read service invokes unbound V4 functions directly at the configured
service root. Its entity set provides `fetchOne`, `fetchOneWithResponse`,
`fetchContainedOneWithResponse`, `fetchNavigationOneWithResponse`, `fetchList`,
`fetchPage`, `fetchNextPage`, `fetchDelta`, `fetchNavigationList`,
`fetchNavigationPage`, `fetchNavigationNextPage`, `fetchNavigationDelta`, and
typed `invokeFunction` operations. Exact entity
response variants preserve the entity and its optional ETag for conditional
follow-up mutations. All methods validate structured entity and navigation
identities. Page reads retain server-driven count, continuation, and delta
metadata; continuation and delta methods anchor the opaque query component to the same validated
request-scoped proxy path and never follow a backend-owned URL.
The request-scoped entity set advertises these additive read families through
`supportsCollectionPages`, `supportsContinuations`, `supportsDeltaLinks`,
`supportsEntityResponses`, `supportsNavigationEntityResponses`, and
`supportsContainedEntityResponses`, so shared host code can negotiate the same
capabilities during SSR without probing for individual methods.

At the service level, both the browser composable and request-scoped service
use `batchReads()` to execute independent structured
collection, entity, navigation-collection, and navigation-entity GETs inside
one request-scoped V4 `$batch`. `v2BatchReads()` owns the corresponding SAP
Gateway V2 version headers. Both APIs advertise literal capability markers,
derive every path from entity names, keys, and navigation segments, preserve
request order and per-read status, and reject response-count mismatches. A
failed sibling read remains an explicit result rather than rejecting successful
siblings.

Use the `WithResponse` variants when the host must retain an optional
representation, next ETag, response identity, location, or SAP message. The
mutation service invokes unbound V4 actions at the service root, including a
response-aware variant. Its entity-set service exposes request-scoped `create`,
`update`, `remove`, and `invoke` operations together with their response-aware
counterparts. Entity-set actions support collection, entity, and navigation
bindings. SAP Gateway V2 handlers can explicitly select `merge` or
`mergeWithResponse` for root entities and the corresponding structured
navigation methods; the service never silently substitutes MERGE for PATCH. The
same service provides structured `createNavigation`,
`updateNavigation`, and
`removeNavigation` operations, including response-aware variants, without
requiring an application endpoint to serialize parent or related keys. It also
provides binary `createMedia`, `createNavigationMedia`, `fetchMedia`, and
`updateMedia` operations without placing bytes in Nuxt's SSR payload. Creates
post an initial default stream to the validated entity set or structured
navigation collection and retain the representation, ETag, entity ID, location,
and SAP message advertised by the service. Reads and replacements address
default or named streams. All methods use the configured ODX proxy route and
the current Nitro request context rather than calling an upstream origin.
The service advertises response-aware actions and atomic action/media members;
its entity sets separately advertise create, action, delete, media, merge, and
relationship-response capabilities. These literal markers let SSR hosts stay
fail-closed while sharing capability-driven transport selection with browser
code.

`batchChangeSets()` executes ordered, independent mutation groups in one
request-scoped V4 batch. It preserves a `succeeded` result and the parsed
responses for every group, so one failed mass-action member does not erase
successful sibling outcomes. Require `supportsBatchChangeSets === true` before
using this additive contract.

SAP Gateway V2 consumers use `v2BatchChangeSets()` behind
`supportsV2BatchChangeSets === true`. It preserves the same ordered per-group
success contract while deriving every member from `ODataV2AtomicMutation` and
owning the V2 version headers. V4-only action and media members still fail
before transport.

For atomic V2 updates, the request-scoped service advertises
`supportsV2AtomicChangesets === true` and exposes `v2ChangeSet`. It accepts only
typed root and navigation updates as `MERGE`. Runtimes that additionally expose
`supportsV2AtomicNavigationMutations === true` accept structured navigation
creates as `POST` and deletes as `DELETE` in the same changeset. Every path is
derived from structured keys, and SAP Gateway V2 version headers remain owned
by ODX. Runtimes advertising `supportsV2AtomicNavigationReferences === true`
also accept direct relationship link and unlink members through V2 `$links`;
link bodies use the canonical `{ "uri": "Set(key)" }` representation. Unsupported
or multi-segment reference shapes fail before request-scoped proxy transport.
The independent `supportsV2AtomicActionChangesets === true` capability admits
explicit POST FunctionImports in the same changeset. Their validated import
names, typed URI parameters, member headers, and empty bodies reuse the direct
V2 invocation contract; GET imports and V4 action shapes fail closed.

```ts
const catalog = createODataServerMutationService(event, 'catalog')
const documents = catalog.entitySet('Documents')
const created = await documents.createMedia(bytes, {
  contentType: 'application/pdf',
  slug: 'manual.pdf',
})
```

For an OData V2 service operation, invoke the metadata-declared FunctionImport
on the request-scoped mutation service. Parameters remain typed structured data;
ODX serializes them as V2 URI literals at the service root and sends no JSON body:

```ts
const legacy = createODataServerMutationService(event, 'legacyCatalog')
const approved = await legacy.invokeFunctionImportWithResponse('ApproveProduct', {
  method: 'POST',
  parameters: {
    ID: { type: 'Edm.Int32', value: 1 },
    Reason: { type: 'Edm.String', value: 'reviewed' },
  },
}, { signal })
```

The additive `supportsV2FunctionImportResponses` capability preserves an
optional representation, ETag, Location, and SAP message. Hosts that only need
the response body can retain `invokeFunctionImport`; older implementations stay
structurally compatible. The baseline `supportsV2FunctionImports` capability and the same fail-closed
name, method, primitive-type, and value validation as the browser service prevent
Nitro handlers from constructing a parallel service-operation URL.

## Installation

```bash
pnpm add @odxjs/nuxt
```

## Reactive And Imperative Reads

Use `entitySet.list()` during component or page setup when Nuxt `AsyncData`
and SSR integration are desired. Use `entitySet.fetchList()` for later
controller events or other imperative effects:

```ts
const products = await useOData('Northwind').entitySet('Products').fetchList({ $top: 20 }, { signal })
```

Use the page variants when a List Report needs the backend count. The explicit
object shape remains intact in Nuxt SSR payloads:

```ts
const { data: page } = await useOData('Northwind')
  .entitySet('Products')
  .listPage({ $inlinecount: 'allpages', $top: 20 })

// page.value?.items, page.value?.totalCount, page.value?.continuation, and page.value?.delta
```

`fetchPage()` is the imperative equivalent. OData V4 services use
`{ $count: true }` instead of `$inlinecount`.
When the backend returns a V2 `__next` or V4 `@odata.nextLink`, continue on the
same entity set without exposing or following the backend URL:

```ts
const first = await useOData('Northwind').entitySet('Products').fetchPage({ $top: 20 })
const second = first.continuation
  ? await useOData('Northwind').entitySet('Products').fetchNextPage(first.continuation)
  : undefined
```

The continuation is an opaque, exactly preserved query component. ODX anchors
it to the caller-owned entity-set path; applications must not parse, edit, or
construct continuation tokens themselves. This protects the typed client
boundary. A direct service URL may include routing parameters such as
`sap-client`; resource paths are inserted before that query, and continuations
retain it ahead of their opaque query component. A raw proxy response remains the backend wire representation and can
still contain an absolute next-link URL.
`entitySet.supportsCollectionPages === true` is the explicit runtime signal
for this additive capability; the original `ODataEntitySet` structural
contract remains unchanged.
`supportsContinuations === true` identifies the separate continuation
capability. Generated Nuxt service declarations use `ODataRuntimeService`,
which combines the additive merge, response, count, and continuation contracts;
the base `ODataService` contract remains valid for existing implementations.
The same capability covers related collections through
`listNavigationPage()`, `fetchNavigationPage()`,
`listNavigationNextPage()`, and `fetchNavigationNextPage()`. ODX anchors those
tokens to the validated parent key and navigation path.
When a V4 service returns `@odata.deltaLink` or `@deltaLink`, the page exposes only its
validated query component as `delta`.
Pass it unchanged to `listDelta()` or `fetchDelta()`; related collections use
`listNavigationDelta()` or `fetchNavigationDelta()`. The
`supportsDeltaLinks === true` marker advertises this additive contract. Delta
payload items retain change and removal annotations so the consumer can apply
them to its existing collection state.
`supportsNavigationRootReferences === true` separately advertises
`createNavigationRootReference(source, path)`. It returns the validated
service-relative `$root/...` identity of that exact related collection for
query expressions; it performs no request and never exposes a service origin.

Use `fetchOne()` for imperative key reads outside Nuxt `AsyncData` setup:

```ts
const product = await useOData('Northwind')
  .entitySet('Products')
  .fetchOne({ ID: 1, Locale: 'en' }, { $select: ['ID', 'Name'] }, { signal })
```

When the next mutation must be conditional, use the explicit response read.
It returns the flattened entity plus only its ETag concurrency validator;
arbitrary response headers remain private:

```ts
const { data: product, etag } = await useOData('Northwind')
  .entitySet('Products')
  .fetchOneWithResponse(1, { $select: ['ID', 'Name'] }, { signal })

const updated = await useOData('Northwind').entitySet('Products').updateWithResponse(
  product.ID,
  { Name: 'Updated' },
  { headers: etag ? { 'If-Match': etag } : undefined },
)

// updated.etag is the next validator; updated.data is absent after a valid 204.
```

The HTTP `ETag` header takes precedence. OData V4 `@odata.etag` and V2
`__metadata.etag` are used only as compatibility fallbacks when the header is
absent. Existing `get()` and `fetchOne()` remain body-only.
`entitySet.supportsEntityResponses === true` is the explicit runtime
read capability signal. `supportsOptimisticConcurrency === true` identifies
the separate conditional-mutation response capability, without widening the
existing structural service contracts.
For a related entity, `fetchNavigationOneWithResponse({ source,
navigationPath, targetKey?, query? }, options?)` preserves the same flattened
entity and ETag contract. Omit `targetKey` for a single-valued navigation or
provide it for one member of a related collection. Runtime clients advertise
this additive API with `supportsNavigationEntityResponses === true`.
For an exact contained entity address, use
`fetchContainedOneWithResponse(source, query?, options?)`. The source keeps the
root key and every containment segment structured; collection-valued segments
carry a child key while to-one segments omit the key predicate from the
canonical resource path. Runtime clients expose this read only with
`supportsContainedEntityResponses === true`.
On SSR, response-aware methods retain Nitro's active request context while
using the raw response path, so relative proxy calls preserve both request
scoping and response validators.
The same capability exposes `updateNavigationWithResponse` for a keyed
collection child or a single-valued related entity, preserving its optional
representation and next ETag.
Response-aware create, PATCH, MERGE, DELETE, and action methods also retain the legacy
SAP Gateway `sap-message` header as `sapMessage`; semantic consumers remain
responsible for parsing its JSON message shape.

Use `invokeWithResponse` on the service or an entity set when an action's
optional representation, response ETag, SAP feedback, or advertised `Location`
is significant. A location can survive a bodyless response; the application
owns any follow-up request and must not treat its presence as proof of completion.
Unbound, collection-, entity-, and navigation-bound addressing stays identical
to `invoke`; the existing body-only method remains source-compatible.

Use `removeWithResponse` or `removeNavigationWithResponse` when a DELETE's
optional body, response ETag, or SAP feedback is significant. Runtime entity
sets advertise this with `supportsDeleteResponses === true`; `remove` and
`removeNavigation` remain the source-compatible body-only paths.

For creates that request a minimal response, retain the advertised entity
identity and validator explicitly:

```ts
const created = await useOData('Northwind').entitySet('Products').createWithResponse(
  { Name: 'Created' },
  { headers: { Prefer: 'return=minimal' } },
)

// created.data may be absent; entityId, location, and etag are optional.
```

Runtime entity sets expose `supportsCreateResponses === true`. The existing
`create()` method remains the body-only convenience path.
`createNavigationWithResponse(source, path, body, options)` provides the same
response contract for a related collection below a root or contained parent.
The request-scoped Nitro mutation service exposes the same structured
navigation create, update, and delete families. They retain the current Nitro
request context while deriving collection, to-one, and keyed to-many targets
from the parent source, navigation path, and optional related key.

For SAP Gateway OData V2 services that require the legacy update verb, use
`merge()` or `mergeWithResponse()` explicitly. PATCH remains the default
`update()` behavior; ODX never changes the verb implicitly. Runtime entity sets
advertise this separate capability with `supportsMerge === true`. ODX Core
serializes MERGE record bodies explicitly as JSON so the same payload reaches
browser proxy, direct Node, and Fetch-compatible transports.
For a related entity, negotiate `supportsNavigationMerge === true` and call
`mergeNavigation()` or `mergeNavigationWithResponse()` with a structured
parent source, navigation path, and optional target key. The response-aware
variant retains the next ETag; neither method changes the existing PATCH
navigation contract.

Read or replace a media entity's default stream, or a named `Edm.Stream`
property, without constructing a `$value` URL:

```ts
const files = useOData('Documents').entitySet('Files')
const current = await files.fetchMedia(42)
const preview = await files.fetchMedia(42, { streamProperty: 'Preview' })

const created = await files.createMedia(pdfBytes, {
  contentType: 'application/pdf',
  slug: 'manual.pdf',
})

const contained = await files.createNavigationMedia(
  { ID: 42, IsActiveEntity: false },
  ['Attachments'],
  pdfBytes,
  {
    contentType: 'application/pdf',
    slug: 'manual.pdf',
  },
)

await files.updateMedia(42, preview.data, {
  contentType: preview.contentType ?? 'application/octet-stream',
  headers: current.etag ? { 'If-Match': current.etag } : undefined,
})

const attachment = {
  kind: 'contained-entity' as const,
  rootKey: { ID: 42, IsActiveEntity: false },
  path: [{ navigationPath: ['Attachments'], key: 7 }],
}
await files.updateMedia(attachment, replacementBytes, {
  contentType: 'application/pdf',
  streamProperty: 'Content',
})
```

These methods are imperative because binary payloads should not enter Nuxt's
JSON SSR payload. `fetchMedia` returns an `ArrayBuffer` and optional
`contentType`, `contentDisposition`, and `etag` response metadata.
`updateMedia` uses `PUT`, requires an explicit valid media type, and returns a
replacement ETag plus allowlisted SAP Gateway feedback when present. Media
creates preserve the same optional `sapMessage` field alongside their
representation and ETag, plus `entityId` and `location` when advertised by the
service. These identity fields remain available even for a valid bodyless
create. Named stream properties remain validated
identifier segments. Root keys and structured contained-entity sources share
the same path-safe media contract; callers never concatenate containment or
`$value` paths. Runtime entity sets advertise this additive contract with
`supportsMediaStreams === true`; contained callers additionally require
`supportsContainedNavigationSources === true`.

`createMedia` uses `POST` on the validated entity collection, requests the
created representation, and returns it with the response ETag when supplied by
the service. Its optional `slug` becomes the OData `Slug` header after rejecting
empty values and header injection. Caller headers cannot override the validated
`Content-Type`, `Prefer`, or `Slug` values.

`createNavigationMedia` applies the same binary, header, representation, and
ETag contract to a validated collection-valued navigation below a root or
contained parent. The caller supplies a structured parent source plus explicit
navigation segments; ODX does not infer containment or collection cardinality
from CSDL.

ODX does not infer stream properties from metadata or provide attachment UI.
Browser applications should use the Nuxt proxy so authenticated requests and
SAP CSRF handling stay server-side; higher layers own file selection,
progress, preview, and renderer semantics.

Read a related collection without constructing an OData resource path in the
consumer:

```ts
const relatedProducts = await useOData('Northwind')
  .entitySet('Products')
  .fetchNavigationList(1, 'Category/RelatedProducts', { $top: 20 }, { signal })
```

During page setup, use `listNavigation<TResult>()` for typed Nuxt AsyncData and
SSR integration. The explicit result type models the related entity rather
than incorrectly reusing the parent entity-set type:

```ts
const { data: relatedProducts } = await useOData('Northwind')
  .entitySet('Categories')
  .listNavigation<Product>(1, ['Products'], { $top: 20 })
```

Contained rows use the same API with a structured source:

```ts
const item = {
  kind: 'contained-entity' as const,
  rootKey: 1,
  path: [{ navigationPath: ['Items'], key: 2 }],
}

const tags = await useOData('Northwind')
  .entitySet('Products')
  .fetchNavigationList(item, ['Tags'])
```

`entitySet.supportsContainedNavigationSources === true` is the explicit
runtime compatibility signal for structured sources such as nested contained
rows. Libraries integrating with ODX should require this marker instead of
inferring support from the presence of `fetchNavigationList`: older releases
exposed the same method name but interpreted its first argument only as an
entity key.

Create, update, and remove also accept request options for cancellation and
concurrency headers. Contained collection members retain their exact parent path;
`removeNavigation` deletes the addressed entity and is not a `$ref` unlink:

```ts
await useOData('Northwind')
  .entitySet('Products')
  .removeNavigation(1, ['Items'], { ItemID: 42 }, {
    headers: { 'If-Match': etag },
  })
```

Use the separate relationship methods when the target entity already exists.
They preserve entity-set names and keys as structured values until ODX creates
the service-relative reference. `unlinkNavigation` removes only the relationship:

```ts
const categories = useOData('Northwind').entitySet('Products')
await categories.linkNavigation(1, ['Categories'], 'Categories', 7)
await categories.unlinkNavigation(1, ['Categories'], 7)

const linked = await categories.linkNavigationWithResponse(
  1,
  ['Categories'],
  'Categories',
  7,
  { headers: { 'If-Match': etag } },
)

const unlinked = await categories.unlinkNavigationWithResponse(
  1,
  ['Categories'],
  7,
  { headers: { 'If-Match': linked.etag ?? '*' } },
)
```

For an explicitly compiled OData V2 service, select the separately advertised
`supportsV2NavigationReferences` contract. These methods use `$links` and the
V2 `uri` body rather than V4 `$ref` syntax:

```ts
if (categories.supportsV2NavigationReferences === true) {
  const linked = await categories.linkNavigationV2WithResponse(
    1,
    ['Categories'],
    'Categories',
    7,
    { headers: { 'If-Match': etag } },
  )
  await categories.unlinkNavigationV2(
    1,
    ['Categories'],
    7,
    { headers: { 'If-Match': linked.etag ?? '*' } },
  )
}
```

Runtime entity sets advertise this contract with
`supportsNavigationReferences === true`. Metadata-aware integrations should
require both that marker and a proven non-contained navigation before exposing
relationship editing. Response-aware relationship writes retain an optional
representation, ETag, and `sap-message` as `sapMessage`; clients advertise
them separately through `supportsNavigationReferenceResponses === true` on
the universal client. The request-scoped Nitro mutation service exposes the
same payload-only and response-aware relationship operations without leaking
the configured upstream origin into an application endpoint.
The browser and request-scoped clients expose the same explicit V2 methods;
multi-segment V2 relationship paths fail before proxy transport.

`changeSet()` accepts root `create`, `update`, and `delete` members,
service-, collection-, and entity-bound `action` members,
`create-navigation`, `update-navigation`, `delete-navigation`,
`link-navigation`, and `unlink-navigation` mutations in addition to top-level
updates. A binary `update-media` member derives an entity or named-stream
`$value` target from structured inputs, so it can be paired with a root update
for atomic stream, file-name, and media-type changes without concatenating a
resource path. The service advertises this additive binary contract through
`supportsAtomicMediaChangesets === true`.

The action-member extension is advertised separately through
`supportsAtomicActionChangesets === true`, allowing integrations to stay
fail-closed with older ODX runtimes.

`batchChangeSets()` sends ordered mutation groups as separate changesets inside
one batch and returns a `succeeded` result per group, preserving partial success.
Use `supportsBatchChangeSets === true` before depending on this newer contract.
For SAP Gateway V2, `v2BatchChangeSets()` exposes the same independent-group
result contract behind `supportsV2BatchChangeSets === true`, using only bounded
V2 mutation members and V2 protocol headers.

Both browser and request-scoped mutation transports correlate successful
changeset results with the sent MIME `Content-ID` values. Returned data and
ETags follow request order even if a service reorders the response parts.
Each response retains its optional `contentId` outside the HTTP headers.
Mixed missing/present IDs, duplicate or foreign IDs, and mismatched successful
result counts reject rather than assigning a result to the wrong operation.
Entirely ID-less legacy groups keep wire order for compatibility, so that
fallback cannot verify identity correlation. Failed independent groups keep
their existing outcome contract; malformed responses never trigger an automatic
write replay.

For SAP Gateway V2, `v2ChangeSet()` atomically combines root updates and
structured navigation updates, creates, or deletes. Updates use `MERGE`, creates
use `POST`, deletes use `DELETE`, and every member retains its own headers.
Require `supportsV2AtomicChangesets === true` for the update contract and
`supportsV2AtomicNavigationMutations === true` before sending create or delete
members. Require `supportsV2AtomicNavigationReferences === true` before sending
direct `link-navigation` or `unlink-navigation` members; ODX serializes these
through V2 `$links` rather than V4 `$ref`. Require
`supportsV2AtomicActionChangesets === true` before adding a `function-import`
member with an explicit POST invocation. Unsupported V2 mutation kinds and GET
imports are not converted to V4 `PATCH` or split into separate writes.
Require `supportsV2AtomicRootMutations === true` before adding root `create` or
`delete` members. They serialize as `POST EntitySet` and
`DELETE EntitySet(key)` while preserving member headers such as `If-Match`.
Invoke qualified actions at the
service, collection, entity, or navigation binding path. Keyed contained
entities use the same structured source as navigation reads and mutations, so
callers never concatenate executable resource paths:

```ts
await useOData('Northwind').entitySet('Products').update(
  1,
  { Name: 'Updated' },
  { signal, headers: { 'If-Match': etag } },
)

await useOData('Northwind').entitySet('Products').invoke(
  'Northwind.ArchiveProduct',
  { key: 1, parameters: { Reason: 'obsolete' } },
  { signal },
)

await useOData('Northwind').entitySet('Products').invoke(
  'Northwind.SetPriority',
  { key: 1, parameters: { Priority: 'Urgent' } },
)

await useOData('Northwind').entitySet('Products').invoke(
  'Northwind.RepriceItem',
  {
    key: {
      kind: 'contained-entity',
      rootKey: 1,
      path: [{ navigationPath: ['Items'], key: 42 }],
    },
    parameters: { Percent: 5 },
  },
)

const defaults = await useOData('Northwind').entitySet('Products').invokeFunction(
  'Northwind.GetProductDefaults',
  { parameters: { Locale: { type: 'Edm.String', value: 'en-US' } } },
  { signal },
)

const approved = await useOData('Northwind').invokeFunctionImport(
  'ApproveProduct',
  {
    method: 'POST',
    parameters: {
      ID: { type: 'Edm.Int32', value: 1 },
      Reason: { type: 'Edm.String', value: 'reviewed' },
    },
  },
  { signal },
)
```

OData enumeration parameters use their declared member-name representation in
the JSON action body (`"Urgent"` above). ODX preserves that string exactly and
does not replace it with the member's underlying integer value; metadata-aware
callers remain responsible for validating the member against the EnumType.

Structured action parameters remain nested JSON objects with exact property
names and explicit `null` values. ODX does not flatten or stringify them;
metadata-aware callers remain responsible for validating the complex contract.

Typed V4 `invokeFunction` integer arguments are checked against their EDM ranges
before any client or server request. For example, `Edm.Byte` rejects `256`, and
`Edm.Int64` rejects fractional strings or unsafe JavaScript numbers. Pass
`"9223372036854775807"` as a string to retain the exact Int64 maximum. The same
checks apply to service-root, collection-, entity-, and navigation-bound calls;
optional omission and nullable `null` retain their existing transport contract.

OData V2 FunctionImports are service-root operations rather than V4 bound
actions. `invokeFunctionImport` therefore requires the metadata-declared HTTP
method and serializes its typed primitive parameters as V2 URI query literals,
including for `POST`; it never sends them as a JSON action body. Invalid names,
types, and values fail before a request is made.
When `supportsV2FunctionImportResponses === true`, use
`invokeFunctionImportWithResponse` with the same invocation to retain an
optional body, ETag, Location, and SAP message without issuing a follow-up read.

## Explorer delivery

The installed module serves its prebuilt Explorer on the host origin in
development, including under an application base such as `/console/`. It does
not install the Explorer layer, Nuxt UI or graph libraries as server runtime
dependencies, or start a separate UI server. Static icons are included in the
client. Existing operational API authentication remains owned by the host.
Ordinary production builds do not mount this developer UI. The standalone
Explorer layer is a separate deliberate operations surface.

Package builds require a matching Explorer build first:

```bash
pnpm --filter @odxjs/explorer build
pnpm --filter @odxjs/nuxt build
```

The build checks the Explorer source, workspace lockfile and coordinated
package version before copying its emitted client. The client manifest records
its build identity and exact file hashes. Missing or incompatible installed
assets produce a bounded 503 diagnostic; they do not crash the host server or
start a contributor process. Source-checkout contributor serving is separate
and will adopt the DevTools v4 process lifecycle in the next migration slice.

After building the packages, run the outside-workspace installed-consumer
proof separately from ordinary unit tests:

```bash
pnpm --filter @odxjs/nuxt exec playwright-core install chromium
pnpm --filter @odxjs/nuxt test:explorer-consumer
```

It packs local artifacts without publication, installs an owned temporary host,
checks the installed dependency graph and client hashes, and exercises actual
browser navigation and data reads under `/console/`, including a deep-path
reload. It also checks production asset exclusion and the developer route's
404 response. It rebuilds metadata/core/proxy/Nuxt serially before packing and
records source and output fingerprints. Its fixture pins the current
Vue/H3/PG/TypeScript baseline so a delivery
check does not silently become an unrelated dependency upgrade. Evidence is
written to `.artifacts/explorer-installed-consumer/`; a command argument can
select another evidence directory. Temporary hosts are shut down and removed.

## Verification

From the repository root:

```bash
pnpm --filter @odxjs/nuxt run verify
```

This runs the Nuxt package generation/module e2e tests, then prepares the
minimal Nuxt playground and verifies the generated ODX service registry types
plus typed composable usage in the playground app.

The normal package suite includes a checked-in Northwind V2 compatibility
fixture. It verifies generated service typing, bounded query forwarding, JSON
content negotiation, V2 envelope normalization, and SSR-safe inline count
projection without network access.

The public Northwind service smoke is intentionally separate from `verify`:

```bash
pnpm --filter @odxjs/nuxt run test:live:northwind
```

It fetches the V2 and V4 service metadata and performs equivalent bounded,
filtered Categories reads through the Nuxt server proxy. The assertion proves
that both response envelopes normalize to the same canonical sample entity.
The command is an opt-in observation of a public, read-only demo service; it is
not a CI gate or evidence of SAP/BTP/Fiori compatibility.

For full documentation, getting started guides, and module configuration, see
the root documentation in this repository.

## Service Names And Generated Types

Generated registry declarations preserve the configured service name as the
registry key. Service names that are valid TypeScript identifiers can be used
with dot notation, for example `useOData().V2Service`. For names that are not
valid identifiers, use bracket or functional access instead, for example
`useOData()['Sales-Order']` or `useOData('Sales-Order')`.

Service names are also used as generated directories and metadata cache files,
so they must be portable filename segments. Relative dot segments (`.` and
`..`), path separators, control or platform-invalid filename characters,
trailing dots or spaces, and Windows-reserved device names are rejected.

Registry generation parses each metadata file through `@odxjs/metadata`
and projects entity sets through the core CSDL adapter before invoking the SDK
generator. Malformed metadata fails preparation with source-aware diagnostics
instead of producing a silently incomplete registry.

For a repeatable build, set `odata.metadataFiles` to a map of resolved service
names to local EDMX files. For example, use
`metadataFiles: { catalog: 'metadata/catalog.edmx' }` alongside a service named
`catalog` with a runtime URL or SAP BTP destination. Paths resolve from the Nuxt
project root. Pinned files take precedence over URL downloads for SDK generation.
If a file is missing or invalid, preparation fails. Runtime data requests and
Explorer metadata refresh continue to use the configured service.

When no file is configured, preparation for a service with a remote URL
downloads its metadata. If a download fails,
the module warns and reuses the service's temporary metadata cache, or its
persistent `.odx/cache` copy when the temporary cache is absent. Cached metadata
still passes through the same CSDL validation before SDK generation. Without
either cache, preparation rejects with the service name and original failure
as the error cause; a typecheck or build must not succeed with that service
silently omitted. Restore service access and rerun preparation. Cached metadata
is an offline fallback, not evidence that the remote service is currently
available or that its schema has not changed.

Metadata requests append `/$metadata` to the service URL path while retaining
configured query parameters. For example, `/odata?sap-client=100` requests
`/odata/$metadata?sap-client=100`. Encoded path/query values remain encoded,
and URL fragments are omitted from the request. HTTP(S) scheme matching is
case-insensitive across SDK preparation, runtime metadata refresh, proxy target
selection, and direct composable URLs.

Each build-time HTTP(S) metadata download owns a fresh connection. SDK
generation can block processing of a pooled socket's idle close before the
next service is prepared, so downloads deliberately do not reuse the global
connection pool. This adds a connection handshake per download but no automatic
retry. TLS validation, request timeouts and validated cache fallback are
unchanged; application-runtime OData pooling is not affected.

Remote metadata URLs must be exact absolute HTTP(S) URLs without URL userinfo,
backslashes, surrounding whitespace, or control characters. Direct-service
URLs use the same validation before they enter public runtime config and also
reject fragments. Supply authentication through `auth` or host transport
configuration, never by embedding credentials in a URL.

SDK metadata downloads merge configured global and service headers
case-insensitively, with service values taking precedence. The existing
`service.auth || global auth` selection is unchanged: computed Basic or Bearer
authorization overrides a custom Authorization header. Without computed auth,
an explicitly configured Authorization header is retained. Metadata `Accept`
is always `application/xml, text/xml, */*`, regardless of a data-request default.
Host, framing, connection, proxy and compression-negotiation headers are managed
by the download transport and are not forwarded from configuration; headers
nominated by `Connection` are excluded too. Keep API keys and other credentials
in private server configuration, not public runtime config. This does not add
build-time Destination resolution or change BTP authentication.

Nuxt configuration preserves omitted service `auth`, including for services
discovered from environment URLs. Metadata requests can therefore use global
credentials when no service profile is configured. An explicit service `auth`
object (even `{}`), a binding auth override or nonempty service environment
credentials selects the service profile instead. Missing fields in that profile
are not filled from global credentials: for example, a service username does
not borrow a global password. This is metadata authentication, not a change to
direct-browser authentication or Destination credential resolution.

Downloaded metadata is validated before either cache copy is replaced. An HTTP
success containing malformed CSDL fails preparation and preserves the last
valid cache; it does not silently switch to the old schema. Cache-write errors
also fail preparation instead of being reported as transport fallback. After
a later transport outage, the preserved cache can still support offline
preparation. This does not validate server availability or freshness.

SDK preparation accepts a parsed `Edmx` root in the OData V2 or V4 EDMX
namespace, independent of its XML prefix. Well-formed HTML or foreign XML is
not valid SDK metadata and cannot replace existing metadata caches. The same
envelope check applies to selected offline caches and local metadata inputs.
This is not a full vocabulary-reference or service-semantics validator.

A response that aborts or closes before the HTTP message is complete rejects
the metadata download, as does a response-stream error. A partial body is never
returned as a successful download or stored as a new cache. The existing
validated cache fallback applies to these transport failures; without a cache,
preparation fails. A normally completed HTTP response still requires valid CSDL.

UTF-8 metadata is decoded across response chunks, so a network boundary inside
a multibyte character does not corrupt labels or other metadata text. This
applies before CSDL validation, cache writes and SDK generation.

SDK reuse is separate from the EDMX offline cache. A generated service model
is reused only when its metadata content, installed `odata2ts` version and
generation-cache format match, and the recorded model file still has its
expected content hash. Changed metadata, missing or damaged models, and legacy
output without a valid `.odx-generation.json` stamp trigger regeneration.
Generation runs in a new temporary directory first; generator failure leaves
the previous published model and registry intact and still fails preparation.
Successful generation updates the service output and records the current model
filename, including namespace changes, before publishing the new registry.
Unrelated or obsolete files are not recursively deleted. Generated model files
are generator-owned and should not be edited by hand. This is not an atomic
filesystem transaction; write errors still fail preparation. Runtime Explorer
metadata refresh does not invoke this build-time workflow.

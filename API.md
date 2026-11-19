# API

This file summarizes the durable public and internal contracts. Detailed user
guides and generated type reference live in `docs/content`.

## Metadata Package

`@odxjs/metadata` is the experimental framework-neutral CSDL ingestion
boundary. Its primary functions are:

- `parseCsdl(input, options)` for XML/JSON format detection
- `parseCsdlXml(source, options)` and `parseCsdlJson(source, options)` for explicit representations
- `walkCsdlNodes`, `findCsdlNode`, and representation-specific lookup helpers
- `resolveCsdlNullable` for the distinct XML and JSON defaults
- `serializeCsdlDocument` and `canonicalizeCsdlDocument`
- `hashCsdlSource`, `hashCsdlDocument`, and `createCsdlArtifact`

A successful parse returns a versioned `CsdlDocument`; a failed parse returns
`document: null` with structured diagnostics. Unknown OData versions remain
`unknown`. Raw input is opt-in, and parsed JSON object input reports that token
locations, duplicate keys, and original numeric lexemes are unavailable.

`documentHash` identifies the versioned canonical document. `sourceHash`
identifies supplied UTF-8 string data or exact `Uint8Array` bytes. Neither is a
standards-defined CSDL signature. See `packages/metadata/README.md` for current
conformance limits and non-goals.

## Core Package

`@odxjs/core` exposes framework-neutral OData request utilities.
`createODataClient` retains the typed fetch client's generic parsed and raw
response methods. HTTP failures reject without automatic console logging;
explicit host error hooks remain available and own any redaction or reporting.
`formatODataKey`, `createODataEntityPath`, `createODataEntityReference`,
`createODataNavigationRootReference`, `formatODataNavigationPath`, and
`joinODataPath` provide validated, transport-neutral OData resource-path and
relationship-reference construction. The navigation-root helper identifies an
exact related collection below a structured entity or containment source
without duplicating key serialization in higher layers.
Path joins insert new resource segments before an existing query or fragment
and preserve that suffix exactly.
`validateODataIdentifier` and `validateODataQualifiedName` reject
path-altering entity, key-field, navigation, and action names before transport.
`serializeODataChangeSet(requests, options?)` creates one OData V4 multipart
batch containing an atomic changeset. Each non-GET operation retains its
service-relative path, JSON body, headers, and unique Content-ID. Unsafe
absolute paths, raw backslashes, empty or traversing path segments, malformed
percent encoding, fragments, control characters, empty sets, and invalid or
duplicate MIME boundaries fail before transport. The read-batch serializer
applies the same service-relative path boundary.

`serializeODataBatchChangeSets(changeSets, options?)` emits multiple independent
changesets in one batch with unique boundaries and Content-IDs. Its paired
`parseODataBatchChangeSetsResponse(body, contentType)` preserves one immutable
result per changeset, including non-2xx outcomes, so one rejected group does not
erase successful sibling groups.

`parseODataChangeSetResponse(body, contentType)` validates nested multipart or
single-error batch responses and returns immutable per-operation status,
headers, and parsed body values. Any non-2xx member throws
`ODataChangeSetError` with the complete parsed response set; an outer HTTP 200
alone is never interpreted as mutation success.

All batch response parsers recognize line-delimited MIME framing, preserve
boundary text inside payload values, and ignore preamble/epilogue as specified
by [RFC 2046 section 5.1.1](https://www.rfc-editor.org/rfc/rfc2046#section-5.1.1).
A missing outer or nested closing delimiter rejects with
`core.changeset.incomplete-response`; no partial result is presented as a
complete batch. For mutations this leaves the upstream outcome unknown, not
rolled back: reconcile before retrying instead of replaying writes blindly.
Closed envelopes also reject empty or unsupported result parts with
`core.changeset.invalid-response-part`, rather than silently dropping an
operation or changeset. Envelopes require `multipart/mixed`, operations require
`application/http`, and each operation starts with its HTTP status line.
MIME type casing and parameters remain supported. These structural failures
are distinct from valid non-2xx operation responses.

The single-atomic-changeset parser requires exactly one outer result group.
It rejects multiple sibling groups with `core.changeset.response-count-mismatch`
instead of flattening their successes or failures into an atomic outcome.
Use `parseODataBatchChangeSetsResponse` for intentionally independent groups;
a valid single error response for a failed changeset remains supported.

Mutation batch parsers reject `202 Accepted` members with
`core.changeset.pending-response` and retain their response details on the error.
These synchronous APIs do not poll an asynchronous status monitor or interpret
acceptance as completed persistence. The host must establish the final outcome
before retrying; this is not evidence of rollback. Raw read-batch parsing still
preserves individual HTTP statuses.

`ODataChangeSetResponse.contentId` preserves the optional MIME `Content-ID`
outside the embedded HTTP `headers`. Raw parsers retain wire order. Serialized
changeset payloads expose immutable `contentIds` in request order; independent
batch payloads expose one array per group with batch-global identifiers.
`correlateODataChangeSetResponses(responses, contentIds)` restores request order
without detaching bodies or ETags. `correlateODataBatchChangeSetResponses`
applies that contract to successful sibling groups while preserving failed
group outcomes, including a single error response for a whole changeset.

Nuxt browser and request-scoped V2/V4 mutation methods apply correlation
automatically. Successful response counts must match the requests. If any
response supplies an ID, every successful response in that group must supply a
unique expected ID; mismatches reject with `core.changeset.response-id-mismatch`.
For compatibility, groups entirely lacking IDs retain their legacy wire order,
but that path cannot detect service-side reordering and is not proof of
correlation. A conforming service should echo the sent IDs as described in
[OData 4.01 section 11.7.7](https://docs.oasis-open.org/odata/odata/v4.01/odata-v4.01-part1-protocol.html).

The contract follows OData 4.01 Part 1, sections 11.7.2 and 11.7.3. It
contains no Nuxt, Node.js, or transport behavior.

The `@odxjs/core/server` entry accepts loss-aware metadata documents
through `detectODataVersionFromCsdlDocument`,
`extractEntitiesFromCsdlDocument`, and
`extractAssociationsFromCsdlDocument`. These functions provide the established
core projection without reparsing XML. File-based EDMX helpers remain available
for compatibility during migration.

## Nuxt Module

Install and register `@odxjs/nuxt` in `nuxt.config.ts`:

```ts
export default defineNuxtConfig({
  modules: ['@odxjs/nuxt'],
  odata: {
    services: [
      {
        name: 'Northwind',
        url: 'https://services.odata.org/V2/Northwind/Northwind.svc',
        route: 'northwind',
        strategy: 'proxied',
      },
    ],
  },
})
```

The module config key is `odata`.

### Module Options

Stable options are defined in `packages/core/src/types.ts` as `ModuleOptions`.

| Option | Purpose | Default |
| --- | --- | --- |
| `basePath` | Nitro route prefix for proxied OData calls. | `/api/odx` |
| `mode` | Generation mode. Currently `sdk`. | `sdk` |
| `defaultProxyMode` | Default proxy response handling mode. | `stream` |
| `destination` | Global SAP BTP destination fallback. | none |
| `auth` | Global Basic, Bearer, or mock auth data. | none |
| `headers` | Global defaults merged into non-direct proxy calls and build-time SDK metadata requests. | none |
| `rejectUnauthorized` | TLS certificate validation for metadata/backend calls. | `true` |
| `forwardAuthHeader` | Forward incoming Authorization header through ODX. | `true` |
| `services` | Configured OData service definitions. | `[]` |
| `metadataFiles` | Local EDMX paths for Nuxt SDK generation, keyed by resolved service name. | none |
| `btpConfigService` | User-provided service name for BTP config overrides. | `odx-config` |
| `security.sapXsuaa` | Load SAP XSUAA validation in a Node.js Nitro host. Keep disabled for portable edge targets. | `false` |
| `telemetry.enabled` | Publish privacy-safe completed-request summaries through the host hook. | `false` |
| `devtools.enabled` | Enable the Explorer in Nuxt DevTools during development. | `true` |
| `devtools.maxLogs` | Maximum in-memory traffic log entries. | `100` |
| `devtools.logPayloads` | Store bounded request/response payload previews in development traffic logs. | `true` |
| `devtools.maxPayloadBytes` | Maximum serialized bytes kept per logged request/response payload before replacing it with a truncated preview marker. | `32768` |
| `devtools.logStore.provider` | Traffic log storage provider: `memory` or `sql`. SQL storage is implemented inside the proxy through db0. | `memory` |
| `devtools.logStore.sql.connector` | Persistent SQL connector for traffic logs: `postgresql` or `sqlite`. Inferred from URL/path when possible. | none |
| `devtools.logStore.sql.url` | Database URL for network SQL providers such as PostgreSQL. | none |
| `devtools.logStore.sql.path` | Local SQLite database path for development or explicit single-instance demos. | none |

`basePath` is a local, non-root route prefix. ODX removes trailing slashes and
rejects absolute or protocol-relative URLs, empty interior segments, traversal,
backslashes, whitespace, queries, and fragments before Nitro registers a route.

Only safe public fields are exposed through `runtimeConfig.public.odata`.
Proxied services expose their name, strategy, and optional route but not their
backend URL. Direct services also expose their URL because the browser must call
that endpoint. Secrets must stay in private runtime config, environment
variables, or BTP services.

Before public config is created, a direct URL must be an exact absolute HTTP(S)
URL without URL userinfo, backslashes, surrounding whitespace, control
characters, or a fragment. Build-time remote metadata downloads apply the same
credential and normalization checks, while omitting an otherwise valid
fragment from the `$metadata` request.

### Service Config

Each service is an `ODataServiceConfig`.

| Field | Purpose |
| --- | --- |
| `name` | Stable service identifier used by `useOData()` and Explorer APIs. It must also be a portable generated-file segment: dot traversal, path separators, control or platform-invalid filename characters, trailing dots/spaces, and Windows-reserved device names are rejected before generated or cached paths are resolved. |
| `url` | Absolute HTTP(S) backend base URL or local EDMX path, depending on context. Backend bases may carry an exactly preserved query, reject URL userinfo and backslashes, and remove fragments before dispatch. |
| `route` | Optional URL segment under `basePath`; defaults by service name where needed. |
| `icon` | Optional Iconify class used by Explorer. |
| `strategy` | `proxied` routes through Nitro; `direct` can use browser access. |
| `proxyMode` | `stream` for efficient forwarding or `buffer` for inspectable payloads. |
| `destination` | SAP BTP destination name. |
| `auth` | Service-specific Basic, Bearer, or mock auth data. |
| `headers` | Service-specific outbound headers. |
| `rules` | Declarative proxy policy rules. |
| `csrf` | Private server policy. Set `{ mode: 'sap' }` to enable request-scoped SAP token/session preparation; generic OData defaults to `none`. |

An explicit `route` is normalized at its outer slash boundary and must remain
one local URL segment. ODX rejects traversal, interior slashes, backslashes,
queries, fragments, whitespace, invalid escapes, and case-insensitive aliases
that collide with another service alias or fallback service name.

For normal proxied data calls, header precedence is global defaults, service
defaults, then permitted incoming headers; names are case-insensitive. Computed
Basic/Bearer auth selects `service.auth` or, when absent, global `auth`, and
overrides incoming Authorization. Explicit empty/partial service profiles do
not borrow global credential fields. Destination-resolved auth remains separate
and does not fall back to global auth when the Destination supplies none.
The `direct` bridge does not inherit global defaults or computed server auth;
its explicitly configured service headers and allowed incoming headers retain
their existing behavior. `forwardAuthHeader: false` still blocks incoming auth.

For proxied data calls, ODX appends the resource path before any configured
backend-base query, then preserves that query ahead of the incoming OData query.
The proxy parses the original, mount-relative request URL rather than H3's
decoded routing path. Encoded delimiters inside an OData key remain part of
that key, including `%26` and `%3F`; resource-path validation still applies.
Buffered mutations disable transport retries, including OData V2 MERGE, so an
uncertain upstream failure cannot silently replay a dispatched write. This is
separate from the explicitly configured SAP CSRF token lifecycle.
Buffered JSON defaults merge case-insensitively with incoming negotiation
headers, preserving parameters such as `IEEE754Compatible=true` without
combining them with a second default Content-Type value.
HTTP schemes are case-insensitive. Configured and Destination-provided backend
bases reject URL userinfo and backslashes; fragments are removed before dispatch.

For SDK metadata downloads, service headers override global headers without
regard to header-name case. The existing service-or-global `auth` selection
then overrides custom Authorization when it produces Basic or Bearer auth.
The metadata transport fixes XML `Accept` and excludes host, framing,
connection, proxy and compression-negotiation headers, including names listed
by `Connection`. Header credentials remain private build/server configuration;
this does not introduce build-time Destination resolution.

An omitted service `auth` remains absent after Nuxt configuration resolution,
so metadata requests can fall back to global `auth`. Explicit service profiles
(including `{}`), binding auth overrides and nonempty service environment
credentials retain service-profile selection. Global credential fields are
never merged into a partial service profile. Environment-discovered services
follow the same rule; private credentials remain excluded from public config.

## Environment Overrides

The Nuxt module reads runtime overrides from environment variables.

Global examples:

```bash
NUXT_ODATA_AUTH_USERNAME=...
NUXT_ODATA_AUTH_PASSWORD=...
NUXT_ODATA_AUTH_BEARER_TOKEN=...
NUXT_ODATA_HEADERS='{"x-client":"odx"}'
NUXT_ODATA_REJECT_UNAUTHORIZED=false
```

Service examples:

```bash
NUXT_ODATA_SERVICES_NORTHWIND_URL=https://example.com/odata
NUXT_ODATA_SERVICES_NORTHWIND_DESTINATION=NorthwindDestination
NUXT_ODATA_SERVICES_NORTHWIND_AUTH_USERNAME=...
NUXT_ODATA_SERVICES_NORTHWIND_AUTH_PASSWORD=...
NUXT_ODATA_SERVICES_NORTHWIND_HEADERS='{"x-client":"odx"}'
NUXT_ODATA_SERVICES_NORTHWIND_HEADERS_X_API_KEY=...
NUXT_ODATA_SERVICES_NORTHWIND_CSRF_MODE=sap
NUXT_ODATA_SERVICES_NORTHWIND_CSRF_FETCH_METHOD=HEAD
```

The service key is the uppercase service name.

`NUXT_ODATA_REJECT_UNAUTHORIZED=false` is an explicit runtime escape hatch for
development systems that use certificates unavailable to the local trust store.

## `useOData`

`useOData` is auto-imported by the Nuxt module.

Typed dot notation:

```ts
const { data, pending, error } = await useOData()
  .Northwind
  .Products
  .list({
    $select: ['ProductID', 'ProductName'],
    $filter: 'UnitPrice gt 20',
  })
```

Dynamic functional notation:

```ts
const service = useOData('Northwind')
const { data } = await service.entitySet('Products').list()
```

For imperative controller effects, use `fetchList()` or `fetchOne()` instead
of creating Nuxt `AsyncData` outside setup:

```ts
const product = await service.entitySet('Products').fetchOne(
  { ID: 1, Locale: 'en' },
  { $select: ['ID', 'Name'] },
  { signal },
)
```

Entity-set methods:

| Method | HTTP | Return |
| --- | --- | --- |
| `list(query?, options?)` | `GET` | Nuxt `AsyncData<T[]>` compatible promise |
| `listPage(query?, options?)` | `GET` | Nuxt `AsyncData<ODataCollectionPage<T>>` compatible promise |
| `listNextPage(continuation, options?)` | `GET` | Nuxt `AsyncData<ODataCollectionPage<T>>` compatible promise |
| `listDelta(delta, options?)` | `GET` | Nuxt `AsyncData<ODataDeltaPage<T>>` compatible promise |
| `fetchList(query?, options?)` | `GET` | `Promise<T[]>` |
| `fetchPage(query?, options?)` | `GET` | `Promise<ODataCollectionPage<T>>` |
| `fetchNextPage(continuation, options?)` | `GET` | `Promise<ODataCollectionPage<T>>` |
| `fetchDelta(delta, options?)` | `GET` | `Promise<ODataDeltaPage<T>>` |
| `listNavigation<TResult>(source, path, query?, options?)` | `GET` | Nuxt `AsyncData<TResult[]>` compatible promise |
| `listNavigationPage<TResult>(source, path, query?, options?)` | `GET` | Nuxt `AsyncData<ODataCollectionPage<TResult>>` compatible promise |
| `listNavigationNextPage<TResult>(source, path, continuation, options?)` | `GET` | Nuxt `AsyncData<ODataCollectionPage<TResult>>` compatible promise |
| `listNavigationDelta<TResult>(source, path, delta, options?)` | `GET` | Nuxt `AsyncData<ODataDeltaPage<TResult>>` compatible promise |
| `fetchNavigationList(source, navigationPath, query?, options?)` | `GET` | `Promise<T[]>` |
| `fetchNavigationPage<TResult>(source, path, query?, options?)` | `GET` | `Promise<ODataCollectionPage<TResult>>` |
| `fetchNavigationNextPage<TResult>(source, path, continuation, options?)` | `GET` | `Promise<ODataCollectionPage<TResult>>` |
| `fetchNavigationDelta<TResult>(source, path, delta, options?)` | `GET` | `Promise<ODataDeltaPage<TResult>>` |
| `createNavigationRootReference(source, path)` | none | Validated service-relative `$root/...` collection reference |
| `fetchOne(key, query?, options?)` | `GET` | `Promise<T>` |
| `fetchOneWithResponse(key, query?, options?)` | `GET` | `Promise<{ data: T; etag?: string }>` |
| `fetchContainedOneWithResponse(source, query?, options?)` | `GET` | `Promise<{ data: T; etag?: string }>` |
| `fetchMedia(key, options?)` | `GET .../$value` | `Promise<ODataMediaResponse>` |
| `createMedia(body, options)` | `POST` | `Promise<ODataMediaCreateResponse<T>>` |
| `createNavigationMedia<TResult>(source, navigationPath, body, options)` | `POST` | `Promise<ODataMediaCreateResponse<TResult>>` |
| `get(key, query?, options?)` | `GET` | Nuxt `AsyncData<T>` compatible promise |
| `create(body, options?)` | `POST` | `Promise<T>` |
| `createWithResponse(body, options?)` | `POST` | `Promise<ODataCreateResponse<T>>` |
| `createNavigation(source, navigationPath, body, options?)` | `POST` | `Promise<TResult>` |
| `createNavigationWithResponse(source, navigationPath, body, options?)` | `POST` | `Promise<ODataCreateResponse<TResult>>` |
| `updateNavigation(source, navigationPath, update, options?)` | `PATCH` | `Promise<TResult>` |
| `updateNavigationWithResponse(source, navigationPath, update, options?)` | `PATCH` | `Promise<ODataMutationResponse<TResult>>` |
| `removeNavigation(source, navigationPath, targetKey, options?)` | `DELETE` | `Promise<unknown>` |
| `linkNavigation(source, navigationPath, targetEntitySet, targetKey, options?)` | `POST .../$ref` | `Promise<unknown>` |
| `linkNavigationWithResponse(source, navigationPath, targetEntitySet, targetKey, options?)` | `POST .../$ref` | `Promise<ODataMutationResponse<TResult>>` |
| `unlinkNavigation(source, navigationPath, targetKey, options?)` | `DELETE .../$ref` | `Promise<unknown>` |
| `unlinkNavigationWithResponse(source, navigationPath, targetKey, options?)` | `DELETE .../$ref` | `Promise<ODataMutationResponse<TResult>>` |
| `linkNavigationV2(source, navigationPath, targetEntitySet, targetKey, options?)` | `POST .../$links/...` | `Promise<unknown>` |
| `linkNavigationV2WithResponse(source, navigationPath, targetEntitySet, targetKey, options?)` | `POST .../$links/...` | `Promise<ODataMutationResponse<TResult>>` |
| `unlinkNavigationV2(source, navigationPath, targetKey, options?)` | `DELETE .../$links/...` | `Promise<unknown>` |
| `unlinkNavigationV2WithResponse(source, navigationPath, targetKey, options?)` | `DELETE .../$links/...` | `Promise<ODataMutationResponse<TResult>>` |
| `update(key, body, options?)` | `PATCH` | `Promise<T>` |
| `updateWithResponse(key, body, options?)` | `PATCH` | `Promise<{ data?: T; etag?: string }>` |
| `merge(key, body, options?)` | `MERGE` | `Promise<T>` |
| `mergeWithResponse(key, body, options?)` | `MERGE` | `Promise<{ data?: T; etag?: string }>` |
| `updateMedia(key, body, options)` | `PUT .../$value` | `Promise<{ etag?: string; sapMessage?: string }>` |
| `remove(key, options?)` | `DELETE` | `Promise<unknown>` |
| `invoke(action, invocation?, options?)` | `POST` | `Promise<TResult>` |
| `invokeWithResponse(action, invocation?, options?)` | `POST` | `Promise<ODataActionResponse<TResult>>` |
| `invokeFunction(functionName, invocation?, options?)` | `GET` | `Promise<TResult>` |

Use `list` during Nuxt setup when SSR-aware `AsyncData` is desired. Use
`fetchList` for imperative controller effects; it forwards cancellation and
other request options to the configured ODX transport. `fetchNavigationList`
performs the same imperative read relative to a keyed parent entity. Its
navigation path can be a slash-delimited string or an array of validated
identifier segments. The `source` is normally an `ODataKey`; for a contained
row it can instead be an `ODataContainedEntitySource` with a root key and
ordered keyed containment segments. This represents paths such as
`Products(1)/Items(2)/Tags` without accepting executable path strings.

Mutation options are forwarded to the same transport, including `signal` and
headers such as `If-Match`. `createNavigation` posts to a collection-valued
navigation of a typed parent key. `createNavigationWithResponse` targets the
same validated path while retaining optional data, ETag, and created-entity
identity for a minimal response. `updateNavigation` patches a related entity;
its `update` argument contains the `body` and an optional `targetKey`. Omit the
target key for a single-valued navigation and provide it for an entity in a
collection-valued navigation. `updateNavigationWithResponse` retains the
optional representation and next ETag from the same validated PATCH target.
`removeNavigation` deletes one contained collection
member using its exact parent path and related-entity key; it does not unlink a
non-contained relationship through `$ref`. `linkNavigation` adds an existing
target through a validated service-relative `@odata.id`; `unlinkNavigation`
removes that relationship without deleting the target. Runtime entity sets
advertise the latter contract with `supportsNavigationReferences === true`.
When the backend's optional representation, next ETag, or SAP Gateway feedback
is significant, use `linkNavigationWithResponse` or
`unlinkNavigationWithResponse`. The additive response capability is advertised
by `supportsNavigationReferenceResponses === true`; the original relationship
methods remain body-only and source-compatible.
SAP Gateway V2 callers use the separately advertised
`supportsV2NavigationReferences` contract and its explicit `linkNavigationV2`
and `unlinkNavigationV2` method families. ODX then emits the canonical `$links`
path and `{ "uri": "Set(key)" }` body instead of silently sending V4 `$ref`
syntax. Only one direct navigation segment is accepted.
The request-scoped Nuxt server mutation entity set exposes the same structured
`createNavigation`, `updateNavigation`, and `removeNavigation` operations and
their response-aware variants through the current Nitro proxy context.
All navigation mutations
require a non-empty path of identifier segments, keeping keys, navigation
structure, and payload separate until the ODX client boundary. `invoke` requires a qualified action name. Omit
the invocation key for unbound or collection-bound actions and provide it for an entity-bound
action; `parameters` become the POST body. Enumeration values use their declared
member-name string in that JSON body and are never rewritten to their underlying
integer by ODX. Metadata-aware callers validate membership before invoking the
transport. Use `invokeWithResponse` when the action's optional representation,
ETag, SAP feedback, or service-advertised `Location` is significant. ODX returns
that location as transport metadata but does not infer completion, poll it, or
navigate to it. `invokeFunction` uses the same binding
shape for qualified OData V4 functions, but sends `GET` and serializes each
parameter from an explicit `{ type, value }` descriptor into the inline function
call. Supported values are primitive EDM types; unsupported or malformed values
are rejected before transport.
V4 integer parameters also enforce their EDM bounds: Byte 0–255, SByte −128–127,
Int16 −32768–32767, Int32 −2147483648–2147483647, and Int64
−9223372036854775808–9223372036854775807. Both numeric and string inputs are
checked; Int64 outside the JavaScript safe integer range requires an exact
string. Fractional or exponent-form integer strings and unsafe numeric Int64
inputs fail before service-root, collection-, entity-, or navigation-bound
requests. Accepted strings retain their spelling, and nullable `null` remains
the V4 literal `null`. Decimal and floating-point parameter behavior is unchanged.

OData V2 service operations use a different wire contract. Call
`invokeFunctionImport(name, { method, parameters }, options?)` on the service,
not on an entity set. The unqualified FunctionImport name becomes one validated
service-root path segment, while typed parameters become query-string literals
for the explicitly declared `GET` or `POST` method. Strings, booleans, integer
types, decimal, double, single, Int64, Guid, DateTime, DateTimeOffset, Time, and
hexadecimal Binary values are supported; nullable values are omitted. ODX
rejects malformed identifiers, literals, and other EDM types before transport.
It does not reinterpret a V2 POST FunctionImport as a qualified V4 action or
move its parameters into a JSON body.
Generated Nuxt services advertise this additive contract with
`supportsV2FunctionImports === true`; the base `ODataService` shape remains
compatible with transports that do not implement V2 service operations.

Use `listPage` or `fetchPage` when the consumer needs an OData V4
`@odata.count` or V2 `__count`. Their explicit
`{ items, totalCount, continuation, delta }` result
survives Nuxt SSR serialization; custom properties attached to arrays do not.
Request the matching protocol count option with `$count: true` for V4 or
`$inlinecount: 'allpages'` for V2. Runtime entity sets expose
`supportsCollectionPages === true`; the additive methods live on
`ODataPagedEntitySet` and `ODataPagedService` so existing structural
`ODataEntitySet` and `ODataService` implementations remain valid.

If the backend includes a V2 `__next` or V4 `@odata.nextLink`, the optional
`continuation` contains only its validated, exactly preserved query component.
Pass that opaque value unchanged to `listNextPage` or `fetchNextPage` on the
same entity set. ODX never follows the origin or resource path supplied by the
backend; it anchors the token to the configured entity-set path. The methods
and `supportsContinuations === true` marker live on the separate additive
`ODataContinuationEntitySet` capability. This is a typed-client guarantee,
not wire-response redaction: consumers of the raw proxy body can still observe
the backend's original absolute next-link URL.
When a caller-owned direct service path already contains a validated routing
query, continuation anchoring keeps it before the opaque continuation query.
Related collections use the corresponding `listNavigationPage`,
`fetchNavigationPage`, `listNavigationNextPage`, and
`fetchNavigationNextPage` methods. Their continuation is anchored to the same
validated parent source and navigation path, which keeps object-page line-item
paging from trusting a path supplied by the backend.

Tracked V4 collection responses may additionally expose `@odata.deltaLink` or
the OData 4.01 shorthand `@deltaLink`.
`ODataCollectionPage.delta` retains only the
validated opaque query component; `listDelta` and `fetchDelta` anchor it to the
same caller-owned entity-set path. `listNavigationDelta` and
`fetchNavigationDelta` do the same for the exact parent source and navigation
path. Runtime entity sets advertise the additive `ODataDeltaEntitySet`
contract with `supportsDeltaLinks === true`. Delta response items retain their
change or removal annotations. A page advertising both a continuation and a
delta link is rejected as an invalid wire response.

Use `fetchOneWithResponse` when a later update or delete must carry the
entity's optimistic-concurrency validator. It intentionally exposes only the
flattened `data` and optional `etag`, not general transport headers. HTTP
`ETag` is authoritative; OData V4 `@odata.etag` and V2
`d.__metadata.etag` are fallbacks. Pass the returned value explicitly as an
`If-Match` mutation header. ODX does not cache validators, retry failed
mutations, or silently change the body-only behavior of `get` and `fetchOne`.
The method lives on the additive `ODataVersionedEntitySet` and
`ODataVersionedService` read contracts; runtime entity sets advertise it with
`supportsEntityResponses === true`, leaving existing structural page clients
source-compatible.

Use `fetchContainedOneWithResponse` for the same response contract below one
or more containment boundaries. Its `ODataContainedEntitySource` retains the
root key and ordered keyed navigation segments separately, so consumers never
construct an executable OData resource path. The additive
`ODataContainedEntityResponseSet` capability is advertised through
`supportsContainedEntityResponses === true`; older structural clients remain
source-compatible.

Use `updateWithResponse` for the corresponding conditional PATCH when the
consumer must retain the validator returned for the updated representation.
Pass the previously read ETag through `options.headers['If-Match']`; a stale
validator remains an ordinary backend `412 Precondition Failed`, while a
successful response yields its next ETag and, when the service returns one,
the flattened entity representation. A `sap-message` success or warning header
is retained as `sapMessage` for the semantic integration to parse. A valid
`204 No Content` response has no
`data` property. The method lives on the separate additive
`ODataConcurrencyEntitySet` / `ODataConcurrencyService` capability, advertised
by `supportsOptimisticConcurrency === true`, so existing structural versioned
read clients remain source-compatible. The existing `update` method remains
body-only.

Use `createWithResponse` when the create request may use
`Prefer: return=minimal`, or when the consumer needs the created entity's ETag
or advertised identity. Its additive `ODataCreateResponse<T>` contains an
optional flattened `data` representation plus optional `etag`, `entityId`
(`OData-EntityId`), `location`, and `sapMessage` fields. A valid bodyless response therefore
does not fabricate entity data. Runtime clients advertise this capability with
`supportsCreateResponses === true`; the original body-only `create` contract
is unchanged. The ODX proxy forwards relative created-entity locations but
removes absolute and protocol-relative backend locations in buffered and
streaming modes so private destination hosts cannot leak to browser clients.

SAP Gateway OData V2 services that require `MERGE` can use the explicit
`merge` and `mergeWithResponse` counterparts. ODX does not silently replace
PATCH with MERGE or infer an update verb from service metadata; both protocol
operations remain visible and independently testable. These methods belong to
the separate additive `ODataMergeEntitySet` / `ODataMergeService` capability,
advertised by `supportsMerge === true`; existing concurrency contracts are not
widened. ODX Core serializes MERGE record bodies explicitly with JSON content
type because Fetch-compatible clients do not universally classify MERGE as a
JSON mutation method.

Related V2 entities use the narrower additive
`ODataNavigationMergeEntitySet` / `ODataNavigationMergeService` capability.
When `supportsNavigationMerge === true`, `mergeNavigation` and
`mergeNavigationWithResponse` address either one to-one navigation target or
one keyed member of a related collection from a structured parent source. They
retain caller-provided `If-Match` and the response-aware variant preserves the
next ETag. V2 `__metadata.etag` values are normalized to `@odata.etag`,
including on expanded related entities, while other V2 metadata stays stripped.
Existing PATCH navigation methods remain unchanged; ODX never selects MERGE
implicitly.

`fetchMedia` and `updateMedia` expose the additive `ODataMediaEntitySet`
contract, advertised by `supportsMediaStreams === true`. Omitting
`options.streamProperty` addresses a media entity's default stream; supplying
a validated identifier addresses a named `Edm.Stream` property. Reads return
an `ArrayBuffer` plus optional `contentType`, `contentDisposition`, and `etag`
metadata. Replacements accept only `ArrayBuffer` or `Uint8Array`, use `PUT`,
require an explicit valid `contentType`, and preserve caller headers such as
`If-Match` while keeping that content type authoritative. Media creates and
replacements retain an allowlisted SAP Gateway `sap-message` header as
`sapMessage` alongside their optional response ETag. These methods are
imperative and intentionally do not place binary data into Nuxt SSR payloads.
They do not infer stream properties from CSDL or define attachment UI.

`createMedia` posts an initial default stream to the entity collection.
`createNavigationMedia(source, navigationPath, body, options)` posts the same
validated binary contract to an explicit collection-valued navigation below a
root or contained parent, requests the created representation, and retains its
response ETag, service-advertised entity identity or location, and optional SAP
feedback. A bodyless response therefore remains addressable without fabricating
entity data. Both create methods keep validated `Content-Type`,
`Prefer: return=representation`, and optional `Slug` authoritative over caller
headers. ODX validates address segments but leaves navigation cardinality and
media-entity semantics to the metadata-aware caller.

The framework-agnostic `$odataCreateMedia` helper owns this transport contract.
Nuxt exposes the same root and navigation create methods on
`createODataServerMutationService(event, service).entitySet(name)`, so Nitro
handlers use the current request's proxy, authentication, CSRF, and abort
context instead of constructing a second client or contacting the origin.

Service-level methods:

| Method | HTTP | Return |
| --- | --- | --- |
| `changeSet(mutations, options?)` | `POST .../$batch` | `Promise<readonly ODataChangeSetResponse[]>` |
| `v2ChangeSet(mutations, options?)` | `POST .../$batch` | `Promise<readonly ODataChangeSetResponse[]>` |
| `batchChangeSets(changeSets, options?)` | `POST .../$batch` | `Promise<readonly ODataBatchChangeSetResult[]>` |
| `invoke(action, invocation?, options?)` | `POST` | `Promise<TResult>` |
| `invokeWithResponse(action, invocation?, options?)` | `POST` | `Promise<ODataActionResponse<TResult>>` |
| `invokeFunction(functionName, invocation?, options?)` | `GET` | `Promise<TResult>` |
| `invokeFunctionImport(name, invocation, options?)` | declared V2 `GET` or `POST` | `Promise<TResult>` |

The request-scoped Nuxt services expose the same unbound V4 operation shape:
the read service owns root `invokeFunction`, while the mutation service owns
root `invoke` and `invokeWithResponse`. They reject entity or navigation
bindings at the root. Entity-set methods cover collection, entity, and
navigation bindings without accepting executable URL fragments from callers.
Their entity-set mutation surface also exposes explicit `merge`,
`mergeWithResponse`, `mergeNavigation`, and `mergeNavigationWithResponse`
methods with `supportsMerge` and `supportsNavigationMerge` capability flags.
These request-scoped methods preserve the current H3 proxy, authentication,
CSRF, abort, and telemetry context while keeping PATCH and MERGE distinct.

`changeSet` accepts typed service-, collection-, and entity-bound `action`
members, root `create`, `update`, and `delete`, binary `update-media`, `create-navigation`,
`update-navigation`, and
`delete-navigation`, `link-navigation`, and `unlink-navigation` mutations and
serializes them into one atomic OData V4
changeset. Each mutation keeps its own key, payload where
applicable, and optional headers such as `If-Match`; request options such as
`signal` and correlation headers apply to the outer batch request. The method
rejects if any changeset member fails, so callers must not infer success from
the outer batch status alone. Entity-set and navigation names are validated as
identifier segments before transport.

`v2ChangeSet` is the bounded SAP Gateway V2 counterpart. It accepts only root
`create`, `update`, `delete`, `update-navigation`, `create-navigation`, `delete-navigation`,
`link-navigation`, `unlink-navigation`, and explicit POST `function-import`
members. Updates serialize as
`MERGE`, entity creates as `POST`, and entity deletes as `DELETE`. Relationship
writes use the V2 `source/$links/Navigation` address, a `{ "uri": "Set(key)" }`
JSON body for linking, and the keyed `$links` address for unlinking; each member
retains its own headers. The batch sends V2
`DataServiceVersion` headers instead of `OData-Version: 4.0`. Generated Nuxt
services advertise the update baseline through `supportsV2AtomicChangesets`
and the additive create/delete contract through
`supportsV2AtomicNavigationMutations`. The request-scoped Nitro mutation
service advertises the relationship extension separately through
`supportsV2AtomicNavigationReferences`. V2 relationship paths accept exactly
one direct navigation segment and fail before transport otherwise. The
separate `supportsV2AtomicActionChangesets` marker admits only a validated
FunctionImport name plus an invocation whose method is explicitly `POST`;
typed primitive parameters reuse the direct FunctionImport URI-literal
contract, each member may keep its own `If-Match`, and the body remains empty.
GET service operations, V4 action shapes, and other mutation kinds remain
unsupported and are not silently translated or split into requests.
Root creates and deletes require the separate
`supportsV2AtomicRootMutations` marker. They use `POST EntitySet` and
`DELETE EntitySet(key)` with structured keys and member-owned headers. This
contract does not imply Content-ID references between members.

`update-media` accepts only `ArrayBuffer` or `Uint8Array`, requires an exact
valid `contentType`, and derives the default or named `$value` target from an
entity set, typed key, and optional stream-property identifier. ODX preserves
the bytes in the multipart body and rejects missing media types or MIME-boundary
collisions. Pairing this member with a normal root `update` lets services commit
stream bytes and linked file-name or media-type fields atomically. Generated
Nuxt services advertise the additive contract with
`supportsAtomicMediaChangesets === true`.

`batchChangeSets` accepts an ordered array of mutation groups and sends every
group as a separate changeset in one outer request. Transport and malformed
multipart failures reject the call; valid non-2xx changeset results are returned
with `succeeded: false` beside successful groups. A response-count mismatch
fails closed before callers can associate an outcome with the wrong input.

Generated Nuxt services expose `supportsAtomicActionChangesets === true`.
Consumers that conditionally use action members can check this capability and
remain compatible with older runtimes whose changesets only support mutations.
They also expose `supportsAtomicMediaChangesets === true` for binary stream
members and `supportsBatchChangeSets === true` for the independent grouped
contract, plus `supportsV2AtomicChangesets === true` for the bounded V2
root/navigation MERGE changeset.
Generated services also advertise `supportsV2AtomicActionChangesets === true`
for the bounded POST FunctionImport member contract.
They advertise `supportsV2AtomicRootMutations === true` for independent root
create and delete members.

Keys may be strings, numbers, booleans, or composite key objects.

`ODataQuery` uses `$count` for OData V4 count intent and `$inlinecount` for
OData V2.

## Proxy Package

`@odxjs/proxy` exports:

- `createODataHandler(config)` for standalone H3 usage.
- `odataGuard(ctx)` and `ODataGuard` rule utilities.
- OData client/log/CSRF helpers re-exported from core.

Core log helpers include the `OdxLogStore` interface, `OdxMemoryLogStore`,
`setOdxLogStore`, `getOdxLogStore`, `resetOdxLogStore`, `addODataLog`,
`updateODataLog`, `getODataLogs`, `getODataLog`, `clearODataLogs`,
`redactSensitiveHeaders`, `boundLogPayload`, and `sanitizeODataLog`. Store
implementations must redact sensitive headers and URL credentials and bound or
omit payloads before entries are persisted. `sanitizeODataLog` redacts URL
userinfo and known credential query/fragment values in `url`, `targetUrl`,
trace messages and nested trace strings, including with `storePayloads: false`.
Values containing fully or partially percent-encoded URL userinfo are replaced
as a whole, so encoded redirect or callback URLs cannot bypass the same
boundary. Recognizable ASCII URL delimiters remain fail-closed when unrelated
percent escapes in that value are malformed. Nested parameter names and URL
delimiters use bounded repeated decoding; residual escapes after that bound are
treated as sensitive rather than allowing arbitrary diagnostic decode depth.
Ordinary query bytes and the transport input remain unchanged. This is not
general-purpose secret discovery or retroactive cleanup of existing SQL rows
and exports; see [Logging and telemetry](./SECURITY.md#logging-and-telemetry).

The Nitro module is available as `@odxjs/proxy/nitro`.

## Proxy Rules

Declarative service rules currently include:

- `allowOnlyMethods`
- `denyMethods`
- `requireScope`
- `requireAttribute`
- `denyPath`
- `denyIfHeader`
- `injectHeader`
- `rewritePath`
- `validate` for programmatic use through `ODataGuard`

Rules are applied only for non-direct proxy flows.

Programmatic validators may be synchronous or asynchronous. Async validators
must be awaited or returned from the hook so proxying waits for the decision:

```ts
nitro.hooks.hook('odx:proxy:request', async (ctx) => {
  await odataGuard(ctx).validate('tenant-check', async () => {
    return await canAccessTenant(ctx.event)
  })
})
```

Calling an async validator without awaiting or returning the promise starts the
check but does not block the proxy request.

## Nitro Hooks

Proxy hooks are available through Nitro runtime hooks:

```ts
export default defineNitroPlugin((nitro) => {
  nitro.hooks.hook('odx:proxy:request', async (ctx) => {
    ctx.fetchOptions.headers = {
      ...ctx.fetchOptions.headers,
      'x-source': 'odx',
    }
  })
})
```

Supported hook names:

- `odx:proxy:request`
- `odx:proxy:request:<ServiceName>`
- `odx:proxy:response`
- `odx:proxy:response:<ServiceName>`

Response hooks run for buffered proxy responses and are awaited before the
proxied request resolves. Stream proxy response-hook behavior is not part of the
current public contract.

## Internal Explorer Endpoints

These endpoints are internal to ODX Explorer and may change faster than the
public composable and module APIs.

In local development they preserve Nuxt DevTools ergonomics and can expose more
diagnostic state to the local developer. In production every `/__odx__/*`
endpoint requires validated SAP security context before returning runtime data.

Production `/__odx__/config` returns only the top-level Explorer runtime fields
`basePath`, `mode`, `capabilities`, and `services`; each service entry is limited to `name`,
`route`, `icon`, `strategy`, `proxyMode`, `entities`, `isGenerated`, `version`,
`metadata`, and `capabilities`. The `metadata` object is limited to runtime cache state:
`status`, `source`, `stale`, `staleReason`, `refreshedAt`, `timestamp`, `hash`,
`bytes`, and optional `message`. It does not return backend URLs,
destinations, auth, outbound headers, rules, unknown service fields, global
secrets, runtime paths, hooks, DevTools config, `forwardAuthHeader`, or
`versions.node`.

Host `capabilities` explicitly advertises `metadataRefresh`, `sdkGeneration`,
and `generatedTypes` (availability of the development types endpoint, not proof
that files have been generated). SDK generation requires an injected generator
and a development host; it is never inferred from a Node version. Service
capabilities additionally project `dataMethods` from the existing static
`allowOnlyMethods`/`denyMethods` rules, using their case-sensitive intersection.
These are advisory restrictions, not authorization grants: scopes, attributes,
path/header rules, hooks and backend permissions still run on each request.
The projection describes the outer HTTP verb; it does not interpret batch
parts or method tunnelling as a complete resource authorization policy.
The direct bridge retains its existing exclusion from proxied-service rules.
Production exposes only these derived flags/method names, never rule contents.

| Endpoint | Development behavior | Current production policy |
| --- | --- | --- |
| `/__odx__/config` | Resolved service config, entities, versions, and explicit host/service capabilities for DevTools inspection. | Authenticated. Returns only top-level `basePath`, `mode`, `capabilities`, and sanitized `services` entries with entity, metadata and derived capability state. |
| `/__odx__/logs` | Memory-backed traffic logs through `OdxLogStore` by default. `GET` supports retention-friendly filters such as `limit`, `offset`, `service`, `method`, `status`, `from`, `to`, `before`, `after`, `includePending=false`, and `order=asc\|desc`; `DELETE` clears all local logs or a bounded subset with `service`, `before`, or `to`. Logs redact secrets and bound large payloads before storage, display, export, or test use. | Authenticated. With `devtools.logStore.provider=sql`, returns and clears persisted redacted traffic logs through the `OdxLogStore` boundary. Without SQL storage, returns `[]` and rejects `DELETE`. Production payload bodies are omitted by default. |
| `POST /__odx__/generate?service=<name>` | Refreshes metadata, then runs SDK generation only when the host supplies a generator. Hosts without one return a successful metadata-refresh result with `generated: false`. | Authenticated. Refreshes runtime metadata cache state only. It does not run `odata2ts` or write generated TypeScript SDK files. Responses include `operation: "metadata-refresh"`, stale state, timestamp, hash, byte count, and metadata source. |
| `/__odx__/schema?service=<name>` | Parsed EDMX schema. `raw=true` can return XML locally. | Authenticated. Uses cached parsed metadata only and rejects raw XML. |
| `/__odx__/types?service=<name>` | Local generated TypeScript model files. | Authenticated but disabled. Returns `403`. |
| `/__odx__/me` | Current user info from SAP security context or local fallback. | Authenticated. Returns sanitized SAP user context and omits raw token data. |

There is no `/__odx__/mockdata` endpoint. The Explorer can export JSON for
local mock fixtures, but mock-data file management stays in the development
workspace and is not exposed as a runtime API.

Runtime metadata refresh and TypeScript SDK generation are intentionally
separate contracts. Production refresh updates Explorer metadata cache state
only and may return `stale: true` when it had to use cached EDMX because the
backend was unreachable. Generated SDK/type files remain development, build, or
CI artifacts. Concurrent refreshes for the same cache are coalesced into one
upstream request. A later explicit refresh starts a fresh request.

Refresh/generation requires POST; GET returns `405` with `Allow: POST` before
performing either operation. This avoids treating a side-effecting command as
an automatically retryable read. If development SDK generation fails after
refresh completes, HTTP 500 retains typed `ODataExplorerGenerationFailure`
facts in its `data`: `metadataRefreshed: true`, `generated: false`, the original
service, metadata hash/timestamps/source/stale state, and generator error.
The Explorer reconciles config and schema, then reports the partial failure.
`stale: true` still means cached metadata, not a freshly verified backend.

Production traffic history is disabled unless SQL log storage is explicitly
configured. The `OdxLogStore` boundary, memory implementation, db0-backed SQL
adapter, redaction rules, payload limits, and clear semantics exist now.
Persistent adapters must stay behind `OdxLogStore` and must not expose database
APIs to Explorer.

Do not expose secrets from these endpoints. Treat them as development and
authenticated tool surfaces, not public product APIs.

export interface EntityProperty {
  name: string
  type: string
  isKey: boolean
}

export interface NavigationProperty {
  name: string
  relationship: string
  fromRole: string
  toRole: string
}

export interface AssociationEnd {
  type: string
  role: string
  multiplicity: string
}

export interface Association {
  name: string
  ends: AssociationEnd[]
}

export interface EntityMapping {
  name: string
  type: string
  properties: EntityProperty[]
  navigationProperties: NavigationProperty[]
}

export interface ODataRule {
  /** The type of rule to apply (e.g., 'allowOnlyMethods', 'requireScope'). */
  type: 'allowOnlyMethods' | 'denyMethods' | 'requireScope' | 'requireAttribute' | 'denyPath' | 'denyIfHeader' | 'injectHeader' | 'rewritePath' | 'validate' | (string & {})
  /** The value for the rule (e.g., ['GET', 'POST'], 'Admin', '/$metadata'). */
  value: any
  /** Optional custom error message when the rule fails. */
  reason?: string
}

export interface ODataServiceConfig {
  name: string
  /**
   * Backend URL or local metadata path. May be omitted when `destination`
   * owns runtime target resolution or when the host injects the URL through
   * environment configuration.
   */
  url?: string
  route?: string
  icon?: string
  strategy?: 'proxied' | 'direct'
  proxyMode?: 'stream' | 'buffer'
  /**
   * SAP CSRF policy for proxied mutations. Generic OData services default to
   * `none`; set `mode: 'sap'` to enable request-scoped token preparation.
   */
  csrf?: {
    mode?: 'sap' | 'none'
    /** Request method used to obtain the token. @default 'HEAD' */
    fetchMethod?: 'HEAD' | 'GET'
  }
  /** SAP BTP Destination name resolved by the server-side proxy. */
  destination?: string
  auth?: {
    username?: string
    password?: string
    bearerToken?: string
    mockUserCompanies?: Array<{ company: string, source: string }>
  }
  headers?: Record<string, string>
  rules?: ODataRule[]
}

/**
 * Minimal interface mimicking Nuxt's AsyncData for type inference.
 * The intersection with the raw type T helps the Vue template compiler
 * and IDE to see the unwrapped types without a direct Vue dependency.
 */
export interface ODataAsyncData<T> {
  /**
   * Reactive data payload.
   * @default null
   */
  data: { value: T | null } & (T | null)
  /**
   * Boolean state indicating if the request is in-flight.
   * @default false
   */
  pending: { value: boolean } & boolean
  /**
   * Error object if the request failed.
   * @default null
   */
  error: { value: any | null } & any
  /**
   * Status of the request: idle, pending, success, or error.
   * @default 'idle'
   */
  status: { value: 'idle' | 'pending' | 'success' | 'error' } & ('idle' | 'pending' | 'success' | 'error')
  /** Function to manually refresh the data. */
  refresh: (opts?: any) => Promise<void>
  /** Function to execute the request. */
  execute: (opts?: any) => Promise<void>
  /** Function to clear the data and error states. */
  clear: () => void
}

/**
 * Combined type that is both the data object and a promise resolving to it.
 */
export type ODataAsyncDataPromise<T> = ODataAsyncData<T> & Promise<ODataAsyncData<T>>

/** Opaque query component for one server-driven collection continuation. */
export interface ODataContinuation {
  readonly token: string
}

/** Opaque query component for a server-issued collection delta link. */
export interface ODataDelta {
  readonly token: string
}

/** Removed-entity marker returned inside an OData delta payload. */
export interface ODataDeltaRemovedEntity {
  readonly '@id'?: string
  readonly '@odata.id'?: string
  readonly '@removed'?: Readonly<{ reason?: string }>
  readonly '@odata.removed'?: Readonly<{ reason?: string }>
  readonly [key: string]: unknown
}

/** Added or deleted relationship marker returned inside an OData delta payload. */
export interface ODataDeltaLinkChange {
  readonly source: string
  readonly relationship: string
  readonly target: string
  readonly [key: string]: unknown
}

/** Changed entity, removed entity, or relationship change in a delta payload. */
export type ODataDeltaItem<T> = T | ODataDeltaRemovedEntity | ODataDeltaLinkChange

/**
 * Serializable collection result for list UIs that need the server-side count.
 * Unlike an extra property attached to an array, this shape survives Nuxt SSR
 * payload serialization.
 */
export interface ODataCollectionPage<T> {
  items: T[]
  totalCount?: number
  /** Safe server-driven continuation without a backend origin or path. */
  continuation?: ODataContinuation
  /** Safe server-issued delta cursor without a backend origin or path. */
  delta?: ODataDelta
}

/** One page of changes returned after following a server-issued delta link. */
export type ODataDeltaPage<T> = ODataCollectionPage<ODataDeltaItem<T>>

/**
 * An entity read together with its optimistic-concurrency validator.
 * Arbitrary transport headers and OData metadata intentionally remain hidden.
 */
export interface ODataEntityResponse<T> {
  data: T
  etag?: string
}

/**
 * An entity mutation response with an optional representation. OData services
 * may legitimately answer PATCH with `204 No Content` while still returning
 * the next ETag header.
 */
export interface ODataMutationResponse<T> {
  data?: T
  etag?: string
  /** Legacy SAP Gateway success or warning message JSON. */
  sapMessage?: string
}

/**
 * Created entity response with the optional identity advertised by the
 * service. A representation is optional when `Prefer: return=minimal` is used.
 */
export interface ODataCreateResponse<T> extends ODataMutationResponse<T> {
  /** OData `OData-EntityId` response header, when supplied by the service. */
  entityId?: string
  /** HTTP `Location` response header, when supplied by the service. */
  location?: string
}

/** OData action result with optional response metadata and SAP feedback. */
export interface ODataActionResponse<T> extends ODataMutationResponse<T> {
  /** HTTP `Location` response header, when supplied by the service. */
  location?: string
}

/** OData delete result with an optional representation and SAP feedback. */
export type ODataDeleteResponse<T = unknown> = ODataMutationResponse<T>

/** Binary OData entity or named-stream payload with safe response metadata. */
export interface ODataMediaResponse {
  data: ArrayBuffer
  contentDisposition?: string
  contentType?: string
  etag?: string
}

/** Options for an imperative OData media read. */
export interface ODataMediaRequestOptions extends ODataRequestOptions {
  /** Named `Edm.Stream` property; omit for a media entity's default stream. */
  readonly streamProperty?: string
}

/** Options for an imperative OData media replacement. */
export interface ODataMediaUpdateOptions extends ODataMediaRequestOptions {
  /** Exact request media type, for example `application/pdf`. */
  readonly contentType: string
}

/** Options for creating a media entity from its initial default stream. */
export interface ODataMediaCreateOptions extends ODataRequestOptions {
  /** Exact request media type, for example `application/pdf`. */
  readonly contentType: string
  /** Optional OData `Slug` hint, commonly used as the original file name. */
  readonly slug?: string
}

/** Result metadata from a media replacement that may return no body. */
export interface ODataMediaMutationResponse {
  etag?: string
  /** Legacy SAP Gateway success or warning message JSON. */
  sapMessage?: string
}

/** Created media entity representation and optimistic-concurrency validator. */
export interface ODataMediaCreateResponse<T> extends ODataMediaMutationResponse {
  data?: T
  /** OData `OData-EntityId` response header, when supplied by the service. */
  entityId?: string
  /** HTTP `Location` response header, when supplied by the service. */
  location?: string
}

/** One metadata-owned key part before protocol serialization. */
export interface ODataTypedKeyPart {
  readonly field: string
  readonly type: string
  readonly value: string | number | boolean
}

/** Explicit protocol-owned key identity; never a preformatted resource path. */
export interface ODataTypedKey {
  readonly '@odata.key': readonly ODataTypedKeyPart[]
  readonly 'version': 'v2' | 'v4'
}

/** Primitive, named composite, or explicitly typed entity key. */
export type ODataKey
  = | string
    | number
    | boolean
    | ODataTypedKey
    | Record<string, string | number | boolean>

/** One containment hop below an entity-set root. To-one hops omit the key. */
export interface ODataContainedEntitySegment {
  readonly navigationPath: readonly string[]
  readonly key?: ODataKey
}

/**
 * Structured source for navigation operations below a contained entity.
 * Keeping keys separate from navigation names prevents callers from building
 * executable OData resource paths with string concatenation.
 */
export interface ODataContainedEntitySource {
  readonly kind: 'contained-entity'
  readonly rootKey: ODataKey
  readonly path: readonly ODataContainedEntitySegment[]
}

/** Root entity key or an exact contained entity below that root. */
export type ODataNavigationSource = ODataKey | ODataContainedEntitySource

/**
 * Portable options shared by imperative OData reads and mutations.
 *
 * Framework adapters may accept additional transport-specific properties, but
 * portable consumers can rely on cancellation and exact request headers without
 * importing Nuxt, ofetch, or Node.js types.
 */
export interface ODataRequestOptions {
  readonly signal?: AbortSignal
  readonly headers?: Readonly<Record<string, string>>
  readonly [key: string]: unknown
}

/** Structured collection or exact-entity GET inside a read-only OData batch. */
export type ODataBatchRead
  = | {
    readonly kind: 'collection'
    readonly entitySet: string
    readonly query?: ODataQuery
    readonly headers?: Readonly<Record<string, string>>
  }
  | {
    readonly kind: 'entity'
    readonly entitySet: string
    readonly key: ODataNavigationSource
    readonly query?: ODataQuery
    readonly headers?: Readonly<Record<string, string>>
  }
  | {
    readonly kind: 'navigation-collection'
    readonly entitySet: string
    readonly source: ODataNavigationSource
    readonly navigationPath: readonly string[]
    readonly query?: ODataQuery
    readonly headers?: Readonly<Record<string, string>>
  }
  | {
    readonly kind: 'navigation-entity'
    readonly entitySet: string
    readonly source: ODataNavigationSource
    readonly navigationPath: readonly string[]
    readonly targetKey?: ODataKey
    readonly query?: ODataQuery
    readonly headers?: Readonly<Record<string, string>>
  }

/** Ordered result of one independent read inside an OData batch. */
export interface ODataBatchReadResult {
  readonly succeeded: boolean
  readonly status: number
  readonly headers: Readonly<Record<string, string>>
  readonly body?: unknown
}

export type ODataFunctionParameterValue = string | number | boolean | null

export interface ODataFunctionParameter {
  /** Primitive EDM type used to serialize the URL literal safely. */
  readonly type: string
  /** Integer values must fit their EDM range; use a string for Int64 outside the safe JS integer range. */
  readonly value: ODataFunctionParameterValue
}

export interface ODataFunctionInvocation {
  /** Entity key for an entity- or navigation-bound function. */
  readonly key?: ODataKey
  /** Optional navigation binding below the keyed entity. */
  readonly navigationPath?: string | readonly string[]
  /** Typed non-binding parameters serialized with OData inline syntax. */
  readonly parameters?: Readonly<Record<string, ODataFunctionParameter>>
}

export interface ODataActionInvocation<TParameters = Record<string, unknown>> {
  /** Root entity key or exact contained entity for an entity- or navigation-bound action. */
  readonly key?: ODataNavigationSource
  /** Optional navigation binding below the keyed entity. */
  readonly navigationPath?: string | readonly string[]
  /** OData action parameters serialized as the POST body. */
  readonly parameters?: TParameters
}

export interface ODataV2FunctionImportInvocation {
  /** HTTP method declared by the OData V2 FunctionImport metadata. */
  readonly method: 'GET' | 'POST'
  /**
   * Typed primitive parameters serialized as OData V2 service-operation query
   * literals. Null values are omitted according to the nullable-parameter URI
   * convention.
   */
  readonly parameters?: Readonly<Record<string, ODataFunctionParameter>>
}

/** Additive capability for protocol-correct OData V2 service operations. */
export interface ODataV2FunctionImportCapability {
  readonly supportsV2FunctionImports: true
  /** Invokes a service-root OData V2 FunctionImport with URI parameters. */
  invokeFunctionImport: <TResult = unknown>(
    name: string,
    invocation: ODataV2FunctionImportInvocation,
    options?: ODataRequestOptions,
  ) => Promise<TResult>
}

/** Additive response-metadata capability for OData V2 service operations. */
export interface ODataV2FunctionImportResponseCapability
  extends ODataV2FunctionImportCapability {
  readonly supportsV2FunctionImportResponses: true
  /** Invokes a FunctionImport while preserving ETag, Location, and SAP messages. */
  invokeFunctionImportWithResponse: <TResult = unknown>(
    name: string,
    invocation: ODataV2FunctionImportInvocation,
    options?: ODataRequestOptions,
  ) => Promise<ODataActionResponse<TResult>>
}

/** Invokes one explicit POST FunctionImport inside an OData V2 changeset. */
export interface ODataV2AtomicFunctionImport {
  readonly kind: 'function-import'
  readonly name: string
  readonly invocation: ODataV2FunctionImportInvocation & {
    readonly method: 'POST'
  }
  readonly headers?: Readonly<Record<string, string>>
}

/**
 * Structured OData query options.
 * T: The model type of the entity being queried.
 */
export interface ODataQuery<T = any> {
  /** Select specific properties to return. */
  $select?: keyof T | (keyof T)[] | string
  /** Sort order (e.g. 'Price desc'). */
  $orderby?: string
  /**
   * Number of results to return.
   * @default undefined
   */
  $top?: number
  /**
   * Number of results to skip (offset).
   * @default 0
   */
  $skip?: number
  /** Filter expression to restrict the results. */
  $filter?: string
  /** Expand navigation properties. */
  $expand?: string
  /**
   * Include the count of matching entities in OData V4 responses.
   */
  $count?: boolean
  /**
   * Include the count of matching entities in OData V2 responses.
   * @default 'none'
   */
  $inlinecount?: 'allpages' | 'none'
  /** Search expression (OData V4). */
  $search?: string
  /** Aggregation pipeline (OData V4 Data Aggregation extension). */
  $apply?: string
  /** Allow for custom query parameters. */
  [key: string]: any
}

/**
 * Interface for a specific OData Entity Set.
 * T: The model type of the entity.
 */
export interface ODataEntitySet<T = any> {
  /**
   * Explicit runtime capability marker for structured contained-navigation
   * sources. Consumers must not infer this support from method names because
   * older ODX releases accepted only an entity key in the same position.
   */
  readonly supportsContainedNavigationSources?: true
  /** Indicates that this client can produce validated `$root` navigation references. */
  readonly supportsNavigationRootReferences?: true
  /**
   * Produces a query-expression reference for the exact related collection.
   * This performs no request and never includes the service base URL.
   */
  readonly createNavigationRootReference?: (
    source: ODataNavigationSource,
    navigationPath: string | readonly string[],
  ) => string
  /**
   * Fetches a list of entities.
   */
  list: (query?: ODataQuery<T>, options?: any) => ODataAsyncDataPromise<T[]>
  /**
   * Performs an imperative list read without requiring a Nuxt composable
   * setup context.
   */
  fetchList: (query?: ODataQuery<T>, options?: ODataRequestOptions) => Promise<T[]>

  /**
   * Performs an imperative collection read relative to an existing entity.
   * The navigation path accepts either a single slash-delimited path or
   * validated path segments.
   */
  fetchNavigationList: (
    source: ODataNavigationSource,
    navigationPath: string | readonly string[],
    query?: ODataQuery<T>,
    options?: ODataRequestOptions,
  ) => Promise<T[]>

  /**
   * Performs an imperative single-entity read without requiring a Nuxt
   * composable setup context.
   */
  fetchOne: (key: ODataKey, query?: ODataQuery<T>, options?: ODataRequestOptions) => Promise<T>

  /**
   * Fetches a single entity by key.
   * Key can be a single value or an object for composite keys.
   */
  get: (key: ODataKey, query?: ODataQuery<T>, options?: any) => ODataAsyncDataPromise<T>
  /**
   * Creates a new entity.
   */
  create: (body: Partial<T>, options?: ODataRequestOptions) => Promise<T>
  /**
   * Creates a new entity through a collection-valued navigation property of
   * an existing parent entity.
   */
  createNavigation: <TResult = unknown>(
    source: ODataNavigationSource,
    navigationPath: readonly string[],
    body: Readonly<Record<string, unknown>>,
    options?: ODataRequestOptions,
  ) => Promise<TResult>
  /**
   * Updates an entity addressed through a navigation property of an existing
   * parent entity. Omit `targetKey` for a single-valued navigation and provide
   * it for an entity in a collection-valued navigation.
   */
  updateNavigation: <TResult = unknown>(
    source: ODataNavigationSource,
    navigationPath: readonly string[],
    update: ODataNavigationUpdate,
    options?: ODataRequestOptions,
  ) => Promise<TResult>
  /**
   * Deletes an entity addressed through a contained collection-valued
   * navigation while preserving the exact parent and related-entity identity.
   * This is an entity DELETE, not a non-contained relationship `$ref` unlink.
   */
  removeNavigation: (
    source: ODataNavigationSource,
    navigationPath: readonly string[],
    targetKey: ODataKey,
    options?: ODataRequestOptions,
  ) => Promise<unknown>
  /**
   * Updates an existing entity.
   */
  update: (key: ODataKey, body: Partial<T>, options?: ODataRequestOptions) => Promise<T>
  /**
   * Deletes an entity.
   */
  remove: (key: ODataKey, options?: ODataRequestOptions) => Promise<unknown>
  /** Invokes an unbound, collection-, entity-, or navigation-bound OData action. */
  invoke: <TResult = unknown, TParameters = Record<string, unknown>>(
    action: string,
    invocation?: ODataActionInvocation<TParameters>,
    options?: ODataRequestOptions,
  ) => Promise<TResult>
  /** Invokes an unbound, collection-, entity-, or navigation-bound OData function. */
  invokeFunction: <TResult = unknown>(
    functionName: string,
    invocation?: ODataFunctionInvocation,
    options?: ODataRequestOptions,
  ) => Promise<TResult>
}

/** Entity-set client that mutates non-contained relationships through OData `$ref`. */
export interface ODataNavigationReferenceEntitySet<T = any> extends ODataEntitySet<T> {
  readonly supportsNavigationReferences: true
  /** Adds an existing entity to a non-contained navigation through OData `$ref`. */
  linkNavigation: (
    source: ODataNavigationSource,
    navigationPath: readonly string[],
    targetEntitySet: string,
    targetKey: ODataKey,
    options?: ODataRequestOptions,
  ) => Promise<unknown>
  /** Removes an existing entity link without deleting the target entity. */
  unlinkNavigation: (
    source: ODataNavigationSource,
    navigationPath: readonly string[],
    targetKey: ODataKey,
    options?: ODataRequestOptions,
  ) => Promise<unknown>
}

/** Entity-set client that preserves response metadata from OData `$ref` writes. */
export interface ODataNavigationReferenceResponseEntitySet<T = any> extends ODataNavigationReferenceEntitySet<T> {
  readonly supportsNavigationReferenceResponses: true
  /** Adds an existing relationship while preserving optional backend feedback. */
  linkNavigationWithResponse: <TResult = unknown>(
    source: ODataNavigationSource,
    navigationPath: readonly string[],
    targetEntitySet: string,
    targetKey: ODataKey,
    options?: ODataRequestOptions,
  ) => Promise<ODataMutationResponse<TResult>>
  /** Removes an existing relationship while preserving optional backend feedback. */
  unlinkNavigationWithResponse: <TResult = unknown>(
    source: ODataNavigationSource,
    navigationPath: readonly string[],
    targetKey: ODataKey,
    options?: ODataRequestOptions,
  ) => Promise<ODataMutationResponse<TResult>>
}

/** Entity-set client with explicit SAP Gateway OData V2 `$links` writes. */
export interface ODataV2NavigationReferenceEntitySet<T = any> extends ODataEntitySet<T> {
  readonly supportsV2NavigationReferences: true
  /** Adds an existing entity through a V2 `$links` URI and `uri` body. */
  linkNavigationV2: (
    source: ODataNavigationSource,
    navigationPath: readonly string[],
    targetEntitySet: string,
    targetKey: ODataKey,
    options?: ODataRequestOptions,
  ) => Promise<unknown>
  /** Removes an existing entity relationship through a V2 `$links` URI. */
  unlinkNavigationV2: (
    source: ODataNavigationSource,
    navigationPath: readonly string[],
    targetKey: ODataKey,
    options?: ODataRequestOptions,
  ) => Promise<unknown>
  /** Adds a V2 relationship while preserving optional backend feedback. */
  linkNavigationV2WithResponse: <TResult = unknown>(
    source: ODataNavigationSource,
    navigationPath: readonly string[],
    targetEntitySet: string,
    targetKey: ODataKey,
    options?: ODataRequestOptions,
  ) => Promise<ODataMutationResponse<TResult>>
  /** Removes a V2 relationship while preserving optional backend feedback. */
  unlinkNavigationV2WithResponse: <TResult = unknown>(
    source: ODataNavigationSource,
    navigationPath: readonly string[],
    targetKey: ODataKey,
    options?: ODataRequestOptions,
  ) => Promise<ODataMutationResponse<TResult>>
}

/**
 * Entity-set client with explicit, SSR-safe collection page reads. This
 * extends the original entity-set contract without making existing structural
 * implementations of `ODataEntitySet` add new required methods.
 */
export interface ODataPagedEntitySet<T = any> extends ODataEntitySet<T> {
  readonly supportsCollectionPages: true
  /**
   * Fetches entities and preserves an OData V2 `__count` or V4 `@odata.count`
   * in an SSR-safe object shape.
   */
  listPage: (query?: ODataQuery<T>, options?: any) => ODataAsyncDataPromise<ODataCollectionPage<T>>
  /** Imperative counterpart to `listPage`. */
  fetchPage: (query?: ODataQuery<T>, options?: ODataRequestOptions) => Promise<ODataCollectionPage<T>>
  /**
   * Reads a related collection through Nuxt AsyncData. The caller supplies the
   * related result model because a navigation path can target another entity
   * type than the root entity set.
   */
  listNavigation: <TResult = unknown>(
    source: ODataNavigationSource,
    navigationPath: string | readonly string[],
    query?: ODataQuery<TResult>,
    options?: any,
  ) => ODataAsyncDataPromise<TResult[]>
}

/** Entity-set client with safe server-driven paging support. */
export interface ODataContinuationEntitySet<T = any> extends ODataPagedEntitySet<T> {
  readonly supportsContinuations: true
  /** Reads the next page through Nuxt AsyncData on the current entity set. */
  listNextPage: (
    continuation: ODataContinuation,
    options?: any,
  ) => ODataAsyncDataPromise<ODataCollectionPage<T>>
  /** Imperatively reads the next page on the current entity set. */
  fetchNextPage: (
    continuation: ODataContinuation,
    options?: ODataRequestOptions,
  ) => Promise<ODataCollectionPage<T>>
  /** Reads a page from a related collection through Nuxt AsyncData. */
  listNavigationPage: <TResult = unknown>(
    source: ODataNavigationSource,
    navigationPath: string | readonly string[],
    query?: ODataQuery<TResult>,
    options?: any,
  ) => ODataAsyncDataPromise<ODataCollectionPage<TResult>>
  /** Imperative counterpart to `listNavigationPage`. */
  fetchNavigationPage: <TResult = unknown>(
    source: ODataNavigationSource,
    navigationPath: string | readonly string[],
    query?: ODataQuery<TResult>,
    options?: ODataRequestOptions,
  ) => Promise<ODataCollectionPage<TResult>>
  /** Continues a related collection through Nuxt AsyncData. */
  listNavigationNextPage: <TResult = unknown>(
    source: ODataNavigationSource,
    navigationPath: string | readonly string[],
    continuation: ODataContinuation,
    options?: any,
  ) => ODataAsyncDataPromise<ODataCollectionPage<TResult>>
  /** Imperatively continues a related collection on the same navigation path. */
  fetchNavigationNextPage: <TResult = unknown>(
    source: ODataNavigationSource,
    navigationPath: string | readonly string[],
    continuation: ODataContinuation,
    options?: ODataRequestOptions,
  ) => Promise<ODataCollectionPage<TResult>>
}

/**
 * Entity-set client with explicit access to optimistic-concurrency metadata.
 * Kept separate so existing structural `ODataPagedEntitySet` implementations
 * remain source-compatible.
 */
export interface ODataVersionedEntitySet<T = any> extends ODataPagedEntitySet<T> {
  readonly supportsEntityResponses: true
  /**
   * Imperatively reads one entity and preserves its ETag for a subsequent
   * conditional mutation. Existing `fetchOne` remains body-only.
   */
  fetchOneWithResponse: (
    key: ODataKey,
    query?: ODataQuery<T>,
    options?: ODataRequestOptions,
  ) => Promise<ODataEntityResponse<T>>
}

/** Entity-set client that can follow server-issued collection delta links. */
export interface ODataDeltaEntitySet<T = any> extends ODataContinuationEntitySet<T> {
  readonly supportsDeltaLinks: true
  /** Reads changes since a previous root collection snapshot through Nuxt AsyncData. */
  listDelta: (
    delta: ODataDelta,
    options?: any,
  ) => ODataAsyncDataPromise<ODataDeltaPage<T>>
  /** Imperatively reads changes since a previous root collection snapshot. */
  fetchDelta: (
    delta: ODataDelta,
    options?: ODataRequestOptions,
  ) => Promise<ODataDeltaPage<T>>
  /** Reads changes since a previous related-collection snapshot through Nuxt AsyncData. */
  listNavigationDelta: <TResult = unknown>(
    source: ODataNavigationSource,
    navigationPath: string | readonly string[],
    delta: ODataDelta,
    options?: any,
  ) => ODataAsyncDataPromise<ODataDeltaPage<TResult>>
  /** Imperatively reads changes since a previous related-collection snapshot. */
  fetchNavigationDelta: <TResult = unknown>(
    source: ODataNavigationSource,
    navigationPath: string | readonly string[],
    delta: ODataDelta,
    options?: ODataRequestOptions,
  ) => Promise<ODataDeltaPage<TResult>>
}

/** Exact related-entity read below a root or contained entity. */
export interface ODataNavigationEntityRead<TResult = unknown> {
  readonly source: ODataNavigationSource
  readonly navigationPath: string | readonly string[]
  /** Key of one collection member; omit for a single-valued navigation. */
  readonly targetKey?: ODataKey
  readonly query?: ODataQuery<TResult>
}

/** Entity-set client that preserves response metadata from related entities. */
export interface ODataVersionedNavigationEntitySet<T = any> extends ODataVersionedEntitySet<T> {
  readonly supportsNavigationEntityResponses: true
  /** Reads one related entity and preserves its ETag for a conditional mutation. */
  fetchNavigationOneWithResponse: <TResult = unknown>(
    request: ODataNavigationEntityRead<TResult>,
    options?: ODataRequestOptions,
  ) => Promise<ODataEntityResponse<TResult>>
}

/** Entity-set client that preserves response metadata for exact contained entities. */
export interface ODataContainedEntityResponseSet<T = any> extends ODataEntitySet<T> {
  readonly supportsContainedEntityResponses: true
  /** Reads one exact contained entity without serializing its resource path in the caller. */
  fetchContainedOneWithResponse: <TResult = T>(
    source: ODataContainedEntitySource,
    query?: ODataQuery<TResult>,
    options?: ODataRequestOptions,
  ) => Promise<ODataEntityResponse<TResult>>
}

/**
 * Entity-set client with an explicit optimistic-concurrency mutation path.
 * Kept separate so structural implementations of `ODataVersionedEntitySet`
 * remain source-compatible.
 */
export interface ODataConcurrencyEntitySet<T = any> extends ODataVersionedEntitySet<T> {
  readonly supportsOptimisticConcurrency: true
  /**
   * Conditionally updates one entity while preserving the response ETag.
   * Existing `update` remains body-only and source-compatible.
   */
  updateWithResponse: (
    key: ODataKey,
    body: Partial<T>,
    options?: ODataRequestOptions,
  ) => Promise<ODataMutationResponse<T>>
  /** Updates a related entity while preserving its optional next ETag. */
  updateNavigationWithResponse: <TResult = unknown>(
    source: ODataNavigationSource,
    navigationPath: readonly string[],
    update: ODataNavigationUpdate,
    options?: ODataRequestOptions,
  ) => Promise<ODataMutationResponse<TResult>>
}

/** Entity-set client with explicit SAP Gateway OData V2 MERGE updates. */
export interface ODataMergeEntitySet<T = any> extends ODataConcurrencyEntitySet<T> {
  readonly supportsMerge: true
  /** Performs an explicit SAP Gateway OData V2 MERGE update. */
  merge: (key: ODataKey, body: Partial<T>, options?: ODataRequestOptions) => Promise<T>
  /** Performs MERGE and preserves its optional representation and next ETag. */
  mergeWithResponse: (
    key: ODataKey,
    body: Partial<T>,
    options?: ODataRequestOptions,
  ) => Promise<ODataMutationResponse<T>>
}

/** Entity-set client with explicit SAP Gateway OData V2 navigation MERGE updates. */
export interface ODataNavigationMergeEntitySet<T = any> extends ODataMergeEntitySet<T> {
  readonly supportsNavigationMerge: true
  /** Performs MERGE against a to-one navigation or one keyed related entity. */
  mergeNavigation: <TResult = unknown>(
    source: ODataNavigationSource,
    navigationPath: readonly string[],
    update: ODataNavigationUpdate,
    options?: ODataRequestOptions,
  ) => Promise<TResult>
  /** Performs navigation MERGE and preserves its optional representation and next ETag. */
  mergeNavigationWithResponse: <TResult = unknown>(
    source: ODataNavigationSource,
    navigationPath: readonly string[],
    update: ODataNavigationUpdate,
    options?: ODataRequestOptions,
  ) => Promise<ODataMutationResponse<TResult>>
}

/** Entity-set client with explicit create response metadata. */
export interface ODataCreateEntitySet<T = any> extends ODataEntitySet<T> {
  readonly supportsCreateResponses: true
  /**
   * Creates an entity while preserving its optional representation, ETag, and
   * service-advertised identity. This supports `Prefer: return=minimal`.
   */
  createWithResponse: (
    body: Partial<T>,
    options?: ODataRequestOptions,
  ) => Promise<ODataCreateResponse<T>>
  /** Creates a related entity while preserving a possibly bodyless response. */
  createNavigationWithResponse: <TResult = unknown>(
    source: ODataNavigationSource,
    navigationPath: readonly string[],
    body: Readonly<Record<string, unknown>>,
    options?: ODataRequestOptions,
  ) => Promise<ODataCreateResponse<TResult>>
}

/** Entity-set client that preserves response metadata from OData actions. */
export interface ODataActionResponseEntitySet<T = any> extends ODataEntitySet<T> {
  readonly supportsActionResponses: true
  /**
   * Invokes an OData action while preserving its optional representation,
   * response ETag, advertised location, and legacy SAP Gateway message header.
   */
  invokeWithResponse: <TResult = unknown, TParameters = Record<string, unknown>>(
    action: string,
    invocation?: ODataActionInvocation<TParameters>,
    options?: ODataRequestOptions,
  ) => Promise<ODataActionResponse<TResult>>
}

/** Entity-set client that preserves response metadata from OData deletes. */
export interface ODataDeleteResponseEntitySet<T = any> extends ODataEntitySet<T> {
  readonly supportsDeleteResponses: true
  /** Deletes an entity while preserving optional response metadata. */
  removeWithResponse: (
    key: ODataKey,
    options?: ODataRequestOptions,
  ) => Promise<ODataDeleteResponse<T>>
  /** Deletes a related entity while preserving optional response metadata. */
  removeNavigationWithResponse: <TResult = unknown>(
    source: ODataNavigationSource,
    navigationPath: readonly string[],
    targetKey: ODataKey,
    options?: ODataRequestOptions,
  ) => Promise<ODataDeleteResponse<TResult>>
}

/** Entity-set client with imperative OData media-stream reads and replacements. */
export interface ODataMediaEntitySet<T = any> extends ODataEntitySet<T> {
  readonly supportsMediaStreams: true
  /** Creates a media entity by posting its initial default stream. */
  createMedia: (
    body: ArrayBuffer | Uint8Array,
    options: ODataMediaCreateOptions,
  ) => Promise<ODataMediaCreateResponse<T>>
  /**
   * Creates a contained media entity through a collection-valued navigation
   * by posting its initial default stream.
   */
  createNavigationMedia: <TResult = unknown>(
    source: ODataNavigationSource,
    navigationPath: readonly string[],
    body: ArrayBuffer | Uint8Array,
    options: ODataMediaCreateOptions,
  ) => Promise<ODataMediaCreateResponse<TResult>>
  /** Reads a media entity or named `Edm.Stream` property through `$value`. */
  fetchMedia: (
    key: ODataNavigationSource,
    options?: ODataMediaRequestOptions,
  ) => Promise<ODataMediaResponse>
  /** Replaces a media entity or named `Edm.Stream` property through `$value`. */
  updateMedia: (
    key: ODataNavigationSource,
    body: ArrayBuffer | Uint8Array,
    options: ODataMediaUpdateOptions,
  ) => Promise<ODataMediaMutationResponse>
}

/** Complete entity-set capability implemented by the generated ODX client. */
export type ODataRuntimeEntitySet<T = any>
  = ODataNavigationMergeEntitySet<T>
    & { readonly supportsTypedEntityKeys: true }
    & ODataVersionedNavigationEntitySet<T>
    & ODataContainedEntityResponseSet<T>
    & ODataActionResponseEntitySet<T>
    & ODataDeleteResponseEntitySet<T>
    & ODataDeltaEntitySet<T>
    & ODataCreateEntitySet<T>
    & ODataMediaEntitySet<T>
    & ODataNavigationReferenceResponseEntitySet<T>
    & ODataV2NavigationReferenceEntitySet<T>

/** Describes an update target below a parent entity navigation path. */
export interface ODataNavigationUpdate {
  /** Update payload for the related entity. */
  body: Readonly<Record<string, unknown>>
  /** Related entity key for a collection navigation; omit for a to-one navigation. */
  targetKey?: ODataKey
}

/** Updates an entity as one member of an atomic OData changeset. */
export interface ODataAtomicUpdate {
  readonly kind: 'update'
  readonly entitySet: string
  readonly key: ODataKey
  readonly body: Readonly<Record<string, unknown>>
  readonly headers?: Readonly<Record<string, string>>
}

/** Updates a related entity as one member of an atomic OData changeset. */
export interface ODataAtomicNavigationUpdate {
  readonly kind: 'update-navigation'
  readonly entitySet: string
  readonly key: ODataNavigationSource
  readonly navigationPath: readonly string[]
  readonly targetKey?: ODataKey
  readonly body: Readonly<Record<string, unknown>>
  readonly headers?: Readonly<Record<string, string>>
}

/** Creates a related entity as one member of an atomic OData changeset. */
export interface ODataAtomicNavigationCreate {
  readonly kind: 'create-navigation'
  readonly entitySet: string
  readonly key: ODataNavigationSource
  readonly navigationPath: readonly string[]
  readonly body: Readonly<Record<string, unknown>>
  readonly headers?: Readonly<Record<string, string>>
}

/** Deletes a related entity as one member of an atomic OData changeset. */
export interface ODataAtomicNavigationDelete {
  readonly kind: 'delete-navigation'
  readonly entitySet: string
  readonly key: ODataNavigationSource
  readonly navigationPath: readonly string[]
  readonly targetKey: ODataKey
  readonly headers?: Readonly<Record<string, string>>
}

/** Creates a root entity as one member of an atomic OData changeset. */
export interface ODataAtomicCreate {
  readonly kind: 'create'
  readonly entitySet: string
  readonly body: Readonly<Record<string, unknown>>
  readonly headers?: Readonly<Record<string, string>>
}

/** Deletes a root entity as one member of an atomic OData changeset. */
export interface ODataAtomicDelete {
  readonly kind: 'delete'
  readonly entitySet: string
  readonly key: ODataKey
  readonly headers?: Readonly<Record<string, string>>
}

/** Replaces an entity stream as one member of an atomic OData changeset. */
export interface ODataAtomicMediaUpdate {
  readonly kind: 'update-media'
  readonly entitySet: string
  readonly key: ODataNavigationSource
  readonly body: ArrayBuffer | Uint8Array
  readonly contentType: string
  /** Named `Edm.Stream` property; omit for a media entity's default stream. */
  readonly streamProperty?: string
  readonly headers?: Readonly<Record<string, string>>
}

/** Adds an existing entity relationship as one member of an atomic changeset. */
export interface ODataAtomicNavigationLink {
  readonly kind: 'link-navigation'
  readonly entitySet: string
  readonly key: ODataNavigationSource
  readonly navigationPath: readonly string[]
  readonly targetEntitySet: string
  readonly targetKey: ODataKey
  readonly headers?: Readonly<Record<string, string>>
}

/** Removes an entity relationship without deleting either entity. */
export interface ODataAtomicNavigationUnlink {
  readonly kind: 'unlink-navigation'
  readonly entitySet: string
  readonly key: ODataNavigationSource
  readonly navigationPath: readonly string[]
  readonly targetKey: ODataKey
  readonly headers?: Readonly<Record<string, string>>
}

/** Invokes an OData action as one member of an atomic changeset. */
export type ODataAtomicAction
  = | {
    readonly kind: 'action'
    readonly scope: 'service'
    readonly action: string
    readonly parameters?: Readonly<Record<string, unknown>>
    readonly headers?: Readonly<Record<string, string>>
  }
  | {
    readonly kind: 'action'
    readonly scope: 'collection'
    readonly entitySet: string
    readonly action: string
    readonly parameters?: Readonly<Record<string, unknown>>
    readonly headers?: Readonly<Record<string, string>>
  }
  | {
    readonly kind: 'action'
    readonly scope: 'entity'
    readonly entitySet: string
    readonly key: ODataNavigationSource
    readonly action: string
    readonly parameters?: Readonly<Record<string, unknown>>
    readonly headers?: Readonly<Record<string, string>>
  }

/** A mutation supported by the typed service-level atomic changeset API. */
export type ODataAtomicMutation
  = | ODataAtomicAction
    | ODataAtomicCreate
    | ODataAtomicDelete
    | ODataAtomicMediaUpdate
    | ODataAtomicUpdate
    | ODataAtomicNavigationCreate
    | ODataAtomicNavigationDelete
    | ODataAtomicNavigationLink
    | ODataAtomicNavigationUnlink
    | ODataAtomicNavigationUpdate

/** Bounded SAP Gateway V2 changeset members with explicit method semantics. */
export type ODataV2AtomicMutation
  = | ODataV2AtomicFunctionImport
    | ODataAtomicCreate
    | ODataAtomicDelete
    | ODataAtomicUpdate
    | ODataAtomicNavigationCreate
    | ODataAtomicNavigationDelete
    | ODataAtomicNavigationLink
    | ODataAtomicNavigationUnlink
    | ODataAtomicNavigationUpdate

/**
 * Generic OData Service interface.
 * E: Union of available entity set names.
 * M: Mapping of entity set names to their model types.
 */
type ODataServiceContract<
  E extends string,
  M extends Record<string, any>,
  TEntitySet extends ODataEntitySet<any>,
> = {
  /** Advertises independent structured GET operations inside one OData batch. */
  readonly supportsBatchReads?: true
  /** Advertises SAP Gateway V2 headers for independent read batches. */
  readonly supportsV2BatchReads?: true
  /** Advertises typed OData action members inside atomic changesets. */
  readonly supportsAtomicActionChangesets?: true
  /** Advertises binary media-stream members inside atomic changesets. */
  readonly supportsAtomicMediaChangesets?: true
  /** Advertises multiple independent changesets inside one OData batch. */
  readonly supportsBatchChangeSets?: true
  /** Advertises multiple independent SAP Gateway V2 changesets inside one batch. */
  readonly supportsV2BatchChangeSets?: true
  /** Advertises bounded SAP Gateway V2 root/navigation MERGE changesets. */
  readonly supportsV2AtomicChangesets?: true
  /** Advertises POST/DELETE navigation members in SAP Gateway V2 changesets. */
  readonly supportsV2AtomicNavigationMutations?: true
  /** Advertises `$links` relationship members in SAP Gateway V2 changesets. */
  readonly supportsV2AtomicNavigationReferences?: true
  /** Advertises explicit POST FunctionImport members in SAP Gateway V2 changesets. */
  readonly supportsV2AtomicActionChangesets?: true
  /** Advertises root entity POST/DELETE members in SAP Gateway V2 changesets. */
  readonly supportsV2AtomicRootMutations?: true
  /**
   * Accesses a specific entity set of the service.
   */
  entitySet: <Name extends E>(name: Name) => ODataEntitySetWithModel<TEntitySet, Name extends keyof M ? M[Name] : any>
  /** Invokes a service-level unbound OData action. */
  invoke: ODataEntitySet<never>['invoke']
  /** Advertises response-aware service-level action invocation. */
  readonly supportsActionResponses?: true
  /** Invokes a service-level action while preserving response metadata. */
  invokeWithResponse?: ODataActionResponseEntitySet<never>['invokeWithResponse']
  /** Invokes an unbound OData function. */
  invokeFunction: ODataEntitySet<never>['invokeFunction']
  /**
   * Executes one or more mutations as a single atomic OData changeset.
   * The promise rejects when the server rejects any changeset member.
   */
  changeSet: (
    mutations: readonly ODataAtomicMutation[],
    options?: ODataRequestOptions,
  ) => Promise<readonly import('./odata-changeset').ODataChangeSetResponse[]>
  /** Executes bounded root and navigation members as one SAP Gateway V2 changeset. */
  v2ChangeSet?: (
    mutations: readonly ODataV2AtomicMutation[],
    options?: ODataRequestOptions,
  ) => Promise<readonly import('./odata-changeset').ODataChangeSetResponse[]>
  /**
   * Executes independent mutation groups in one batch without collapsing
   * successful groups when another changeset fails.
   */
  batchChangeSets?: (
    changeSets: readonly (readonly ODataAtomicMutation[])[],
    options?: ODataRequestOptions,
  ) => Promise<readonly import('./odata-changeset').ODataBatchChangeSetResult[]>
  /** Executes independent structured reads in one OData V4 batch. */
  batchReads?: (
    reads: readonly ODataBatchRead[],
    options?: ODataRequestOptions,
  ) => Promise<readonly ODataBatchReadResult[]>
  /** Executes independent structured reads in one SAP Gateway V2 batch. */
  v2BatchReads?: (
    reads: readonly ODataBatchRead[],
    options?: ODataRequestOptions,
  ) => Promise<readonly ODataBatchReadResult[]>
  /** Executes independent SAP Gateway V2 mutation groups in one batch. */
  v2BatchChangeSets?: (
    changeSets: readonly (readonly ODataV2AtomicMutation[])[],
    options?: ODataRequestOptions,
  ) => Promise<readonly import('./odata-changeset').ODataBatchChangeSetResult[]>
} & {
  /**
   * Direct access to entity sets via properties.
   */
  [K in E]: ODataEntitySetWithModel<TEntitySet, K extends keyof M ? M[K] : any>
}

type ODataEntitySetWithModel<TEntitySet extends ODataEntitySet<any>, TModel>
  = TEntitySet extends ODataRuntimeEntitySet<any>
    ? ODataRuntimeEntitySet<TModel>
    : TEntitySet extends ODataNavigationMergeEntitySet<any>
      ? ODataNavigationMergeEntitySet<TModel>
      : TEntitySet extends ODataMergeEntitySet<any>
        ? ODataMergeEntitySet<TModel>
        : TEntitySet extends ODataDeleteResponseEntitySet<any>
          ? ODataDeleteResponseEntitySet<TModel>
          : TEntitySet extends ODataActionResponseEntitySet<any>
            ? ODataActionResponseEntitySet<TModel>
            : TEntitySet extends ODataCreateEntitySet<any>
              ? ODataCreateEntitySet<TModel>
              : TEntitySet extends ODataDeltaEntitySet<any>
                ? ODataDeltaEntitySet<TModel>
                : TEntitySet extends ODataContinuationEntitySet<any>
                  ? ODataContinuationEntitySet<TModel>
                  : TEntitySet extends ODataConcurrencyEntitySet<any>
                    ? ODataConcurrencyEntitySet<TModel>
                    : TEntitySet extends ODataVersionedNavigationEntitySet<any>
                      ? ODataVersionedNavigationEntitySet<TModel>
                      : TEntitySet extends ODataVersionedEntitySet<any>
                        ? ODataVersionedEntitySet<TModel>
                        : TEntitySet extends ODataV2NavigationReferenceEntitySet<any>
                          ? ODataV2NavigationReferenceEntitySet<TModel>
                          : TEntitySet extends ODataNavigationReferenceResponseEntitySet<any>
                            ? ODataNavigationReferenceResponseEntitySet<TModel>
                            : TEntitySet extends ODataNavigationReferenceEntitySet<any>
                              ? ODataNavigationReferenceEntitySet<TModel>
                              : TEntitySet extends ODataPagedEntitySet<any>
                                ? ODataPagedEntitySet<TModel>
                                : ODataEntitySet<TModel>

export type ODataService<E extends string = string, M extends Record<string, any> = any>
  = ODataServiceContract<E, M, ODataEntitySet<any>>

/** OData service with explicit V2 FunctionImport invocation support. */
export type ODataV2FunctionImportService<E extends string = string, M extends Record<string, any> = any>
  = ODataServiceContract<E, M, ODataEntitySet<any>> & ODataV2FunctionImportCapability

/** OData V2 FunctionImport service that preserves optional response metadata. */
export type ODataV2FunctionImportResponseService<E extends string = string, M extends Record<string, any> = any>
  = ODataServiceContract<E, M, ODataEntitySet<any>> & ODataV2FunctionImportResponseCapability

/**
 * OData service whose entity sets expose explicit collection-page reads.
 * Kept separate so structural implementations of `ODataService` remain valid.
 */
export type ODataPagedService<E extends string = string, M extends Record<string, any> = any>
  = ODataServiceContract<E, M, ODataPagedEntitySet<any>>

/** OData service whose entity sets can follow server-issued delta links. */
export type ODataDeltaService<E extends string = string, M extends Record<string, any> = any>
  = ODataServiceContract<E, M, ODataDeltaEntitySet<any>>

/** OData service whose entity sets expose explicit entity response metadata. */
export type ODataVersionedService<E extends string = string, M extends Record<string, any> = any>
  = ODataServiceContract<E, M, ODataVersionedEntitySet<any>>

/** OData service whose entity sets preserve related-entity response metadata. */
export type ODataVersionedNavigationService<E extends string = string, M extends Record<string, any> = any>
  = ODataServiceContract<E, M, ODataVersionedNavigationEntitySet<any>>

/** OData service with explicit optimistic-concurrency mutation responses. */
export type ODataConcurrencyService<E extends string = string, M extends Record<string, any> = any>
  = ODataServiceContract<E, M, ODataConcurrencyEntitySet<any>>

/** OData service whose entity sets expose explicit create response metadata. */
export type ODataCreateService<E extends string = string, M extends Record<string, any> = any>
  = ODataServiceContract<E, M, ODataCreateEntitySet<any>>

/** OData service with response-aware action invocation. */
export type ODataActionResponseService<E extends string = string, M extends Record<string, any> = any>
  = ODataServiceContract<E, M, ODataActionResponseEntitySet<any>> & {
    readonly supportsActionResponses: true
    invokeWithResponse: ODataActionResponseEntitySet<never>['invokeWithResponse']
  }

/** OData service whose entity sets preserve delete response metadata. */
export type ODataDeleteResponseService<E extends string = string, M extends Record<string, any> = any>
  = ODataServiceContract<E, M, ODataDeleteResponseEntitySet<any>>

/** OData service whose entity sets expose explicit SAP Gateway MERGE updates. */
export type ODataMergeService<E extends string = string, M extends Record<string, any> = any>
  = ODataServiceContract<E, M, ODataMergeEntitySet<any>>

/** OData service whose entity sets expose explicit SAP Gateway navigation MERGE updates. */
export type ODataNavigationMergeService<E extends string = string, M extends Record<string, any> = any>
  = ODataServiceContract<E, M, ODataNavigationMergeEntitySet<any>>

/** OData service that can link and unlink existing related entities. */
export type ODataNavigationReferenceService<E extends string = string, M extends Record<string, any> = any>
  = ODataServiceContract<E, M, ODataNavigationReferenceEntitySet<any>>

/** OData service that preserves response metadata from relationship writes. */
export type ODataNavigationReferenceResponseService<E extends string = string, M extends Record<string, any> = any>
  = ODataServiceContract<E, M, ODataNavigationReferenceResponseEntitySet<any>>

/** OData service whose entity sets expose explicit SAP Gateway V2 `$links` writes. */
export type ODataV2NavigationReferenceService<E extends string = string, M extends Record<string, any> = any>
  = ODataServiceContract<E, M, ODataV2NavigationReferenceEntitySet<any>>

/** Complete service capability implemented by the generated ODX client. */
export type ODataRuntimeService<E extends string = string, M extends Record<string, any> = any>
  = ODataServiceContract<E, M, ODataRuntimeEntitySet<any>> & ODataV2FunctionImportResponseCapability & {
    readonly supportsTypedEntityKeys: true
    readonly supportsActionResponses: true
    invokeWithResponse: ODataActionResponseEntitySet<never>['invokeWithResponse']
  }

/**
 * Global registry for OData services.
 * Can be augmented by generated types.
 */
export interface ODataServiceRegistry {}

export type RegisteredServiceNames = keyof ODataServiceRegistry | (string & {})

export interface ODataProxyConfig {
  services: ODataServiceConfig[]
  buildDir: string
  rootDir: string
  destination?: string
  headers?: Record<string, string>
  forwardAuthHeader?: boolean
  rejectUnauthorized?: boolean
  auth?: {
    username?: string
    password?: string
    bearerToken?: string
    mockUserCompanies?: Array<{ company: string, source: string }>
  }
  basePath: string
  mode: string
  defaultProxyMode?: 'stream' | 'buffer'
  /**
   * Optional host-specific hook dispatcher. The proxy package supplies the
   * concrete Nitro/Hookable type without coupling core to a server framework.
   */
  hooks?: unknown
  telemetry?: {
    enabled?: boolean
  }
  security?: {
    /**
     * Enable SAP XSUAA token validation in the Node.js Nitro host.
     * This adapter is opt-in so portable Nitro targets do not bundle the
     * Node-only SAP security SDK.
     */
    sapXsuaa?: boolean
  }

  devtools?: {
    enabled?: boolean
    maxLogs?: number
    logPayloads?: boolean
    maxPayloadBytes?: number
    logStore?: OdxRuntimeLogStoreConfig
  }
}

export interface OdxRuntimeLogStoreConfig {
  /**
   * `memory` keeps logs in process memory. `sql` enables persistent storage
   * through the proxy-owned database adapter.
   * @default 'memory'
   */
  provider?: 'memory' | 'sql'
  sql?: {
    /**
     * SQL connector used by the proxy-owned persistent log adapter.
     * @default inferred from `url` or `path`
     */
    connector?: 'postgresql' | 'sqlite'
    /**
     * Database connection URL for network SQL providers such as PostgreSQL.
     */
    url?: string
    /**
     * Local SQLite file path for development or explicit single-instance demos.
     */
    path?: string
  }
}

export interface ODataExplorerHostCapabilities {
  metadataRefresh: boolean
  sdkGeneration: boolean
  /** Whether this host exposes the development-only generated-types endpoint. */
  generatedTypes: boolean
}

export interface ODataExplorerServiceCapabilities extends ODataExplorerHostCapabilities {
  /** Static method restrictions only; server hooks/auth/backend still decide. */
  dataMethods: string[]
}

export interface ODataExplorerServiceInfo {
  name: string
  route?: string
  icon?: string
  strategy?: 'proxied' | 'direct'
  proxyMode?: 'stream' | 'buffer'
  entities?: EntityMapping[]
  isGenerated?: boolean
  version?: 'v2' | 'v4' | null
  metadata?: ODataExplorerMetadataState
  capabilities?: ODataExplorerServiceCapabilities
}

export interface ODataExplorerMetadataState {
  status: 'available' | 'stale' | 'missing'
  source: 'remote' | 'cache' | 'local' | null
  stale: boolean
  staleReason: string | null
  refreshedAt: string | null
  timestamp: number | null
  hash: string | null
  bytes: number | null
  message?: string
}

/** SDK generation failed after the metadata refresh operation completed. */
export interface ODataExplorerGenerationFailure extends Pick<ODataExplorerMetadataState, 'source' | 'stale' | 'staleReason' | 'refreshedAt' | 'timestamp' | 'hash' | 'bytes'> {
  success: false
  operation: 'sdk-generation'
  generated: false
  metadataRefreshed: true
  service: string
  error: string
}

export interface ODataExplorerConfigResponse {
  basePath: string
  mode: string
  services: ODataExplorerServiceInfo[]
  capabilities?: ODataExplorerHostCapabilities
  forwardAuthHeader?: boolean
  versions?: {
    node: string
    module: string
  }
}

export interface ODataPublicServiceConfig {
  name: string
  strategy?: 'proxied' | 'direct'
  route?: string
  /** Required in browser runtime config only for direct services. */
  url?: string
}

export interface ODataPublicConfig {
  basePath?: string
  mode?: string
  services?: ODataPublicServiceConfig[]
}

export interface ModuleOptions {
  /**
   * The Nitro route prefix where the proxy handlers are mounted.
   * @default '/api/odx'
   */
  basePath?: string
  /**
   * The generation mode.
   * @default 'sdk'
   */
  mode?: 'sdk'
  /**
   * Default response handling mode for the proxy.
   * @default 'stream'
   */
  defaultProxyMode?: 'stream' | 'buffer'
  destination?: string
  auth?: {
    username?: string
    password?: string
    bearerToken?: string
    mockUserCompanies?: Array<{ company: string, source: string }>
  }
  headers?: Record<string, string>
  /**
   * Whether to reject unauthorized TLS certificates.
   * @default true
   */
  rejectUnauthorized?: boolean
  /**
   * Whether to forward the Authorization header to the OData backend.
   * @default true
   */
  forwardAuthHeader?: boolean
  /**
   * List of OData services to configure.
   * @default []
   */
  services?: ODataServiceConfig[]
  /**
   * Local EDMX files for Nuxt SDK generation, keyed by resolved service name.
   * Paths are relative to the Nuxt project root unless absolute.
   */
  metadataFiles?: Record<string, string>
  buildDir?: string
  rootDir?: string
  btpConfigService?: string
  telemetry?: {
    /**
     * Publish privacy-safe completed-request summaries to the host hook.
     * @default false
     */
    enabled?: boolean
  }
  security?: {
    /**
     * Enable SAP XSUAA token validation in the Node.js Nitro host.
     * Requires `@sap/xsenv` and `@sap/xssec` and must not be enabled for
     * non-Node deployment targets.
     * @default false
     */
    sapXsuaa?: boolean
  }

  devtools?: {
    /** @default true */
    enabled?: boolean
    /** @default 100 */
    maxLogs?: number
    /**
     * Store bounded request and response payload previews in development logs.
     * Production proxy tracing remains disabled by default.
     * @default true
     */
    logPayloads?: boolean
    /**
     * Maximum serialized bytes retained for each logged request/response payload.
     * Larger payloads are replaced with a truncated preview marker.
     * @default 32768
     */
    maxPayloadBytes?: number
    logStore?: OdxRuntimeLogStoreConfig
  }
}

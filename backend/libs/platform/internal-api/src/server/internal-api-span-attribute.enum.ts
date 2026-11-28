/** Attributes of the server span of each call. */
export enum InternalApiSpanAttribute {
  /** RPC system (OpenTelemetry semantic conventions). */
  RpcSystem = 'rpc.system',
  /** Operation id. */
  RpcMethod = 'rpc.method',
  /** Service that made the call, when its identity was authenticated. */
  CallerService = 'platform.call.caller',
  /** `CallOutcomeKind` of the call. */
  Outcome = 'platform.call.outcome',
}

/** Value of `rpc.system` for internal API calls. */
export enum InternalApiRpcSystem {
  Value = 'platform.internal-api',
}

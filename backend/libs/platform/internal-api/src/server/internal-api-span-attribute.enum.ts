/** Attributes of the server span of each RPC. */
export enum InternalApiSpanAttribute {
  /** RPC system (OpenTelemetry semantic conventions). */
  RpcSystem = 'rpc.system',
  /** RPC id. */
  RpcMethod = 'rpc.method',
  /** Service that made the RPC, when its identity was authenticated. */
  CallerService = 'platform.call.caller',
  /** `RpcOutcomeKind` of the RPC. */
  Outcome = 'platform.call.outcome',
}

/** Value of `rpc.system` for internal API calls. */
export enum InternalApiRpcSystem {
  Value = 'platform.internal-api',
}

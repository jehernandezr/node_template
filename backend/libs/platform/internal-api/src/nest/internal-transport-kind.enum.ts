/** How an RPC reaches the service that owns the RPC. */
export enum InternalTransportKind {
  /** Over signed HTTP to another process. */
  Http = 'http',
  /** Directly to the router of the same process; it is the local mode and the test mode. */
  InProcess = 'in-process',
}

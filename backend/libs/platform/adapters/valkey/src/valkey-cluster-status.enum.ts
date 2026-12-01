/** States of an iovalkey cluster client, as its `status` reports them. */
export enum ValkeyClusterStatus {
  /** Created with `lazyConnect` and not connecting yet. */
  Wait = 'wait',
  /** Reading the slot map from a seed node. */
  Connecting = 'connecting',
  /** Has the slot map and runs the ready check. */
  Connect = 'connect',
  /** Sends commands to the nodes. */
  Ready = 'ready',
  /** Lost the cluster and waits to connect again. */
  Reconnecting = 'reconnecting',
  /** Closed after a failed connect, before it reconnects. */
  Close = 'close',
  /** Closing on request. */
  Disconnecting = 'disconnecting',
  /** Closed for good. */
  End = 'end',
}

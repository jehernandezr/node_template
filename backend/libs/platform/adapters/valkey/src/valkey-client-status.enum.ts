/** States of an iovalkey client, standalone or cluster, as its `status` reports them. */
export enum ValkeyClientStatus {
  /** Created with `lazyConnect` and not connecting yet. */
  Wait = 'wait',
  /** Opening its connection, or reading the slot map from a seed node. */
  Connecting = 'connecting',
  /** Connected and running the ready check. */
  Connect = 'connect',
  /** Sends commands. */
  Ready = 'ready',
  /** Lost its connection and waits to connect again. */
  Reconnecting = 'reconnecting',
  /** Closed after a failed connect, before it reconnects. */
  Close = 'close',
  /** A cluster client closing on request. */
  Disconnecting = 'disconnecting',
  /** Closed for good. */
  End = 'end',
}

/** How a service reaches the saga log. */
export enum SagaLogConnection {
  /** The saga log is the service's own database set: the `sagas` service. */
  Own = 'own',
  /** The saga log of the `sagas` service, through `SAGA_LOG_DB_*`. */
  Configured = 'configured',
}

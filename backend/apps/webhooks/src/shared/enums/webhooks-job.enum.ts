/** webhooks periodic jobs. */
export enum WebhooksJob {
  /** Sends the deliveries whose attempt is due, on every shard. */
  SendDeliveries = 'webhooks.send-deliveries',
}

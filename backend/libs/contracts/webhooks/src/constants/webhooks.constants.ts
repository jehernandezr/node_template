/** Limits of webhooks. Every text and list in the contract is bounded by one of these values. */
export const WebhooksLimits = {
  /** Endpoints a tenant can register. */
  endpointsMax: 20,
  urlMax: 2048,
  descriptionMax: 256,
  /** Random bytes of a signing secret, before its `whsec_` base64 form. */
  secretBytes: 32,
  /** Hours the previous secret still signs after a rotation, so the receiver can switch. */
  previousSecretHours: 24,
  /** Deliveries a list returns, newest first. */
  deliveriesListMax: 50,
  /** Characters of the error kept from a failed attempt. */
  deliveryErrorMax: 256,
} as const;

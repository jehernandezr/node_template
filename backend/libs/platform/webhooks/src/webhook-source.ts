import type { SignatureScheme } from './signature-scheme.ts';

/** A sender of incoming webhooks: its name in the route's `Access.signed`, how it signs and its secrets. */
export interface WebhookSource {
  readonly name: string;
  readonly scheme: SignatureScheme;
  /** Current secrets; two during a rotation. */
  readonly secrets: readonly string[];
  /** How far the signing time may be from now, in seconds, and how long a message id is remembered. */
  readonly toleranceSeconds: number;
}

import {
  EndpointStatus,
  WebhooksLimits,
  type WebhookEventType,
} from '@contracts/webhooks';
import { DurationMs } from '@platform/kernel';
import { EndpointUrlPolicy } from './endpoint-url-policy.ts';

/** The stored state of an endpoint. `secret` and `previousSecret` are plain here; the store seals them. */
export interface WebhookEndpointState {
  readonly id: string;
  readonly tenantId: string;
  readonly url: string;
  readonly eventTypes: readonly WebhookEventType[];
  readonly description: string | null;
  readonly status: EndpointStatus;
  readonly secret: string;
  readonly previousSecret: string | null;
  readonly previousSecretUntil: Date | null;
  readonly createdAt: Date;
  readonly secretRotatedAt: Date;
  /** Since when every delivery has failed; `null` after a success or while nothing failed. */
  readonly failingSince: Date | null;
}

/** What a tenant gives to register an endpoint, with the id and the secret the application chose. */
export interface EndpointRegistration {
  readonly id: string;
  readonly tenantId: string;
  readonly url: string;
  readonly eventTypes: readonly WebhookEventType[];
  readonly description: string | null;
  readonly secret: string;
  readonly at: Date;
}

/**
 * An address a tenant registers to receive some of its events, signed with its secret. After a rotation the previous
 * secret keeps signing for `WebhooksLimits.previousSecretHours`, so the receiver can switch without losing deliveries.
 * An endpoint whose deliveries have all failed for `FAILING_DAYS` days is disabled, as Svix does.
 */
export class WebhookEndpoint {
  /** Days of failed deliveries, with no success between them, after which the endpoint is disabled. */
  static readonly FAILING_DAYS = 5;

  private constructor(private state: WebhookEndpointState) {}

  /**
   * A new active endpoint.
   * @param input Address, events, description, id, secret and time.
   * @returns The endpoint.
   * @throws WebhooksError `WEBHOOKS.ENDPOINT.URL_NOT_ALLOWED` when the address is not public HTTPS.
   */
  static register(input: EndpointRegistration): WebhookEndpoint {
    return new WebhookEndpoint({
      id: input.id,
      tenantId: input.tenantId,
      url: EndpointUrlPolicy.normalize(input.url),
      eventTypes: [...new Set(input.eventTypes)],
      description: input.description,
      status: EndpointStatus.Active,
      secret: input.secret,
      previousSecret: null,
      previousSecretUntil: null,
      createdAt: input.at,
      secretRotatedAt: input.at,
      failingSince: null,
    });
  }

  /**
   * An endpoint read from the store.
   * @param state Its stored state.
   * @returns The endpoint.
   */
  static restore(state: WebhookEndpointState): WebhookEndpoint {
    return new WebhookEndpoint(state);
  }

  /** Identifies the endpoint in its tenant and binds its sealed secrets. */
  get id(): string {
    return this.state.id;
  }

  /**
   * A copy of the state, for the store and the views.
   * @returns The state.
   */
  snapshot(): WebhookEndpointState {
    return { ...this.state, eventTypes: [...this.state.eventTypes] };
  }

  /**
   * Replaces the secret; the current one keeps signing for a while.
   * @param secret New secret.
   * @param at Time of the rotation.
   */
  rotate(secret: string, at: Date): void {
    this.state = {
      ...this.state,
      secret,
      previousSecret: this.state.secret,
      previousSecretUntil: new Date(
        at.getTime() + WebhooksLimits.previousSecretHours * DurationMs.Hour,
      ),
      secretRotatedAt: at,
    };
  }

  /** Lets the endpoint receive deliveries again, with its failures forgotten. */
  enable(): void {
    this.state = {
      ...this.state,
      status: EndpointStatus.Active,
      failingSince: null,
    };
  }

  /**
   * Whether a new event of a type goes to this endpoint.
   * @param eventType Public event type.
   * @returns `true` when it is active and subscribed to the type.
   */
  receives(eventType: WebhookEventType): boolean {
    return (
      this.state.status === EndpointStatus.Active &&
      this.state.eventTypes.includes(eventType)
    );
  }

  /**
   * Whether deliveries are still sent to it.
   * @returns `true` while it is active.
   */
  isActive(): boolean {
    return this.state.status === EndpointStatus.Active;
  }

  /** A delivery succeeded: the endpoint is no longer failing. */
  recordSuccess(): void {
    if (this.state.failingSince !== null) {
      this.state = { ...this.state, failingSince: null };
    }
  }

  /**
   * A delivery attempt failed; after `FAILING_DAYS` days of failures with no success the endpoint is disabled.
   * @param at Time of the attempt.
   * @returns Whether this failure disabled it.
   */
  recordFailure(at: Date): boolean {
    const since = this.state.failingSince ?? at;
    const disable =
      this.isActive() &&
      at.getTime() - since.getTime() >=
        WebhookEndpoint.FAILING_DAYS * DurationMs.Day;
    this.state = {
      ...this.state,
      failingSince: since,
      status: disable ? EndpointStatus.Disabled : this.state.status,
    };
    return disable;
  }

  /** Stops deliveries to the endpoint until it is enabled. */
  disable(): void {
    this.state = { ...this.state, status: EndpointStatus.Disabled };
  }

  /**
   * The secrets a delivery is signed with at a time: the current one, and the previous one while it lasts.
   * @param at Time of the delivery.
   * @returns The secrets, current first.
   */
  signingSecrets(at: Date): readonly string[] {
    const { secret, previousSecret, previousSecretUntil } = this.state;
    return previousSecret !== null &&
      previousSecretUntil !== null &&
      at.getTime() < previousSecretUntil.getTime()
      ? [secret, previousSecret]
      : [secret];
  }
}

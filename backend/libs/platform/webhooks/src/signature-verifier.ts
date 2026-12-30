import { Guard, type Clock } from '@platform/kernel';
import type { ReplayGuard } from './replay-guard.ts';
import type { SignedRequest } from './signed-request.ts';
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

/** Outcome of checking an incoming webhook. */
export enum SignatureVerdict {
  Accepted = 'accepted',
  InvalidSignature = 'invalid_signature',
  OutsideWindow = 'outside_window',
  Replayed = 'replayed',
}

/**
 * Checks an incoming webhook of a known sender: its signature, that it was signed within the sender's tolerance
 * of now, and that its message id was not accepted before.
 */
export class SignatureVerifier {
  private readonly sources: ReadonlyMap<string, WebhookSource>;

  /**
   * @param sources Known senders, each with a unique name, at least one secret and a positive tolerance.
   * @param replays Where accepted message ids are remembered.
   * @param clock Source of now.
   * @throws Error when two senders share a name, a sender has no secret or its tolerance is not positive.
   */
  constructor(
    sources: readonly WebhookSource[],
    private readonly replays: ReplayGuard,
    private readonly clock: Clock,
  ) {
    const byName = new Map<string, WebhookSource>();
    for (const source of sources) {
      Guard.default.nonEmpty('source.name', source.name);
      Guard.default.positiveInteger(
        'source.toleranceSeconds',
        source.toleranceSeconds,
      );
      if (byName.has(source.name))
        throw new Error(`Webhook source ${source.name} is declared twice`);
      if (source.secrets.every((secret) => secret === '')) {
        throw new Error(`Webhook source ${source.name} has no secret`);
      }
      byName.set(source.name, {
        ...source,
        secrets: source.secrets.filter((secret) => secret !== ''),
      });
    }
    this.sources = byName;
  }

  /**
   * Whether a sender of that name is known.
   * @param name Sender name.
   * @returns Whether it is declared.
   */
  knows(name: string): boolean {
    return this.sources.has(name);
  }

  /**
   * Checks a request of a sender and, when it passes, remembers its message id.
   * @param name Sender name.
   * @param request Headers and raw body.
   * @returns The verdict.
   * @throws Error when the sender is not declared, a wiring fault the start-up check prevents.
   */
  async verify(
    name: string,
    request: SignedRequest,
  ): Promise<SignatureVerdict> {
    const source = this.sources.get(name);
    if (source === undefined)
      throw new Error(`Webhook source ${name} is not declared`);
    const check = source.scheme.verify(request, source.secrets);
    if (check === null) return SignatureVerdict.InvalidSignature;
    const toleranceMs = source.toleranceSeconds * 1000;
    if (
      check.signedAt !== null &&
      Math.abs(this.clock.now().getTime() - check.signedAt.getTime()) >
        toleranceMs
    ) {
      return SignatureVerdict.OutsideWindow;
    }
    const fresh = await this.replays.claim(
      `webhook:${source.name}:${check.messageId}`,
      2 * toleranceMs,
    );
    return fresh ? SignatureVerdict.Accepted : SignatureVerdict.Replayed;
  }
}

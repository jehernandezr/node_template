import { createHmac, timingSafeEqual } from 'node:crypto';
import { IntegrationError } from '../errors/integration-error.ts';
import { PgpCodec } from './pgp-codec.ts';

/**
 * `PgpCodec` of local runs and the emulator: an armored envelope that names who sent it and for whom, with the bytes in
 * base64 and an HMAC over all of it with a secret both sides of the sandbox share. It does not encrypt; it lets the flow
 * and the refusal of a forged or misdirected file be exercised without partner keys.
 */
export class SandboxPgpCodec extends PgpCodec {
  private static readonly BEGIN = '-----BEGIN SANDBOX PGP MESSAGE-----';
  private static readonly END = '-----END SANDBOX PGP MESSAGE-----';

  /**
   * @param self Name this side is known by.
   * @param secret Secret the sandbox shares.
   */
  constructor(
    private readonly self: string,
    private readonly secret: string,
  ) {
    super();
  }

  override async seal(plain: Uint8Array, partner: string): Promise<string> {
    const body = Buffer.from(plain).toString('base64');
    return [
      SandboxPgpCodec.BEGIN,
      `From: ${this.self}`,
      `For: ${partner}`,
      '',
      body,
      `=${this.mac(this.self, partner, body)}`,
      SandboxPgpCodec.END,
      '',
    ].join('\n');
  }

  override async open(armored: string, partner: string): Promise<Uint8Array> {
    const lines = armored.trim().split(/\r?\n/);
    const [begin, from, recipient, blank, body = '', mac = '', end] = lines;
    if (
      lines.length !== 7 ||
      begin !== SandboxPgpCodec.BEGIN ||
      end !== SandboxPgpCodec.END ||
      blank !== ''
    ) {
      throw IntegrationError.invalidSignature('not a sandbox message');
    }
    if (from !== `From: ${partner}` || recipient !== `For: ${this.self}`) {
      throw IntegrationError.invalidSignature(
        'message from or for someone else',
      );
    }
    const expected = Buffer.from(this.mac(partner, this.self, body));
    const given = Buffer.from(mac.slice(1));
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
      throw IntegrationError.invalidSignature('signature does not verify');
    }
    return Buffer.from(body, 'base64');
  }

  private mac(from: string, to: string, body: string): string {
    return createHmac('sha256', this.secret)
      .update(`${from}\n${to}\n${body}`)
      .digest('base64url');
  }
}

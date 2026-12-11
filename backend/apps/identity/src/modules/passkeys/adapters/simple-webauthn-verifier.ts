import { Injectable } from '@nestjs/common';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { z } from 'zod';
import { IdentitySettings } from '../../../identity.settings.ts';
import { WebAuthnRelyingParty } from '../../../shared/utils/webauthn-relying-party.ts';
import type { Passkey } from '../domain/passkey.ts';
import {
  WebAuthnVerifier,
  type VerifiedAssertion,
  type VerifiedRegistration,
} from '../ports/webauthn-verifier.ts';

const CredentialSchema = z.looseObject({
  id: z.string().min(1).max(1024),
  rawId: z.string().min(1).max(1024),
  type: z.literal('public-key'),
  response: z.looseObject({ clientDataJSON: z.string().min(1) }),
  clientExtensionResults: z.looseObject({}).default({}),
});

/** The response has the shape of a WebAuthn credential; the library validates the rest. */
function isCredential(
  value: unknown,
): value is RegistrationResponseJSON & AuthenticationResponseJSON {
  return CredentialSchema.safeParse(value).success;
}

/**
 * WebAuthn with `@simplewebauthn/server`: CBOR, COSE keys and attestation formats are not implemented
 * in-house. Attestation `none`; the name comes from the configuration, and the origins and `rpID` from `WEB_ORIGINS`.
 */
@Injectable()
export class SimpleWebAuthnVerifier extends WebAuthnVerifier {
  private readonly party: WebAuthnRelyingParty;

  /**
   * @param settings Identity configuration.
   * @throws Error if `WEB_ORIGINS` names no origin.
   */
  constructor(private readonly settings: IdentitySettings) {
    super();
    const party = WebAuthnRelyingParty.of(settings.values.WEB_ORIGINS);
    if (party === null) {
      throw new Error(
        'WEB_ORIGINS names no origin for the WebAuthn relying party',
      );
    }
    this.party = party;
  }

  /**
   * In bytes: with a string the library would encode its UTF-8 bytes and the challenge would no longer match.
   */
  override registrationOptions(input: {
    challenge: string;
    userId: string;
    userName: string;
    exclude: readonly Passkey[];
  }): Promise<unknown> {
    return generateRegistrationOptions({
      rpName: this.settings.values.WEBAUTHN_RP_NAME,
      rpID: this.party.id,
      userName: input.userName,
      userID: Buffer.from(input.userId),
      challenge: Buffer.from(input.challenge, 'base64url'),
      attestationType: 'none',
      excludeCredentials: input.exclude.map((passkey) => ({
        id: passkey.credentialId,
        transports: [...passkey.transports],
      })),
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'preferred',
      },
    });
  }

  override authenticationOptions(input: {
    challenge: string;
    allow: readonly Passkey[];
  }): Promise<unknown> {
    return generateAuthenticationOptions({
      rpID: this.party.id,
      challenge: Buffer.from(input.challenge, 'base64url'),
      userVerification: 'preferred',
      allowCredentials: input.allow.map((passkey) => ({
        id: passkey.credentialId,
        transports: [...passkey.transports],
      })),
    });
  }

  override async verifyRegistration(
    response: unknown,
    challenge: string,
  ): Promise<VerifiedRegistration | null> {
    if (!isCredential(response)) {
      return null;
    }
    try {
      const result = await verifyRegistrationResponse({
        response,
        expectedChallenge: challenge,
        expectedOrigin: [...this.party.origins],
        expectedRPID: this.party.id,
        requireUserVerification: false,
      });
      if (!result.verified) {
        return null;
      }
      const info = result.registrationInfo;
      return {
        credentialId: info.credential.id,
        publicKey: Buffer.from(info.credential.publicKey).toString('base64url'),
        signCount: info.credential.counter,
        transports: info.credential.transports ?? [],
        aaguid: info.aaguid,
        backedUp: info.credentialBackedUp,
      };
    } catch {
      return null;
    }
  }

  override async verifyAuthentication(
    response: unknown,
    challenge: string,
    passkey: Passkey,
  ): Promise<VerifiedAssertion | null> {
    if (!isCredential(response)) {
      return null;
    }
    try {
      const result = await verifyAuthenticationResponse({
        response,
        expectedChallenge: challenge,
        expectedOrigin: [...this.party.origins],
        expectedRPID: this.party.id,
        credential: {
          id: passkey.credentialId,
          publicKey: Buffer.from(passkey.publicKey, 'base64url'),
          counter: passkey.signCount,
          transports: [...passkey.transports],
        },
        requireUserVerification: false,
      });
      return result.verified
        ? {
            newSignCount: result.authenticationInfo.newCounter,
            userVerified: result.authenticationInfo.userVerified,
          }
        : null;
    } catch {
      return null;
    }
  }

  override credentialIdOf(response: unknown): string | null {
    const parsed = CredentialSchema.safeParse(response);
    return parsed.success ? parsed.data.id : null;
  }
}

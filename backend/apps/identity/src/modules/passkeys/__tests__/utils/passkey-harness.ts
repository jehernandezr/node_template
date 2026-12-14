import {
  AuthMethodReference,
  ClientPlatform,
  IdentityRoute,
  MfaFactor,
  UserStatus,
} from '@contracts/identity';
import { ClientChannel } from '@platform/http';

import {
  FixedClock,
  InMemoryTransactionManager,
  SequentialIdGenerator,
  SequentialRandomSource,
} from '@platform/kernel/test-utils';
import { regionsConfigSchema, ServiceRegions } from '@platform/service';
import {
  DeviceKey,
  InMemoryEphemeralStore,
  type SoftwareAuthenticator,
  StaticAppConfig,
} from '../../../../__tests__/utils/index.ts';
import { IdentitySettings } from '../../../../identity.settings.ts';
import { SecretGenerator } from '../../../../shared/security/secret-generator.ts';
import type { PendingPurpose } from '../../../../shared/enums/pending-purpose.enum.ts';
import { DeploymentRegion } from '../../../../shared/sign-in/deployment-region.ts';
import { InMemoryDevicesFacade } from '../../../devices/__tests__/utils/index.ts';
import { InMemoryMfaFacade } from '../../../mfa/__tests__/utils/index.ts';
import { InMemorySessionsFacade } from '../../../sessions/__tests__/utils/index.ts';
import { InMemoryUsersFacade } from '../../../users/__tests__/utils/index.ts';
import { PasskeyAuthenticationUseCase } from '../../application/passkey-authentication.use-case.ts';
import { PasskeyCeremony } from '../../application/passkey-ceremony.ts';
import { EphemeralWebAuthnChallengeStore } from '../../adapters/ephemeral-webauthn-challenge-store.ts';
import { SimpleWebAuthnVerifier } from '../../adapters/simple-webauthn-verifier.ts';
import {
  InMemoryPasskeyDirectory,
  InMemoryPasskeyRepository,
} from './in-memory-passkey-store.ts';

/** Passkey sign-in, second factor and step-up over the real WebAuthn verifier and a software authenticator. */
export class PasskeyHarness {
  private static readonly ids = new SequentialIdGenerator();
  static readonly ANA = {
    userId: PasskeyHarness.ids.next().toString(),
    homeTenantId: PasskeyHarness.ids.next().toString(),
  };
  static readonly DEVICE = PasskeyHarness.ids.next().toString();
  static readonly ORIGIN = 'https://app.example.test';
  static readonly CLIENT = { ip: '203.0.113.10', channel: ClientChannel.Web };

  readonly clock = new FixedClock();
  readonly users = new InMemoryUsersFacade();
  readonly devices = new InMemoryDevicesFacade();
  readonly mfa = new InMemoryMfaFacade();
  readonly sessions = new InMemorySessionsFacade();
  readonly passkeys = new InMemoryPasskeyRepository();
  readonly directory = new InMemoryPasskeyDirectory();
  readonly deviceKey = new DeviceKey(this.clock);
  private readonly ids = PasskeyHarness.ids;
  private readonly settings = new IdentitySettings(
    new StaticAppConfig({
      SERVICE_REGION: 'us-east-1',
      WEBAUTHN_RP_NAME: 'Example',
      WEB_ORIGINS: [PasskeyHarness.ORIGIN],
    }),
  );
  readonly webauthn = new SimpleWebAuthnVerifier(this.settings);
  readonly ceremony = new PasskeyCeremony(
    new EphemeralWebAuthnChallengeStore(new InMemoryEphemeralStore(this.clock)),
    this.passkeys,
    this.webauthn,
    new SecretGenerator(new SequentialRandomSource()),
    new InMemoryTransactionManager(),
    this.ids,
    this.clock,
  );
  readonly authentication = new PasskeyAuthenticationUseCase(
    this.ceremony,
    this.directory,
    this.webauthn,
    this.users,
    this.devices,
    this.mfa,
    this.sessions,
    new DeploymentRegion(
      this.settings,
      new ServiceRegions(
        regionsConfigSchema.parse({
          REGIONS: JSON.stringify([
            {
              code: 'us-east-1',
              apiBaseUrl: 'https://us-east-1.api.test',
              issuer: 'https://us-east-1.id.test',
            },
          ]),
          SERVICE_REGION: 'us-east-1',
        }),
      ),
    ),
    this.clock,
  );

  constructor(status = UserStatus.Active) {
    this.users.add({
      id: PasskeyHarness.ANA.userId,
      homeTenantId: PasskeyHarness.ANA.homeTenantId,
      email: 'ana@example.com',
      status,
      displayName: 'Ana',
      locale: 'es',
    });
    this.devices.add({
      id: PasskeyHarness.DEVICE,
      userId: PasskeyHarness.ANA.userId,
      name: 'Laptop',
      platform: ClientPlatform.Web,
      publicKey: this.deviceKey.publicKey,
      verifier: true,
    });
  }

  async register(authenticator: SoftwareAuthenticator): Promise<void> {
    const challenge = Buffer.from('registration challenge').toString(
      'base64url',
    );
    const options = await this.webauthn.registrationOptions({
      challenge,
      userId: PasskeyHarness.ANA.userId,
      userName: 'ana@example.com',
      exclude: [],
    });
    const response = authenticator.create(
      Buffer.from(JSON.stringify(options)).toString('base64url'),
    );
    const registered = await this.webauthn.verifyRegistration(
      this.ceremony.credential(response),
      challenge,
    );
    if (registered === null) {
      throw new Error('the software authenticator did not register');
    }
    await this.passkeys.insert({
      id: this.ids.next().toString(),
      userId: PasskeyHarness.ANA.userId,
      name: 'Laptop',
      createdAt: this.clock.now(),
      ...registered,
    });
    await this.directory.register(registered.credentialId, PasskeyHarness.ANA);
  }

  async signIn(authenticator: SoftwareAuthenticator, signedDevice = true) {
    const { challengeId, optionsJson } =
      await this.authentication.signInOptions();
    return this.authentication.signIn(
      {
        challengeId,
        credentialJson: authenticator.get(optionsJson),
        ...(signedDevice
          ? {
              device: this.deviceKey.signed(
                IdentityRoute.PasskeySignInVerify,
                await this.devices.issueDeviceId(
                  PasskeyHarness.ANA,
                  PasskeyHarness.DEVICE,
                ),
                [challengeId],
              ),
            }
          : {}),
      },
      PasskeyHarness.CLIENT,
    );
  }

  pending(purpose: PendingPurpose, sessionId?: string): string {
    const mfaToken = `token-${purpose}`;
    this.mfa.pendings.set(mfaToken, {
      id: `pending-${purpose}`,
      user: PasskeyHarness.ANA,
      purpose,
      offeredFactors: [MfaFactor.EmailOtp, MfaFactor.Passkey],
      ...(sessionId === undefined ? {} : { sessionId }),
      client: PasskeyHarness.CLIENT,
      authMethods: [AuthMethodReference.Password],
      expiresAt: new Date(this.clock.now().getTime() + 60_000),
    });
    return mfaToken;
  }
}

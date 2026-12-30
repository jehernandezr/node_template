import { TokenAudience } from '@contracts/identity';
import { FixedClock } from '@platform/kernel/test-utils';
import { AccessTokenBuilder } from '../../../__tests__/utils/access-token-builder.ts';
import { InMemoryAuthState } from '../../../__tests__/utils/in-memory-auth-state.ts';
import { TestKeyPair } from '../../../__tests__/utils/test-key-pair.ts';
import type { CustomerActor, UserActor } from '../../../actor/actor.ts';
import type { JwksKeySource } from '../../../jwks/jwks-key-source.ts';
import { AccessTokenVerifier } from '../../access-token-verifier.ts';
import type { StaffTokenAudience } from '../../access-token-verifier.ts';
import { FailingAuthStateReader } from './failing-auth-state-reader.ts';
import { StubAccessResolver } from './stub-access-resolver.ts';

/** Options of `VerifierHarness.create`. */
export interface VerifierHarnessOptions {
  /** If `false`, the state has no permission versions and the verifier uses the grant. */
  readonly withVersions?: boolean;
  /** Key source different from that of the test key pair. */
  readonly keys?: JwksKeySource;
}

/** Verifier built with a fixed clock, a key pair and in-memory state for tests. */
export class VerifierHarness {
  static readonly ISSUER = 'https://identity.test';

  readonly clock = new FixedClock();
  readonly keyPair = TestKeyPair.generate('k1');
  readonly state = new InMemoryAuthState();
  readonly reader = new FailingAuthStateReader(this.state);
  readonly access = new StubAccessResolver();
  readonly verifier: AccessTokenVerifier;

  private constructor(keys: JwksKeySource | undefined) {
    this.verifier = new AccessTokenVerifier(
      keys ?? this.keyPair.keySource(),
      this.reader,
      this.access,
      this.clock,
      VerifierHarness.ISSUER,
    );
  }

  static async create(
    options: VerifierHarnessOptions = {},
  ): Promise<VerifierHarness> {
    const harness = new VerifierHarness(options.keys);
    harness.access.grant = {
      permissions: [],
      platformRoles: [],
      features: [],
      flags: [],
      permissionVersion: '1.1',
    };
    if (options.withVersions ?? true) {
      await harness.state.setPermissionVersion(
        AccessTokenBuilder.TENANT_ID,
        undefined,
        1,
      );
      await harness.state.setPermissionVersion(
        AccessTokenBuilder.TENANT_ID,
        AccessTokenBuilder.USER_ID,
        1,
      );
    }
    return harness;
  }

  get nowSeconds(): number {
    return Math.floor(this.clock.now().getTime() / 1000);
  }

  /** Token signed with the harness key. */
  token(
    builder: AccessTokenBuilder = AccessTokenBuilder.aToken(this.nowSeconds),
  ): string {
    return builder.sign(this.keyPair);
  }

  verify(
    token: string,
    audience: StaffTokenAudience = TokenAudience.Api,
  ): Promise<UserActor> {
    return this.verifier.verify(token, { audience });
  }

  verifyCustomer(token: string): Promise<CustomerActor> {
    return this.verifier.verifyCustomer(token);
  }
}

import { Clock } from '@platform/kernel';
import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { randomBytes } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import {
  AccessTokenBuilder,
  FakeAccessGrantSource,
  InMemoryAuthState,
  TestKeyPair,
} from '@platform/auth/test-utils';
import {
  ApiKeyEnvironment,
  ApiKeyFormat,
  type ApiKeyPrincipal,
} from '@platform/auth';
import type { AccessTokenClaims, Permission } from '@contracts/identity';
import { HttpTestClient } from '../../../__tests__/utils/index.ts';

/** Started test app: HTTP client, auth doubles and keys to sign tokens. */
export class StartedHttpTestApp {
  private static readonly ids = new SequentialIdGenerator();
  static readonly USER_ID = StartedHttpTestApp.ids.next().toString();
  static readonly TENANT_ID = StartedHttpTestApp.ids.next().toString();

  constructor(
    readonly client: HttpTestClient,
    readonly authState: InMemoryAuthState,
    readonly grants: FakeAccessGrantSource,
    readonly keys: TestKeyPair,
    readonly app: INestApplication,
  ) {}

  /**
   * The app's current time in epoch seconds, for the time claims of a token.
   * @returns Seconds since the epoch on the app's clock.
   */
  nowSeconds(): number {
    return Math.floor(this.app.get(Clock).now().getTime() / 1000);
  }

  /**
   * Returns a signed access token issued now by the app's clock, for a new user unless the claims name one: the
   * grant cache is per user and each test sets its permissions. Seeds the user's permission version and grant so the
   * verifier accepts it.
   */
  async tokenFor(
    options: {
      readonly claims?: Partial<AccessTokenClaims>;
      readonly permissions?: readonly Permission[];
    } = {},
  ): Promise<string> {
    const claims: Partial<AccessTokenClaims> = {
      sub: StartedHttpTestApp.ids.next().toString(),
      tid: StartedHttpTestApp.TENANT_ID,
      ...options.claims,
    };
    const tenantId = claims.tid ?? StartedHttpTestApp.TENANT_ID;
    const userId = claims.sub ?? StartedHttpTestApp.ids.next().toString();
    const iat = this.nowSeconds();
    const token = AccessTokenBuilder.aToken(iat).withClaims({ iat, ...claims });
    await this.authState.setPermissionVersion(tenantId, undefined, 1);
    await this.authState.setPermissionVersion(tenantId, userId, 1);
    this.grants.set(tenantId, userId, {
      permissions: options.permissions ?? [],
      platformRoles: [],
      features: [],
      flags: [],
      permissionVersion: '1.1',
    });
    return token.sign(this.keys);
  }

  /** Returns a valid test API key with a random secret, seeded in the auth state. */
  async seedApiKey(): Promise<string> {
    const prefix = randomBytes(4).toString('hex');
    const secret = randomBytes(24).toString('hex');
    const principal: ApiKeyPrincipal = {
      apiKeyId: randomBytes(16).toString('hex'),
      serviceAccountId: randomBytes(16).toString('hex'),
      tenantId: StartedHttpTestApp.TENANT_ID,
      environment: ApiKeyEnvironment.Test,
      permissions: [],
    };
    await this.authState.putApiKey(
      prefix,
      ApiKeyFormat.hashSecret(secret),
      principal,
    );
    return `sk_test_${prefix}_${secret}`;
  }

  async stop(): Promise<void> {
    await this.app.close();
  }
}

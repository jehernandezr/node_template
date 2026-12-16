import { Injectable } from '@nestjs/common';
import {
  TokenAudience,
  AccessTokenClaims,
  UserAccess,
} from '@contracts/identity';
import { AccessTokenFormat, JwtCodec, AuthStateWriter } from '@platform/auth';
import { Clock, IdGenerator, UseCase, DurationMs } from '@platform/kernel';
import { AccessFacade } from '../../access/index.ts';
import { AccessTokenInput } from '../domain/access-token-input.ts';
import type { CustomerTokenInput } from '../domain/customer-token-input.ts';
import { SigningKeyProvider } from './signing-key-provider.ts';
import { IdentitySettings } from '../../../identity.settings.ts';

/** Signed access token and when it expires. */
export interface IssuedAccessToken {
  readonly accessToken: string;
  readonly accessExpiresAt: Date;
}

/** The claims every access token carries that the issuer fills in: issuer, region, lifetime and token id. */
type IssuerClaims = 'iss' | 'rgn' | 'iat' | 'exp' | 'jti';

/**
 * Signs an access token with the user's current access in the active tenant. Before signing it stores the
 * `AccessGrant` in `auth:access:*`, so the other services do not have to ask identity for it. It also signs the
 * tokens of a business's customers, which carry no staff roles.
 */
@Injectable()
export class IssueAccessTokenUseCase implements UseCase<
  AccessTokenInput,
  IssuedAccessToken
> {
  /** `pv` of a customer token: customers hold no staff grant, so their version never moves. */
  private static readonly CUSTOMER_PERMISSION_VERSION = '0.0';

  constructor(
    private readonly keys: SigningKeyProvider,
    private readonly access: AccessFacade,
    private readonly state: AuthStateWriter,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
    private readonly settings: IdentitySettings,
  ) {}

  async execute(input: AccessTokenInput): Promise<IssuedAccessToken> {
    const access = await this.access.resolve(input.userId, input.tenantId);
    await this.state.putAccessGrant(input.tenantId, input.userId, {
      permissions: access.permissions,
      platformRoles: access.platformRoles,
      features: access.features,
      flags: access.flags,
      permissionVersion: access.permissionVersion,
    });
    return this.sign(this.claimsFor(input, access));
  }

  /**
   * Signs the access token of a business's customer: audience `customer`, the customer as subject and the business
   * as active and home tenant, without roles.
   * @param input Session, customer, business and methods.
   * @returns The token and its expiry.
   */
  issueForCustomer(input: CustomerTokenInput): IssuedAccessToken {
    return this.sign({
      aud: TokenAudience.Customer,
      sub: input.customerId,
      tid: input.tenantId,
      htid: input.tenantId,
      sid: input.sessionId,
      amr: [...input.authMethods],
      auth_time: this.seconds(input.authTime.getTime()),
      roles: [],
      proles: [],
      pv: IssueAccessTokenUseCase.CUSTOMER_PERMISSION_VERSION,
      sxp: this.seconds(input.sessionExpiresAt.getTime()),
    });
  }

  private sign(
    claims: Omit<AccessTokenClaims, IssuerClaims>,
  ): IssuedAccessToken {
    const now = this.clock.now().getTime();
    const expiresAt = now + this.settings.values.ACCESS_TOKEN_TTL;
    const key = this.keys.ring().active();
    const full: AccessTokenClaims = {
      iss: this.settings.values.AUTH_ISSUER,
      ...claims,
      rgn: this.settings.values.SERVICE_REGION,
      iat: this.seconds(now),
      exp: this.seconds(expiresAt),
      jti: this.ids.next().toString(),
    };
    return {
      accessToken: JwtCodec.sign(
        { alg: 'ES256', typ: AccessTokenFormat.TYPE, kid: key.kid },
        full,
        key.privateKey,
      ),
      accessExpiresAt: new Date(expiresAt),
    };
  }

  private claimsFor(
    input: AccessTokenInput,
    access: UserAccess,
  ): Omit<AccessTokenClaims, IssuerClaims> {
    return {
      aud: input.audience ?? TokenAudience.Api,
      sub: input.userId,
      tid: input.tenantId,
      htid: input.homeTenantId,
      sid: input.sessionId,
      ...(input.deviceId === undefined ? {} : { did: input.deviceId }),
      amr: [...input.authMethods],
      auth_time: this.seconds(input.authTime.getTime()),
      roles: [...access.roles],
      proles: [...access.platformRoles],
      pv: access.permissionVersion,
      sxp: this.seconds(input.sessionExpiresAt.getTime()),
    };
  }

  private seconds(ms: number): number {
    return Math.floor(ms / DurationMs.Second);
  }
}

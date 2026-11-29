import { InternalApiError } from '../errors/internal-api-error.js';
import { InternalApiErrorCode } from '../errors/internal-api-error-code.enum.js';
import { InternalHeader } from '../transport/internal-header.enum.js';
import type { InternalCaller } from './internal-caller.js';
import { InternalCallAuthenticator } from './internal-call-authenticator.js';
import type { LatticeIdentitySettings } from './lattice-identity-settings.js';
import type { SignableRequest } from './signable-request.js';

/**
 * Authenticates incoming calls by the caller role that VPC Lattice verified with SigV4 and IAM and passed in
 * `x-amzn-lattice-identity`. The role name `<rolePrefix>-<service>-*` names the calling service, which must be one of
 * the allowed callers; the platform stack rejects any service named after another one and a hyphen, so the prefix of
 * one service never matches the roles of another. The header is trusted only because the target admits traffic from
 * Lattice alone.
 */
export class LatticeIdentityAuthenticator extends InternalCallAuthenticator {
  private static readonly PRINCIPAL_FIELD = 'Principal';
  private static readonly FIELD_SEPARATOR = ';';
  private static readonly ROLE_ARN =
    /^arn:aws[a-z-]*:(?:(?:sts|iam)::\d{12}:assumed-role\/([^/]+)\/[^/]+|iam::\d{12}:role\/(?:[^/]+\/)*([^/]+))$/;

  private readonly rolePrefixes: ReadonlyArray<readonly [string, string]>;

  /** @param settings Role name prefix and the services allowed to call. */
  constructor(settings: LatticeIdentitySettings) {
    super();
    this.rolePrefixes = settings.callers.map(
      (caller) =>
        [
          `${settings.rolePrefix}-${caller.replaceAll('_', '-')}-`,
          caller,
        ] as const,
    );
  }

  override authenticate(request: SignableRequest): Promise<InternalCaller> {
    const role = this.roleOf(request.headers[InternalHeader.LatticeIdentity]);
    const match = this.rolePrefixes.find(
      ([prefix]) => role !== undefined && role.startsWith(prefix),
    );
    return match === undefined
      ? Promise.reject(LatticeIdentityAuthenticator.rejection())
      : Promise.resolve({ service: match[1] });
  }

  private roleOf(identity: string | undefined): string | undefined {
    const principal = identity
      ?.split(LatticeIdentityAuthenticator.FIELD_SEPARATOR)
      .map((field) => field.trim())
      .find((field) =>
        field.startsWith(`${LatticeIdentityAuthenticator.PRINCIPAL_FIELD}=`),
      )
      ?.slice(LatticeIdentityAuthenticator.PRINCIPAL_FIELD.length + 1);
    const parsed =
      principal === undefined
        ? null
        : LatticeIdentityAuthenticator.ROLE_ARN.exec(principal);
    return parsed?.[1] ?? parsed?.[2];
  }

  private static rejection(): InternalApiError {
    return new InternalApiError(
      InternalApiErrorCode.Unauthenticated,
      'The internal call is not authenticated',
    );
  }
}

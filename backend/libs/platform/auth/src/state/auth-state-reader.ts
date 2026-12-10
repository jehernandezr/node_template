import type { AccessGrant } from '../access/access-grant.ts';
import type { ApiKeyPrincipal } from '../api-keys/api-key-principal.ts';
import type { Epoch } from './epoch.ts';
import type { PermissionVersion } from './permission-version.ts';

/**
 * Reads the shared `auth:*` state. It is the port services see;
 * `ValkeyAuthStateReader` implements it on Valkey and `CachedAuthStateReader`
 * wraps it with the local caches.
 */
export abstract class AuthStateReader {
  /**
   * `true` if `auth:revoked:{sid}` exists.
   * @param sessionId Session id.
   * @returns `true` when revoked.
   */
  abstract isSessionRevoked(sessionId: string): Promise<boolean>;

  /**
   * The revoked `sid` values still in force, in batches, read from `auth:revoked-index`
   * (score greater than now). Feeds the rebuild of the local Bloom.
   * @param signal Abort signal.
   * @returns The batches of session ids.
   */
  abstract revokedSessionIds(
    signal?: AbortSignal,
  ): AsyncIterable<readonly string[]>;

  /**
   * Reads the revocation epoch of a user.
   * @param userId User id.
   * @returns The epoch, or `null`.
   */
  abstract userEpoch(userId: string): Promise<Epoch | null>;

  /**
   * Reads the revocation epoch of a tenant.
   * @param tenantId Tenant id.
   * @returns The epoch, or `null`.
   */
  abstract tenantEpoch(tenantId: string): Promise<Epoch | null>;

  /**
   * `undefined` if either of the two `auth:pv:*` keys is missing.
   * @param tenantId Tenant id.
   * @param userId User id.
   * @returns The version, or `null`.
   */
  abstract permissionVersion(
    tenantId: string,
    userId: string,
  ): Promise<PermissionVersion | null>;

  /**
   * Reads the cached grant of a member.
   * @param tenantId Tenant id.
   * @param userId User id.
   * @returns The grant, or `null`.
   */
  abstract accessGrant(
    tenantId: string,
    userId: string,
  ): Promise<AccessGrant | null>;

  /**
   * The principal stored under the `secretHash` field of the `auth:apikey:{prefix}` hash.
   * @param prefix Key prefix.
   * @param secretHash SHA-256 of the secret.
   * @returns The principal, or `null`.
   */
  abstract apiKey(
    prefix: string,
    secretHash: string,
  ): Promise<ApiKeyPrincipal | null>;
}

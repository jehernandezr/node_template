import type { ApiKey } from '../domain/api-key.js';
import type { ServiceAccount } from '../domain/service-account.js';

/** Service accounts and API keys in the tenant shard. */
export abstract class ApiKeyRepository {
  /**
   * A view of the repository on another tenant's data, for flows that act on a tenant other than the caller's.
   * @param tenantId Tenant of the view.
   * @returns The view.
   */
  abstract forTenant(tenantId: string): ApiKeyRepository;

  /**
   * Lists the service accounts of the tenant in scope.
   * @returns The service accounts.
   */
  abstract listServiceAccounts(): Promise<readonly ServiceAccount[]>;
  /**
   * Reads a service account.
   * @param id Service account id.
   * @returns The account, or `undefined`.
   */
  abstract findServiceAccount(id: string): Promise<ServiceAccount | undefined>;
  /**
   * Stores a new service account.
   * @param account Account to store.
   */
  abstract insertServiceAccount(account: ServiceAccount): Promise<void>;
  /**
   * Saves the changes of a service account.
   * @param account Account read earlier and changed.
   */
  abstract updateServiceAccount(account: ServiceAccount): Promise<void>;

  /**
   * Reads every key, active or revoked, of one machine identity.
   * @param serviceAccountId Owner of the keys.
   * @returns The keys.
   */
  abstract listKeys(serviceAccountId: string): Promise<readonly ApiKey[]>;
  /**
   * Reads a key by id.
   * @param id Key id.
   * @returns The key, or `undefined`.
   */
  abstract findKey(id: string): Promise<ApiKey | undefined>;
  /**
   * Reads a key by its public prefix.
   * @param prefix Public prefix.
   * @returns The key, or `undefined`.
   */
  abstract findKeyByPrefix(prefix: string): Promise<ApiKey | undefined>;
  /**
   * Stores a new key.
   * @param key Key to store.
   */
  abstract insertKey(key: ApiKey): Promise<void>;
  /**
   * Saves the changes of a key.
   * @param key Key read earlier and changed.
   */
  abstract updateKey(key: ApiKey): Promise<void>;
  /**
   * Advances `last_used_at` if `at` is later, without going through the version: it is approximate data and must not
   * make a concurrent rotation or revocation fail.
   * @param apiKeyId Key that was used.
   * @param at Instant of the use.
   */
  abstract touchLastUsed(apiKeyId: string, at: Date): Promise<void>;
}

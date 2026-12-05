import type { UserRef } from '../../../../shared/types/user-ref.type.js';

/** Global credential index (`passkey_lookup`): passwordless sign-in reaches the shard through them. */
export abstract class PasskeyDirectory {
  /**
   * Records in the catalog which user and region a credential belongs to.
   * @param credentialId Credential id.
   * @param user Owner.
   * @param region Region of the user.
   */
  abstract register(
    credentialId: string,
    user: UserRef,
    region: string,
  ): Promise<void>;
  /**
   * Finds the owner of a credential.
   * @param credentialId Credential id.
   * @returns The owner, or `undefined`.
   */
  abstract ownerOf(credentialId: string): Promise<UserRef | undefined>;
  /**
   * Removes a credential from the catalog.
   * @param credentialId Credential id.
   */
  abstract remove(credentialId: string): Promise<void>;
  /**
   * Points to `region` the credentials of the users whose home tenant is `homeTenantId`.
   * @param homeTenantId Moved home tenant.
   * @param region New region.
   */
  abstract relocateHomeTenant(
    homeTenantId: string,
    region: string,
  ): Promise<void>;
}

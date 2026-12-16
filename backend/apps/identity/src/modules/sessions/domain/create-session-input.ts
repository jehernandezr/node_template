import type { AuthMethodReference } from '@contracts/identity';
import type { SessionAudience } from './session.ts';
import type { ClientInfo } from '../../../shared/types/client-info.type.ts';
import type { UserRef } from '../../../shared/types/user-ref.type.ts';

/** Data with which `SessionsFacade.createSession` opens a session. */
export interface CreateSessionInput {
  /** The staff user or, with audience `customer`, the customer and their business as home tenant. */
  readonly user: UserRef;
  /** `TokenAudience.Api` when absent. */
  readonly audience?: SessionAudience;
  /**
   * Active tenant of a staff session. When empty, the last used or the default one (`AccessFacade.defaultTenant`).
   * A customer session is always active in its business.
   */
  readonly tenantId?: string;
  readonly deviceId?: string;
  readonly authMethods: readonly AuthMethodReference[];
  readonly authTime: Date;
  /** Time of the second factor if the sign-in required it. */
  readonly mfaVerifiedAt?: Date;
  readonly client: ClientInfo;
}

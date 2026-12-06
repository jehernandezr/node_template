import { Injectable } from '@nestjs/common';
import type { UseCase } from '@platform/kernel';
import type { UserRef } from '../../../shared/types/user-ref.type.ts';
import { UsersFacade } from '../../users/index.ts';
import { LockoutKeys } from './lockout-keys.ts';
import { LoginLockout } from './login-lockout.ts';

/**
 * Unlocks an account: removes the lockout of all its origins, protected mode and its counted failures.
 * Used by support or by an already verified recovery flow; an IP lockout does not change, because it does not belong to
 * the account. Repeating it is harmless.
 */
@Injectable()
export class UnlockAccountUseCase implements UseCase<UserRef, void> {
  constructor(
    private readonly users: UsersFacade,
    private readonly lockout: LoginLockout,
    private readonly keys: LockoutKeys,
  ) {}

  async execute(ref: UserRef): Promise<void> {
    const user = await this.users.getByRef(ref);
    await this.lockout.unlock(this.keys.account(user.email));
  }
}

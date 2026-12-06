import { Injectable } from '@nestjs/common';
import type {
  ErasedDelivery,
  NotificationChannel,
} from '@contracts/notifications';
import type { UserRef } from '@contracts/platform';
import { DispatchFacade } from './dispatch.facade.js';
import { EraseUserDeliveriesUseCase } from './use-cases/erase-user-deliveries.use-case.js';
import { RestoreUserDeliveriesUseCase } from './use-cases/restore-user-deliveries.use-case.js';
import type { NotifyInput } from './use-cases/notify.input.js';
import { NotifyUserUseCase } from './use-cases/notify-user.use-case.js';

/** Sends notices to users and erases their deliveries for the other modules of the process. */
@Injectable()
export class LocalDispatchFacade extends DispatchFacade {
  constructor(
    private readonly notifyUser: NotifyUserUseCase,
    private readonly eraseDeliveries: EraseUserDeliveriesUseCase,
    private readonly restoreDeliveries: RestoreUserDeliveriesUseCase,
  ) {
    super();
  }

  /** Notifies the user and returns the channels it went out through. */
  override notify(input: NotifyInput): Promise<readonly NotificationChannel[]> {
    return this.notifyUser.notify(input);
  }

  /** Deletes the user's deliveries and returns how many there were. */
  override eraseUser(user: UserRef): Promise<ErasedDelivery[]> {
    return this.eraseDeliveries.execute(user);
  }

  /** {@inheritDoc DispatchFacade.restoreUser} */
  override restoreUser(
    user: UserRef,
    deliveries: readonly ErasedDelivery[],
  ): Promise<number> {
    return this.restoreDeliveries.execute(user, deliveries);
  }
}

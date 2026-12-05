import { Injectable } from '@nestjs/common';
import type { NotificationChannel } from '@contracts/notifications';
import type { UserRef } from '@contracts/platform';
import { DispatchFacade } from './dispatch.facade.js';
import { EraseUserDeliveriesUseCase } from './use-cases/erase-user-deliveries.use-case.js';
import type { NotifyCommand } from './use-cases/notify.command.js';
import { NotifyUserUseCase } from './use-cases/notify-user.use-case.js';

/** Sends notices to users and erases their deliveries for the other modules of the process. */
@Injectable()
export class LocalDispatchFacade extends DispatchFacade {
  constructor(
    private readonly notifyUser: NotifyUserUseCase,
    private readonly eraseDeliveries: EraseUserDeliveriesUseCase,
  ) {
    super();
  }

  /** Notifies the user and returns the channels it went out through. */
  override notify(
    command: NotifyCommand,
  ): Promise<readonly NotificationChannel[]> {
    return this.notifyUser.notify(command);
  }

  /** Deletes the user's deliveries and returns how many there were. */
  override eraseUser(user: UserRef): Promise<number> {
    return this.eraseDeliveries.execute(user);
  }
}

import { Injectable } from '@nestjs/common';
import type { NotificationChannel } from '@contracts/notifications';
import type { UserRef } from '@contracts/platform';
import { DispatchFacade } from './dispatch.facade.ts';
import { EraseUserDeliveriesUseCase } from './erase-user-deliveries.use-case.ts';
import type { NotifyInput } from './notify.input.ts';
import { NotifyUserUseCase } from './notify-user.use-case.ts';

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
  override notify(input: NotifyInput): Promise<readonly NotificationChannel[]> {
    return this.notifyUser.notify(input);
  }

  /** Deletes the user's deliveries and returns how many there were. */
  override eraseUser(user: UserRef): Promise<number> {
    return this.eraseDeliveries.execute(user);
  }
}

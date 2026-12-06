import { Injectable } from '@nestjs/common';
import {
  NotifyUserCall,
  WithdrawNotificationCall,
  type NotifyUserInput,
  type NotifyUserResult,
  type WithdrawNotificationInput,
  type WithdrawNotificationResult,
} from '@contracts/notifications';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { CallOutcome } from '@platform/primitives';
import { DispatchFacade } from '../application/dispatch.facade.ts';
import { WithdrawNotificationUseCase } from '../application/withdraw-notification.use-case.ts';

/** Notification requested by another service, for example the welcome step of a saga, and its withdrawal. */
@Injectable()
export class DispatchInternalHandler {
  constructor(
    private readonly dispatch: DispatchFacade,
    private readonly withdrawal: WithdrawNotificationUseCase,
  ) {}

  /**
   * Internal call that notifies a user through the channels its preferences allow.
   * @param input User, type, parameters and idempotency id.
   * @returns The channels used.
   */
  @InternalHandler(NotifyUserCall)
  async notify(
    input: NotifyUserInput,
  ): Promise<HandlerResult<NotifyUserResult>> {
    const channels = await this.dispatch.notify({
      notificationId: input.notificationId,
      user: input.user,
      tenantId: input.tenantId,
      type: input.type,
      parameters: new Map(input.parameters.map((p) => [p.name, p.value])),
    });
    return {
      outcome: CallOutcome.success({
        notificationId: input.notificationId,
        channels: [...channels],
      }),
    };
  }

  /**
   * Internal call that withdraws a notification, the compensation of notifying a user.
   * @param input Notification and its owner.
   * @returns Whether the inbox still held it.
   */
  @InternalHandler(WithdrawNotificationCall)
  async withdraw(
    input: WithdrawNotificationInput,
  ): Promise<HandlerResult<WithdrawNotificationResult>> {
    const withdrawn = await this.withdrawal.execute(
      input.user,
      input.notificationId,
    );
    return {
      outcome: CallOutcome.success({
        notificationId: input.notificationId,
        withdrawn,
      }),
    };
  }
}

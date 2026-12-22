import { Injectable } from '@nestjs/common';
import {
  NotifyUserRpc,
  WakeDeviceRpc,
  WithdrawNotificationRpc,
  type NotifyUserInput,
  type NotifyUserResult,
  type WakeDeviceInput,
  type WakeDeviceResult,
  type WithdrawNotificationInput,
  type WithdrawNotificationResult,
} from '@contracts/notifications';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { RpcOutcome } from '@platform/primitives';
import { DispatchFacade } from '../application/dispatch.facade.ts';
import { WakeDeviceUseCase } from '../application/wake-device.use-case.ts';
import { WithdrawNotificationUseCase } from '../application/withdraw-notification.use-case.ts';

/**
 * Notification requested by another service, for example the welcome step of a saga, its withdrawal, and the push
 * identity sends to a device to approve a new one.
 */
@Injectable()
export class DispatchInternalHandler {
  constructor(
    private readonly dispatch: DispatchFacade,
    private readonly withdrawal: WithdrawNotificationUseCase,
    private readonly wakeDevice: WakeDeviceUseCase,
  ) {}

  /**
   * Internal RPC that notifies a user through the channels its preferences allow.
   * @param input User, type, parameters and idempotency id.
   * @returns The channels used.
   */
  @InternalHandler(NotifyUserRpc)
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
      outcome: RpcOutcome.success({
        notificationId: input.notificationId,
        channels: [...channels],
      }),
    };
  }

  /**
   * Internal RPC that withdraws a notification, the compensation of notifying a user.
   * @param input Notification and its owner.
   * @returns Whether the inbox still held it.
   */
  @InternalHandler(WithdrawNotificationRpc)
  async withdraw(
    input: WithdrawNotificationInput,
  ): Promise<HandlerResult<WithdrawNotificationResult>> {
    const withdrawn = await this.withdrawal.execute(
      input.user,
      input.notificationId,
    );
    return {
      outcome: RpcOutcome.success({
        notificationId: input.notificationId,
        withdrawn,
      }),
    };
  }

  /**
   * Internal RPC that wakes a device of the user so the person approves a new device from it.
   * @param input User and device.
   * @returns Whether the push provider accepted the push.
   */
  @InternalHandler(WakeDeviceRpc)
  async wake(input: WakeDeviceInput): Promise<HandlerResult<WakeDeviceResult>> {
    const sent = await this.wakeDevice.execute(input);
    return { outcome: RpcOutcome.success({ sent }) };
  }
}

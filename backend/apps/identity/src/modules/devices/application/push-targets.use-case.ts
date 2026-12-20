import { Injectable } from '@nestjs/common';
import { IdentityLimits, type PushTargets } from '@contracts/identity';
import { Clock, TransactionManager } from '@platform/kernel';
import type { UserRef } from '../../../shared/types/user-ref.type.ts';
import { DeviceRepository } from '../ports/device.repository.ts';

/**
 * Devices a push can be sent to: current, trusted and with a token. An untrusted device
 * no longer approves sign-ins, so it does not receive account alerts either.
 */
@Injectable()
export class PushTargetsUseCase {
  constructor(
    private readonly devices: DeviceRepository,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
  ) {}

  /**
   * Lists the active devices of a user that registered a push token.
   * @param ref User to read.
   * @returns Its push targets.
   */
  async list(ref: UserRef): Promise<PushTargets> {
    const devices = await this.devices.forUser(ref).listActive(ref.userId);
    const now = this.clock.now();
    const targets = devices
      .filter((device) => device.isTrusted(now))
      .map((device) => device.snapshot())
      .flatMap((state) =>
        state.pushToken === undefined
          ? []
          : [
              {
                deviceId: state.id,
                platform: state.platform,
                pushToken: state.pushToken,
              },
            ],
      )
      .slice(0, IdentityLimits.maxPushTargets);
    return { targets };
  }

  /**
   * Removes a token the push provider no longer accepts, unless the device registered another one since.
   * @param ref Owner of the device.
   * @param deviceId Device of the token.
   * @param pushToken Token the provider rejected.
   * @returns Whether the device still held the token.
   */
  drop(ref: UserRef, deviceId: string, pushToken: string): Promise<boolean> {
    return this.transactions.runInTransaction(async () => {
      const devices = this.devices.forUser(ref);
      const device = await devices.find(ref.userId, deviceId);
      if (device === null || !device.dropPushToken(pushToken)) {
        return false;
      }
      await devices.update(device);
      return true;
    });
  }
}

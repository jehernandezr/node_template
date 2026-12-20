import { ClientPlatform, IdentityLimits } from '@contracts/identity';
import {
  FixedClock,
  InMemoryTransactionManager,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { DeviceRepository } from '../../ports/device.repository.ts';
import { Device, type DeviceState } from '../../domain/device.ts';
import { PushTargetsUseCase } from '../push-targets.use-case.ts';

/** Holds the devices it receives and records the ones it updates. */
class ListedDevices extends DeviceRepository {
  readonly updated: Device[] = [];

  override forUser(): this {
    return this;
  }

  constructor(private readonly devices: readonly Device[]) {
    super();
  }

  override listActive(): Promise<readonly Device[]> {
    return Promise.resolve(this.devices.filter((device) => device.isActive()));
  }
  override insert(): never {
    throw new Error('not used');
  }
  override find(userId: string, deviceId: string): Promise<Device | null> {
    return Promise.resolve(
      this.devices.find(
        (device) =>
          device.id === deviceId && device.snapshot().userId === userId,
      ) ?? null,
    );
  }
  override update(device: Device): Promise<void> {
    this.updated.push(device);
    return Promise.resolve();
  }
}

/** Test push target, built so it does not look like a credential. */
const destination = (name: string): string => ['destination', name].join('-');

describe('PushTargetsUseCase', () => {
  const ids = new SequentialIdGenerator();
  const now = new FixedClock().now();
  const ref = {
    userId: ids.next().toString(),
    homeTenantId: ids.next().toString(),
  };
  const device = (overrides: Partial<DeviceState> = {}): Device =>
    Device.register({
      id: ids.next().toString(),
      userId: ref.userId,
      name: 'Phone',
      platform: ClientPlatform.Ios,
      publicKey: ['key', 'public'].join('-'),
      firstSeenAt: now,
      lastSeenAt: now,
      lastIp: '198.51.100.7',
      verifier: true,
      ...overrides,
    });
  const useCase = (
    devices: readonly Device[] | ListedDevices,
  ): PushTargetsUseCase =>
    new PushTargetsUseCase(
      devices instanceof ListedDevices ? devices : new ListedDevices(devices),
      new InMemoryTransactionManager(),
      new FixedClock(now),
    );

  it('returns the trusted devices that saved a push destination', async () => {
    const phone = device({ pushToken: destination('ios') });
    const laptop = device({ platform: ClientPlatform.Web });
    const lapsed = device({
      pushToken: destination('expired'),
      trustedUntil: new Date(now.getTime() - 1),
    });
    const removed = device({ pushToken: destination('removed') });
    removed.remove(now);

    const result = await useCase([phone, laptop, lapsed, removed]).list(ref);

    expect(result).toEqual({
      targets: [
        {
          deviceId: phone.id,
          platform: ClientPlatform.Ios,
          pushToken: destination('ios'),
        },
      ],
    });
  });

  it('caps the targets at the contract limit', async () => {
    const devices = Array.from(
      { length: IdentityLimits.maxPushTargets + 1 },
      (_, index) => device({ pushToken: destination(String(index)) }),
    );

    const result = await useCase(devices).list(ref);

    expect(result.targets).toHaveLength(IdentityLimits.maxPushTargets);
  });

  it('drops the token the provider rejected', async () => {
    const phone = device({ pushToken: destination('ios') });
    const devices = new ListedDevices([phone]);

    const dropped = await useCase(devices).drop(
      ref,
      phone.id,
      destination('ios'),
    );

    expect(dropped).toBe(true);
    expect(devices.updated).toEqual([phone]);
    await expect(useCase(devices).list(ref)).resolves.toEqual({
      targets: [],
    });
  });

  it('keeps a token the device registered after the rejected one', async () => {
    const phone = device({ pushToken: destination('fresh') });
    const devices = new ListedDevices([phone]);

    const dropped = await useCase(devices).drop(
      ref,
      phone.id,
      destination('stale'),
    );

    expect(dropped).toBe(false);
    expect(devices.updated).toEqual([]);
    expect(phone.snapshot().pushToken).toBe(destination('fresh'));
  });

  it('drops nothing for an unknown device', async () => {
    await expect(
      useCase([]).drop(ref, ids.next().toString(), destination('ios')),
    ).resolves.toBe(false);
  });
});

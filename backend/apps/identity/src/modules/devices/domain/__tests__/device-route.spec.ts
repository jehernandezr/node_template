import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { DeviceRoute } from '../device-route.ts';

const ids = new SequentialIdGenerator();

const USER = ids.next().toString();
const TENANT = ids.next().toString();
const DEVICE = ids.next().toString();

describe('DeviceRoute', () => {
  it('round-trips the user, the home tenant and the device', () => {
    const route = new DeviceRoute(
      { userId: USER, homeTenantId: TENANT },
      DEVICE,
    );

    expect(DeviceRoute.parse(route.format())).toEqual(route);
  });

  it.each([
    `dv2_${USER}_${TENANT}_${DEVICE}`,
    `dv1_${USER}_${TENANT}`,
    `dv1_x_${TENANT}_${DEVICE}`,
  ])('rejects %s', (text) => {
    expect(DeviceRoute.parse(text)).toBeNull();
  });
});

import { Access, defineRoute, HttpMethod } from '@contracts/platform';
import { DurationMs } from '@platform/kernel';
import { FixedClock } from '@platform/kernel/test-utils';
import { DeprecationHeaders } from '../deprecation-headers.ts';

const SUNSET = new FixedClock().now();
const SINCE = new Date(SUNSET.getTime() - 151 * DurationMs.Day);
const dayOf = (date: Date): string => date.toISOString().slice(0, 10);

const plain = defineRoute({
  id: 'demo.plain.get',
  method: HttpMethod.Get,
  path: '/v1/plain',
  access: Access.public(),
  description: 'Not deprecated.',
});
const deprecated = defineRoute({
  id: 'demo.old.get',
  method: HttpMethod.Get,
  path: '/v1/old',
  access: Access.public(),
  deprecated: {
    since: dayOf(SINCE),
    sunset: dayOf(SUNSET),
    replacement: 'demo.new.get',
  },
  description: 'Deprecated.',
});

describe('DeprecationHeaders', () => {
  it('sends nothing for a route that is not deprecated', () => {
    expect(DeprecationHeaders.forRoute(plain, '/v1/new')).toEqual({});
    expect(DeprecationHeaders.isSunset(plain, SUNSET)).toBe(false);
  });

  it('sends Deprecation, Sunset and Link with the replacement path', () => {
    expect(DeprecationHeaders.forRoute(deprecated, '/v1/new')).toEqual({
      deprecation: `@${SINCE.getTime() / 1000}`,
      sunset: SUNSET.toUTCString(),
      link: '</v1/new>; rel="successor-version"',
    });
  });

  it('omits Link without a replacement path', () => {
    expect(DeprecationHeaders.forRoute(deprecated)).not.toHaveProperty('link');
  });

  it('is sunset from midnight UTC of the sunset date', () => {
    expect(
      DeprecationHeaders.isSunset(
        deprecated,
        new Date(SUNSET.getTime() - 1_000),
      ),
    ).toBe(false);
    expect(DeprecationHeaders.isSunset(deprecated, SUNSET)).toBe(true);
  });
});

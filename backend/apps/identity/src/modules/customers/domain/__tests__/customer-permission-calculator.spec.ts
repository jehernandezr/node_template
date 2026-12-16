import { CustomerGrantSubject } from '@contracts/identity';
import { DurationMs } from '@platform/kernel';
import { FixedClock } from '@platform/kernel/test-utils';
import { CustomerPermissionCalculator } from '../customer-permission-calculator.ts';
import type { CustomerGrant } from '../customer-grant.ts';
import type { CustomerRuleSet } from '../customer-rule-set.ts';

const NOW = new FixedClock().now();
const LATER = new Date(NOW.getTime() + DurationMs.Day);
const EARLIER = new Date(NOW.getTime() - DurationMs.Day);

const SHOPPER: CustomerRuleSet = {
  id: 'set-shopper',
  tenantId: 'bakery',
  name: 'Shopper',
  permissions: ['orders:place', 'orders:read'],
};

const grant = (overrides: Partial<CustomerGrant>): CustomerGrant => ({
  id: 'grant',
  tenantId: 'bakery',
  subject: CustomerGrantSubject.Customer,
  subjectId: 'carla',
  ruleSetId: null,
  permission: null,
  expiresAt: null,
  createdAt: EARLIER,
  ...overrides,
});

const CATALOG = new Set(['orders:place', 'orders:read', 'catering:order']);

describe('CustomerPermissionCalculator', () => {
  const calculator = new CustomerPermissionCalculator();

  it('adds up the rule sets and single permissions of the grants, sorted and without repeats', () => {
    const permissions = calculator.calculate(
      [
        grant({ ruleSetId: SHOPPER.id }),
        grant({ permission: 'catering:order' }),
        grant({ permission: 'orders:read' }),
      ],
      [SHOPPER],
      CATALOG,
      NOW,
    );

    expect(permissions).toEqual([
      'catering:order',
      'orders:place',
      'orders:read',
    ]);
  });

  it('leaves out expired grants and keeps the ones that expire later', () => {
    const permissions = calculator.calculate(
      [
        grant({ permission: 'catering:order', expiresAt: NOW }),
        grant({ ruleSetId: SHOPPER.id, expiresAt: LATER }),
      ],
      [SHOPPER],
      CATALOG,
      NOW,
    );

    expect(permissions).toEqual(['orders:place', 'orders:read']);
  });

  it('gives nothing for a key the catalog no longer defines or a rule set that is gone', () => {
    const permissions = calculator.calculate(
      [grant({ permission: 'gifts:send' }), grant({ ruleSetId: 'set-gone' })],
      [SHOPPER],
      CATALOG,
      NOW,
    );

    expect(permissions).toEqual([]);
  });

  it.each<[string, Date | null, boolean]>([
    ['never expires', null, true],
    ['expires later', LATER, true],
    ['expires right now', NOW, false],
    ['expired before', EARLIER, false],
  ])(
    'tells whether an entry that %s still counts',
    (_name, expiresAt, current) => {
      expect(CustomerPermissionCalculator.isCurrent(expiresAt, NOW)).toBe(
        current,
      );
    },
  );
});

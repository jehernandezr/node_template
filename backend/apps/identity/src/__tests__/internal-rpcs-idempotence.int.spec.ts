import {
  ActivateTenantRpc,
  CreateTenantRpc,
  DiscardTenantRpc,
  IdentityEvent,
  ReactivateTenantRpc,
  ReactivateUserRpc,
  RevocationReason,
  RevokeUserSessionsRpc,
  SuspendTenantRpc,
  SuspendUserRpc,
  TenantKind,
  TenantLifecycle,
  UserStatus,
} from '@contracts/identity';
import type { RpcDefinition } from '@contracts/platform';
import { ContainerRuntime } from '@platform/kernel/test-utils';
import { RpcOutcomeKind } from '@platform/primitives';
import {
  IdentityJourney,
  IdentityTestApp,
  ShardedUsers,
} from './utils/index.ts';

const runtime = new ContainerRuntime(process.env);

/** What a call leaves behind: how many events of its type are in the outbox and the state of its row. */
interface Effects {
  readonly events: number;
  readonly state: unknown;
}

/** An internal RPC that modifies data, with what it needs beforehand and how to inspect its effects. */
interface RpcCase {
  readonly call: RpcDefinition;
  readonly arrange: (fixture: RpcFixture) => Promise<unknown>;
  readonly effects: (fixture: RpcFixture, input: unknown) => Promise<Effects>;
  readonly expected: Effects;
}

/**
 * Prepares tenants and users for the internal RPCs and inspects their effects from outside. The
 * idempotency key lives in the catalog and the result is not committed with the effects,
 * so each call must be idempotent by its input: two different keys with the same input
 * (or a crash between the effect and the key record) cannot duplicate anything.
 */
class RpcFixture {
  private sequence = 0;

  constructor(private readonly app: IdentityTestApp) {}

  invoke(call: RpcDefinition, input: unknown) {
    return this.app.internal().invoke(call, input);
  }

  /** A new id from the running identity. */
  newId(): string {
    return this.app.ids.next().toString();
  }

  async tenant(): Promise<{ tenantId: string }> {
    const tenantId = this.newId();
    await this.invoke(CreateTenantRpc, await this.tenantInput(tenantId));
    return { tenantId };
  }

  async activeTenant(): Promise<{ tenantId: string }> {
    const input = await this.tenant();
    await this.invoke(ActivateTenantRpc, input);
    return input;
  }

  async suspendedTenant(): Promise<{ tenantId: string }> {
    const input = await this.activeTenant();
    await this.invoke(SuspendTenantRpc, input);
    return input;
  }

  /** The `CreateTenant` input for a new tenant with a new owner. */
  async tenantInput(tenantId: string) {
    const owner = await this.user();
    const slug = `idempotent-${this.sequence}`;
    return {
      tenantId,
      slug,
      name: slug,
      region: 'eu',
      kind: TenantKind.Organization,
      ownerUserId: owner.userId,
    };
  }

  async user(): Promise<{ userId: string; email: string }> {
    this.sequence += 1;
    const email = `idempotent.${this.sequence}@example.com`;
    const ref = await new ShardedUsers(this.app).register(email);
    return { userId: ref.userId, email };
  }

  async suspendedUser(): Promise<{ userId: string }> {
    const { userId } = await this.user();
    await this.invoke(SuspendUserRpc, { userId });
    return { userId };
  }

  async userWithSession(): Promise<{ userId: string }> {
    const { userId, email } = await this.user();
    await new IdentityJourney(this.app, email).signInWithEmailCode();
    return { userId };
  }

  async tenantEffects(
    tenantId: string,
    event: IdentityEvent | undefined,
  ): Promise<Effects> {
    const probe = this.app.shards();
    const shard = await probe.shardOfTenant(tenantId);
    const [tenant] = await probe.rowsIn<{ status: string }>(
      shard,
      `SELECT status FROM tenants WHERE id = '${tenantId}'`,
    );
    return {
      events: await this.events(
        shard,
        event,
        `envelope->>'tenantid' = '${tenantId}'`,
      ),
      state: tenant?.status ?? 'missing',
    };
  }

  async userEffects(userId: string, event: IdentityEvent): Promise<Effects> {
    const probe = this.app.shards();
    const [user] = await probe.shardsWith(
      `SELECT 1 FROM users WHERE id = '${userId}'`,
    );
    const [row] = await probe.rowsIn<{ status: string }>(
      String(user),
      `SELECT status FROM users WHERE id = '${userId}'`,
    );
    return {
      events: await this.events(
        String(user),
        event,
        `envelope->'data'->>'userId' = '${userId}'`,
      ),
      state: row?.status,
    };
  }

  async sessionEffects(userId: string): Promise<Effects> {
    const probe = this.app.shards();
    const [user] = await probe.shardsWith(
      `SELECT 1 FROM users WHERE id = '${userId}'`,
    );
    const [active] = await probe.rowsIn<{ count: string }>(
      String(user),
      `SELECT count(*) AS count FROM sessions WHERE user_id = '${userId}' AND revoked_at IS NULL`,
    );
    return {
      events: await this.events(
        String(user),
        IdentityEvent.SessionRevoked,
        `envelope->'data'->>'userId' = '${userId}'`,
      ),
      state: Number(active?.count),
    };
  }

  private async events(
    shard: string,
    event: IdentityEvent | undefined,
    condition: string,
  ): Promise<number> {
    if (event === undefined) {
      return 0;
    }
    const [row] = await this.app
      .shards()
      .rowsIn<{ count: string }>(
        shard,
        `SELECT count(*) AS count FROM outbox WHERE envelope->>'type' = '${event}' AND ${condition}`,
      );
    return Number(row?.count);
  }
}

const tenantIdOf = (input: unknown): string =>
  String((input as { tenantId: string }).tenantId);
const userIdOf = (input: unknown): string =>
  String((input as { userId: string }).userId);

const CASES: ReadonlyArray<[string, RpcCase]> = [
  [
    'CreateTenant',
    {
      call: CreateTenantRpc,
      arrange: (fixture) => fixture.tenantInput(fixture.newId()),
      effects: (fixture, input) =>
        fixture.tenantEffects(tenantIdOf(input), IdentityEvent.TenantCreated),
      expected: { events: 1, state: TenantLifecycle.Provisioning },
    },
  ],
  [
    'ActivateTenant',
    {
      call: ActivateTenantRpc,
      arrange: (fixture) => fixture.tenant(),
      effects: (fixture, input) =>
        fixture.tenantEffects(tenantIdOf(input), undefined),
      expected: { events: 0, state: TenantLifecycle.Active },
    },
  ],
  [
    'SuspendTenant',
    {
      call: SuspendTenantRpc,
      arrange: (fixture) => fixture.activeTenant(),
      effects: (fixture, input) =>
        fixture.tenantEffects(tenantIdOf(input), IdentityEvent.TenantSuspended),
      expected: { events: 1, state: TenantLifecycle.Suspended },
    },
  ],
  [
    'ReactivateTenant',
    {
      call: ReactivateTenantRpc,
      arrange: (fixture) => fixture.suspendedTenant(),
      effects: (fixture, input) =>
        fixture.tenantEffects(
          tenantIdOf(input),
          IdentityEvent.TenantReactivated,
        ),
      expected: { events: 1, state: TenantLifecycle.Active },
    },
  ],
  [
    'DiscardTenant',
    {
      call: DiscardTenantRpc,
      arrange: (fixture) => fixture.tenant(),
      effects: (fixture, input) =>
        fixture.tenantEffects(tenantIdOf(input), undefined),
      expected: { events: 0, state: 'missing' },
    },
  ],
  [
    'SuspendUser',
    {
      call: SuspendUserRpc,
      arrange: async (fixture) => ({ userId: (await fixture.user()).userId }),
      effects: (fixture, input) =>
        fixture.userEffects(userIdOf(input), IdentityEvent.UserSuspended),
      expected: { events: 1, state: UserStatus.Suspended },
    },
  ],
  [
    'ReactivateUser',
    {
      call: ReactivateUserRpc,
      arrange: (fixture) => fixture.suspendedUser(),
      effects: (fixture, input) =>
        fixture.userEffects(userIdOf(input), IdentityEvent.UserReactivated),
      expected: { events: 1, state: UserStatus.Active },
    },
  ],
  [
    'RevokeUserSessions',
    {
      call: RevokeUserSessionsRpc,
      arrange: async (fixture) => ({
        userId: (await fixture.userWithSession()).userId,
        reason: RevocationReason.AdminAction,
      }),
      effects: (fixture, input) => fixture.sessionEffects(userIdOf(input)),
      expected: { events: 1, state: 0 },
    },
  ],
];

runtime.describeIfAvailable(
  'internal RPCs with two keys for the same input',
  () => {
    jest.setTimeout(180_000);

    const app = new IdentityTestApp();
    let fixture: RpcFixture;

    beforeAll(async () => {
      await app.start();
      fixture = new RpcFixture(app);
    });

    afterAll(async () => {
      await app.stop();
    });

    it.each(CASES)(
      '%s does not repeat its effects or its events',
      async (_name, { call, arrange, effects, expected }) => {
        const input = await arrange(fixture);

        const outcomes = [
          await fixture.invoke(call, input),
          await fixture.invoke(call, input),
        ];

        expect(outcomes.map((outcome) => outcome.kind)).toEqual([
          RpcOutcomeKind.Success,
          RpcOutcomeKind.Success,
        ]);
        await expect(effects(fixture, input)).resolves.toEqual(expected);
      },
    );
  },
);

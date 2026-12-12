import { UserErasures } from '@platform/persistence';
import { BillingEvent } from '@contracts/billing';
import {
  ActivateTenantCall,
  CreateTenantCall,
  EraseUserCall,
  RestoreUserCall,
  SuspendUserCall,
  IdentityErrorCode,
  IdentityEvent,
  MembershipChangeKind,
  PlanFeature,
  TenantKind,
  TenantLifecycle,
  TenantRole,
  UserStatus,
  UserSuspensionReason,
  type TenantCreation,
} from '@contracts/identity';
import { SagasCommand, TENANT_DIRECTORY_FOLLOWERS } from '@contracts/sagas';
import { ContainerRuntime } from '@platform/kernel/test-utils';
import { DispatchOutcome, MessageDispatcher } from '@platform/messaging';
import { EnvelopeBuilder } from '@platform/messaging/test-utils';
import { PurgeUserUseCase } from '../modules/users/application/purge-user.use-case.ts';
import { PurgeErasedUsersJob } from '../modules/users/handlers/purge-erased-users.job.ts';
import { StartAccountDeletionUseCase } from '../modules/users/application/start-account-deletion.use-case.ts';
import {
  IdentityJourney,
  IdentityTestApp,
  ShardedUsers,
  TenantAccessSetup,
  TestIds,
  type SessionTokensBody,
} from './utils/index.ts';

new ContainerRuntime(process.env).describeIfAvailable('identity sagas', () => {
  jest.setTimeout(300_000);
  const app = new IdentityTestApp();
  const peers = app.peers;
  const ana = new IdentityJourney(app, 'ana.sagas@example.com');
  let anaSession: SessionTokensBody;
  let acme: { tenantId: string };

  beforeAll(async () => {
    await app.start();
    await ana.register();
    anaSession = await ana.signInWithEmailCode();
  });

  afterAll(async () => {
    await app.stop();
  });

  const tenantStatus = async (tenantId: string) => {
    const probe = app.shards();
    return probe.rowsIn<{ status: string; plan_features: string[] | null }>(
      await probe.shardOfTenant(tenantId),
      `SELECT status, plan_features FROM tenants WHERE id = '${tenantId}'`,
    );
  };

  const deliver = (type: string, tenantId: string, data: object) =>
    app.get(MessageDispatcher).dispatch(
      EnvelopeBuilder.anEnvelope({
        id: TestIds.next(),
        type,
        source: 'billing',
        tenantid: tenantId,
        data,
      }),
      { receiveCount: 1 },
    );

  it('places the tenants of the region in the directory of every service when it seeds them', () => {
    const seeded = [
      String(app.env()['IDENTITY_DEFAULT_TENANT_ID']),
      String(app.env()['IDENTITY_PLATFORM_TENANT_ID']),
    ];

    for (const follower of TENANT_DIRECTORY_FOLLOWERS) {
      expect([
        ...(peers.placed.get(follower.tenantDirectoryPlace.id) ?? []),
      ]).toEqual(expect.arrayContaining(seeded));
    }
  });

  const queuedStarts = (sagaId: string) =>
    app
      .shards()
      .shardsWith(
        `SELECT 1 FROM outbox WHERE envelope->>'type' = '${SagasCommand.StartSaga}' AND envelope->'data'->>'sagaId' = '${sagaId}'`,
      );

  it('accepts a new tenant and queues its onboarding for the sagas service', async () => {
    const created = await ana
      .bearer(anaSession.accessToken)
      .post('/v1/tenants', { body: { slug: 'acme-sagas', name: 'Acme' } });
    const { sagaId } = created.body as TenantCreation;

    expect(created.status).toBe(202);
    await expect(queuedStarts(sagaId)).resolves.toHaveLength(1);
  });

  it('stores the plan features that billing reports and suspends and reactivates the tenant with its subscription', async () => {
    acme = { tenantId: TestIds.next() };
    await app.internal().invoke(CreateTenantCall, {
      tenantId: acme.tenantId,
      slug: 'acme-billing',
      name: 'Acme',
      region: 'eu',
      kind: TenantKind.Organization,
      ownerUserId: IdentityJourney.userIdFrom(anaSession.accessToken),
    });
    await app
      .internal()
      .invoke(ActivateTenantCall, { tenantId: acme.tenantId });
    const features = await deliver(
      BillingEvent.EntitlementsChanged,
      acme.tenantId,
      {
        tenantId: acme.tenantId,
        features: [PlanFeature.AdvancedReports],
        quotas: [],
        changedAt: new Date().toISOString(),
      },
    );
    const suspended = await deliver(
      BillingEvent.SubscriptionSuspended,
      acme.tenantId,
      {
        tenantId: acme.tenantId,
        subscriptionId: acme.tenantId,
        suspendedAt: new Date().toISOString(),
      },
    );
    const afterSuspension = await tenantStatus(acme.tenantId);
    await deliver(BillingEvent.SubscriptionReactivated, acme.tenantId, {
      tenantId: acme.tenantId,
      subscriptionId: acme.tenantId,
      reactivatedAt: new Date().toISOString(),
    });

    expect([features.outcome, suspended.outcome]).toEqual([
      DispatchOutcome.Processed,
      DispatchOutcome.Processed,
    ]);
    expect(afterSuspension).toEqual([
      {
        status: TenantLifecycle.Suspended,
        plan_features: [PlanFeature.AdvancedReports],
      },
    ]);
    await expect(tenantStatus(acme.tenantId)).resolves.toMatchObject([
      { status: TenantLifecycle.Active },
    ]);
  });

  it('deletes an account: identity queues the saga, its steps suspend the user and revokes its sessions, and the purge erases the user, its memberships, its sign-in history, its second factors and its email lookup', async () => {
    const userId = IdentityJourney.userIdFrom(anaSession.accessToken);

    const started = await ana
      .bearer(anaSession.accessToken)
      .post('/v1/me/deletion');
    const { sagaId } = started.body as { sagaId: string };
    const probe = app.shards();
    const userShard =
      (
        await probe.shardsWith(`SELECT 1 FROM users WHERE id = '${userId}'`)
      )[0] ?? '';
    const userRow = () =>
      probe.rowsIn<{ status: string; email: string }>(
        userShard,
        `SELECT status, email FROM users WHERE id = '${userId}'`,
      );

    expect(started.status).toBe(202);
    await expect(queuedStarts(sagaId)).resolves.toHaveLength(1);
    await app.internal().invoke(SuspendUserCall, {
      userId,
      reason: UserSuspensionReason.AccountDeletion,
    });
    await app.internal().invoke(EraseUserCall, { userId });
    await expect(userRow()).resolves.toEqual([
      { status: UserStatus.Suspended, email: 'ana.sagas@example.com' },
    ]);
    await expect(
      probe.rowsIn(
        userShard,
        `SELECT 1 FROM user_erasures WHERE user_id = '${userId}'`,
      ),
    ).resolves.toHaveLength(1);
    await expect(
      probe.shardsWith(`SELECT 1 FROM sessions WHERE user_id = '${userId}'`),
    ).resolves.toEqual([]);

    await app.get(PurgeUserUseCase).execute(userId);
    const users = await userRow();

    expect(users).toEqual([
      { status: UserStatus.Deleted, email: `${userId}@erased.invalid` },
    ]);
    await expect(
      probe.catalogRows(
        `SELECT 1 FROM identity_lookup WHERE user_id = '${userId}'`,
      ),
    ).resolves.toEqual([]);
    await expect(
      probe.shardsWith(
        `SELECT 1 FROM password_credentials WHERE id = '${userId}'`,
      ),
    ).resolves.toEqual([]);
    await expect(
      probe.shardsWith(
        `SELECT 1 FROM devices WHERE user_id = '${userId}' AND removed_at IS NULL`,
      ),
    ).resolves.toEqual([]);
    await expect(
      probe.shardsWith(
        `SELECT 1 FROM outbox WHERE envelope->>'type' = '${IdentityEvent.UserErased}' AND envelope->'data'->>'userId' = '${userId}'`,
      ),
    ).resolves.toHaveLength(1);
    await expect(
      probe.shardsWith(
        `SELECT 1 FROM tenant_members WHERE user_id = '${userId}'`,
      ),
    ).resolves.toEqual([]);
    await expect(
      probe.shardsWith(
        ['sessions', 'login_attempts', 'recovery_codes', 'mfa_recoveries']
          .map((table) => `SELECT 1 FROM ${table} WHERE user_id = '${userId}'`)
          .join(' UNION ALL '),
      ),
    ).resolves.toEqual([]);
    await expect(
      probe.rowsIn(
        await probe.shardOfTenant(acme.tenantId),
        `SELECT 1 FROM outbox WHERE envelope->>'type' = '${IdentityEvent.MembershipChanged}' AND envelope->'data'->>'tenantId' = '${acme.tenantId}' AND envelope->'data'->>'userId' = '${userId}' AND envelope->'data'->>'kind' = '${MembershipChangeKind.Removed}'`,
      ),
    ).resolves.toHaveLength(1);
  });

  it('undoes an erase before the purge and purges only the users whose grace period ended', async () => {
    const users = new ShardedUsers(app);
    const kept = await users.register('kept.erase@example.com');
    const purged = await users.register('purged.erase@example.com');

    await app.internal().invoke(EraseUserCall, { userId: kept.userId });
    const restored = await app
      .internal()
      .invoke(RestoreUserCall, { userId: kept.userId });
    await app
      .get(UserErasures)
      .mark(purged, new Date('2020-01-01T00:00:00.000Z'));
    await app.get(PurgeErasedUsersJob).run();

    expect(restored).toMatchObject({ value: { restored: true } });
    await expect(
      app
        .shards()
        .catalogRows(
          `SELECT user_id FROM identity_lookup WHERE user_id IN ('${kept.userId}', '${purged.userId}')`,
        ),
    ).resolves.toEqual([{ user_id: kept.userId }]);
  });

  it('keeps an owner when a second owner asks to delete their account while the deletion of the first is in flight', async () => {
    const users = new ShardedUsers(app);
    const first = await users.register('first.removals@example.com');
    const second = await users.register('second.removals@example.com');
    const member = await users.register('member.removals@example.com');
    const tenantId = TestIds.next();
    await app.internal().invoke(CreateTenantCall, {
      tenantId,
      slug: 'two-removals',
      name: 'two-removals',
      region: 'eu',
      kind: TenantKind.Organization,
      ownerUserId: first.userId,
    });
    await app.internal().invoke(ActivateTenantCall, { tenantId });
    const probe = app.shards();
    const shard = await probe.shardOfTenant(tenantId);
    const [owners] = await probe.rowsIn<{ id: string }>(
      shard,
      `SELECT id FROM groups WHERE tenant_id = '${tenantId}' AND system_role = '${TenantRole.Owner}'`,
    );
    await app
      .get(TenantAccessSetup)
      .addMember(tenantId, second, [String(owners?.id)]);
    await app.get(TenantAccessSetup).addMember(tenantId, member, []);
    await app.get(StartAccountDeletionUseCase).execute(first);

    const secondDeletion = await app
      .get(StartAccountDeletionUseCase)
      .execute(second)
      .then(
        () => undefined,
        (error: unknown) => error,
      );

    await app.internal().invoke(EraseUserCall, { userId: first.userId });
    await app.get(PurgeUserUseCase).execute(first.userId);
    expect(secondDeletion).toMatchObject({
      code: IdentityErrorCode.AccessLastOwner,
    });
    const remaining = await probe.rowsIn<{ user_id: string }>(
      shard,
      `SELECT user_id FROM tenant_members WHERE tenant_id = '${tenantId}' AND deleted_at IS NULL`,
    );
    expect(remaining).toHaveLength(2);
    expect(remaining).toEqual(
      expect.arrayContaining([
        { user_id: second.userId },
        { user_id: member.userId },
      ]),
    );
  });
});

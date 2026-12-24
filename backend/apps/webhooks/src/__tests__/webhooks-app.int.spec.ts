import { Permission, PlanFeature } from '@contracts/identity';
import { PlatformErrorCode } from '@contracts/platform';
import {
  EndpointStatus,
  WebhookEventType,
  WebhooksErrorCode,
  DeliveryStatus,
  type DeliveryList,
  type EndpointList,
  type EndpointSecretView,
  type EndpointView,
} from '@contracts/webhooks';
import {
  ContainerRuntime,
  FixedClock,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { TenantIsolationCoverage } from '@platform/service/test-utils';
import { TasksEvent } from '@contracts/tasks';
import { RecordDeliveriesUseCase } from '../modules/endpoints/application/record-deliveries.use-case.ts';
import { DeliveryStore } from '../modules/endpoints/ports/delivery-store.ts';
import { WebhooksTestApp } from './utils/index.ts';

const ids = new SequentialIdGenerator();
const ANA = ids.next().toString();
const BEA = ids.next().toString();
const CARLA = ids.next().toString();
const { TENANT_A, TENANT_B } = WebhooksTestApp;
const MANAGER = {
  permissions: [Permission.WebhooksManage],
  features: [PlanFeature.Webhooks],
};
const ENDPOINT = {
  url: 'https://hooks.example.com/node-template',
  eventTypes: [WebhookEventType.TaskCreated, WebhookEventType.FileReady],
  description: 'CRM',
};

new ContainerRuntime(process.env).describeIfAvailable(
  'webhooks on two shards',
  () => {
    jest.setTimeout(300_000);
    const app = new WebhooksTestApp();

    beforeAll(async () => {
      await app.start();
    });

    afterAll(async () => {
      await app.stop();
    });

    it('gives every table with tenant rows on its shards row security or an exemption', async () => {
      const coverage = new TenantIsolationCoverage();

      for (const shard of app.servers.shards()) {
        await expect(coverage.gaps(shard)).resolves.toEqual([]);
      }
    });

    it('registers an endpoint, seals its secret and lists it without it', async () => {
      const client = await app.clientOf({
        userId: ANA,
        tenantId: TENANT_B,
        ...MANAGER,
      });

      const created = await client.post('/v1/webhooks/endpoints', {
        body: ENDPOINT,
      });
      const listed = await client.get('/v1/webhooks/endpoints');

      expect(created.status).toBe(201);
      const { endpoint, secret } = created.body as EndpointSecretView;
      expect(secret).toMatch(/^whsec_/);
      expect(endpoint.status).toBe(EndpointStatus.Active);
      expect((listed.body as EndpointList).endpoints).toEqual([endpoint]);
      const rows = await app.servers.shards()[1].rows<{
        secret_sealed: string;
      }>(`SELECT secret_sealed FROM webhook_endpoints WHERE id = '${endpoint.endpointId}'`);
      expect(rows).toHaveLength(1);
      expect(rows[0]?.secret_sealed).not.toContain(secret.slice(6));
    });

    it('rotates the secret, enables and removes an endpoint', async () => {
      const client = await app.clientOf({
        userId: ANA,
        tenantId: TENANT_A,
        ...MANAGER,
      });
      const created = (
        await client.post('/v1/webhooks/endpoints', { body: ENDPOINT })
      ).body as EndpointSecretView;
      const path = `/v1/webhooks/endpoints/${created.endpoint.endpointId}`;

      const rotated = await client.post(`${path}/secret`);
      const enabled = await client.post(`${path}/enable`);
      const removed = await client.delete(path);
      const again = await client.delete(path);

      expect(rotated.status).toBe(200);
      expect((rotated.body as EndpointSecretView).secret).not.toBe(
        created.secret,
      );
      expect((enabled.body as EndpointView).status).toBe(EndpointStatus.Active);
      expect(removed.status).toBe(204);
      expect(again.status).toBe(404);
      expect(again.body).toMatchObject({
        code: WebhooksErrorCode.EndpointNotFound,
      });
    });

    it('refuses an address inside the network', async () => {
      const client = await app.clientOf({
        userId: ANA,
        tenantId: TENANT_A,
        ...MANAGER,
      });

      const response = await client.post('/v1/webhooks/endpoints', {
        body: { ...ENDPOINT, url: 'https://169.254.169.254/latest' },
      });

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({
        code: WebhooksErrorCode.UrlNotAllowed,
      });
    });

    it('records a delivery of a task event, finds it due across shards and lists it', async () => {
      const client = await app.clientOf({
        userId: ANA,
        tenantId: TENANT_B,
        ...MANAGER,
      });
      const { endpoint } = (
        await client.post('/v1/webhooks/endpoints', { body: ENDPOINT })
      ).body as EndpointSecretView;
      const messageId = ids.next().toString();

      const recorded = await app.get(RecordDeliveriesUseCase).execute({
        messageId,
        tenantId: TENANT_B,
        type: TasksEvent.TaskCreated,
        time: new FixedClock().now().toISOString(),
        data: { taskId: messageId },
      });
      const listed = await client.get(
        `/v1/webhooks/endpoints/${endpoint.endpointId}/deliveries`,
      );
      const [pending] = (listed.body as DeliveryList).deliveries;
      const due = await app
        .get(DeliveryStore)
        .due(new Date(pending?.nextAttemptAt ?? ''), 10);

      const registered = (
        (await client.get('/v1/webhooks/endpoints')).body as EndpointList
      ).endpoints;
      expect(recorded).toBe(registered.length);
      expect(due.map((delivery) => delivery.snapshot().endpointId)).toContain(
        endpoint.endpointId,
      );
      expect((listed.body as DeliveryList).deliveries).toMatchObject([
        { status: DeliveryStatus.Pending, attempts: 0 },
      ]);
    });

    it('sends a failed delivery again and refuses one that has not failed', async () => {
      const client = await app.clientOf({
        userId: ANA,
        tenantId: TENANT_B,
        ...MANAGER,
      });
      const { endpoint } = (
        await client.post('/v1/webhooks/endpoints', { body: ENDPOINT })
      ).body as EndpointSecretView;
      const messageId = ids.next().toString();
      await app.get(RecordDeliveriesUseCase).execute({
        messageId,
        tenantId: TENANT_B,
        type: TasksEvent.TaskCreated,
        time: new FixedClock().now().toISOString(),
        data: { taskId: messageId },
      });
      const [listed] = (
        (
          await client.get(
            `/v1/webhooks/endpoints/${endpoint.endpointId}/deliveries`,
          )
        ).body as DeliveryList
      ).deliveries;
      const path = `/v1/webhooks/endpoints/${endpoint.endpointId}/deliveries/${listed?.deliveryId}/replay`;

      const pending = await client.post(path);
      const store = app.get(DeliveryStore).forTenant(TENANT_B);
      const delivery = await store.find(listed?.deliveryId ?? '');
      delivery?.abandon('endpoint removed');
      await (delivery && store.save(delivery));
      const replayed = await client.post(path);

      expect(pending.body).toMatchObject({
        code: WebhooksErrorCode.DeliveryNotFailed,
      });
      expect(replayed.status).toBe(200);
      expect(replayed.body).toMatchObject({
        deliveryId: listed?.deliveryId,
        status: DeliveryStatus.Pending,
        attempts: 0,
      });
    });

    it('requires the permission and the plan feature', async () => {
      const withoutFeature = await app.clientOf({
        userId: BEA,
        tenantId: TENANT_A,
        permissions: [Permission.WebhooksManage],
      });
      const withoutPermission = await app.clientOf({
        userId: CARLA,
        tenantId: TENANT_A,
        features: [PlanFeature.Webhooks],
      });

      const noFeature = await withoutFeature.get('/v1/webhooks/endpoints');
      const noPermission = await withoutPermission.get(
        '/v1/webhooks/endpoints',
      );

      expect(noFeature.body).toMatchObject({
        code: PlatformErrorCode.AccessFeatureNotIncluded,
      });
      expect(noPermission.status).toBe(403);
    });
  },
);

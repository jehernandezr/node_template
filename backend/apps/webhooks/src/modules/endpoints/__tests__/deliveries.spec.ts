import { FilesEvent } from '@contracts/files';
import {
  DeliveryStatus,
  EndpointStatus,
  WebhookEventType,
} from '@contracts/webhooks';
import { DurationMs } from '@platform/kernel';
import { WebhooksErrorCode } from '@contracts/webhooks';
import { StandardWebhooksScheme } from '@platform/webhooks';
import { WebhookDelivery } from '../domain/webhook-delivery.ts';
import { WebhookEndpoint } from '../domain/webhook-endpoint.ts';
import { EndpointsHarness } from './utils/index.ts';

const { TENANT, OTHER_TENANT } = EndpointsHarness;

describe('deliveries', () => {
  let h: EndpointsHarness;

  beforeEach(() => {
    h = new EndpointsHarness();
  });

  const register = async (
    eventTypes = [WebhookEventType.TaskCreated],
    tenantId = TENANT,
  ) => h.endpoints.create(tenantId, h.request({ eventTypes }));

  const stored = (index = 0) => {
    const delivery = h.deliveryStore.rows[index];
    if (delivery === undefined) {
      throw new Error(`no delivery ${index}`);
    }
    return delivery.snapshot();
  };

  describe('recording', () => {
    it('records one delivery for each active endpoint of the tenant subscribed to the event', async () => {
      const crm = await register([WebhookEventType.TaskCreated]);
      await register([WebhookEventType.FileReady]);
      await register([WebhookEventType.TaskCreated], OTHER_TENANT);
      const event = h.event();

      const recorded = await h.record.execute(event);

      expect(recorded).toBe(1);
      expect(stored()).toMatchObject({
        endpointId: crm.endpoint.endpointId,
        tenantId: TENANT,
        eventType: WebhookEventType.TaskCreated,
        status: DeliveryStatus.Pending,
        nextAttemptAt: h.clock.now(),
      });
      expect(JSON.parse(stored().body)).toEqual({
        type: WebhookEventType.TaskCreated,
        timestamp: event.time,
        data: event.data,
      });
    });

    it('records nothing new when the queue repeats a message', async () => {
      await register();
      const event = h.event();

      await h.record.execute(event);
      await h.record.execute(event);

      expect(h.deliveryStore.rows).toHaveLength(1);
    });

    it('maps the files events and ignores the types no endpoint can receive', async () => {
      await register([WebhookEventType.FileDeleted]);

      await h.record.execute(h.event({ type: FilesEvent.FileDeleted }));
      const ignored = await h.record.execute(h.event({ type: 'other.v1' }));

      expect(ignored).toBe(0);
      expect(stored().eventType).toBe(WebhookEventType.FileDeleted);
    });
  });

  describe('sending', () => {
    it('posts the body signed with Standard Webhooks and marks it delivered', async () => {
      const crm = await register();
      await h.record.execute(h.event());

      const pass = await h.send.execute();

      expect(pass).toEqual({ delivered: 1, failed: 0, abandoned: 0 });
      const [request] = h.sender.requests;
      const id = stored().id;
      expect(request?.url).toBe(crm.endpoint.url);
      expect(request?.body).toBe(stored().body);
      expect(request?.headers).toEqual({
        'webhook-id': id,
        'webhook-timestamp': String(Math.floor(h.clock.now().getTime() / 1000)),
        'webhook-signature': new StandardWebhooksScheme().sign(
          crm.secret,
          id,
          h.clock.now(),
          new TextEncoder().encode(stored().body),
        ),
      });
      expect(stored()).toMatchObject({
        status: DeliveryStatus.Delivered,
        attempts: 1,
        lastResponseStatus: 200,
        nextAttemptAt: null,
      });
    });

    it('signs with both secrets while a rotation lasts', async () => {
      const crm = await register();
      const rotated = await h.endpoints.rotateSecret(
        TENANT,
        crm.endpoint.endpointId,
      );
      await h.record.execute(h.event());

      await h.send.execute();

      const signatures =
        h.sender.requests[0]?.headers['webhook-signature']?.split(' ');
      const scheme = new StandardWebhooksScheme();
      const bytes = new TextEncoder().encode(stored().body);
      expect(signatures).toEqual([
        scheme.sign(rotated.secret, stored().id, h.clock.now(), bytes),
        scheme.sign(crm.secret, stored().id, h.clock.now(), bytes),
      ]);
    });

    it('retries on the schedule and fails after the last attempt', async () => {
      await register();
      await h.record.execute(h.event());
      h.sender.next = { status: 503, error: null };

      for (const delay of WebhookDelivery.RETRY_DELAYS_MS) {
        await h.send.execute();
        expect(stored().status).toBe(DeliveryStatus.Pending);
        expect(stored().nextAttemptAt).toEqual(
          new Date(h.clock.now().getTime() + delay),
        );
        await h.send.execute();
        expect(h.sender.requests).toHaveLength(stored().attempts);
        h.clock.advance(delay);
      }
      await h.send.execute();

      expect(stored()).toMatchObject({
        status: DeliveryStatus.Failed,
        attempts: WebhookDelivery.RETRY_DELAYS_MS.length + 1,
        lastResponseStatus: 503,
        lastError: 'HTTP 503',
        nextAttemptAt: null,
      });
    });

    it('keeps the error of an endpoint that did not answer', async () => {
      await register();
      await h.record.execute(h.event());
      h.sender.next = { status: null, error: 'address not allowed' };

      await h.send.execute();

      expect(stored()).toMatchObject({
        lastResponseStatus: null,
        lastError: 'address not allowed',
      });
    });

    it('abandons the deliveries of a removed endpoint', async () => {
      const crm = await register();
      await h.record.execute(h.event());
      await h.endpoints.remove(TENANT, crm.endpoint.endpointId);

      const pass = await h.send.execute();

      expect(pass.abandoned).toBe(1);
      expect(h.sender.requests).toEqual([]);
      expect(stored()).toMatchObject({
        status: DeliveryStatus.Failed,
        lastError: 'endpoint removed',
      });
    });

    it('disables an endpoint whose deliveries failed for five days, and enabling it forgets the failures', async () => {
      const crm = await register();
      const id = crm.endpoint.endpointId;
      h.sender.next = { status: 500, error: null };
      await h.record.execute(h.event());
      await h.send.execute();
      h.clock.advance(WebhookEndpoint.FAILING_DAYS * DurationMs.Day);
      await h.record.execute(h.event());

      await h.send.execute();

      const endpoint = (await h.endpoints.list(TENANT)).endpoints[0];
      expect(endpoint?.status).toBe(EndpointStatus.Disabled);
      await h.endpoints.enable(TENANT, id);
      expect(
        (await h.store.forTenant(TENANT).find(id))?.snapshot().failingSince,
      ).toBeNull();
    });

    it('stops counting failures after a success', async () => {
      const crm = await register();
      h.sender.next = { status: 500, error: null };
      await h.record.execute(h.event());
      await h.send.execute();
      h.sender.next = { status: 204, error: null };
      await h.record.execute(h.event());

      await h.send.execute();

      const endpoint = await h.store
        .forTenant(TENANT)
        .find(crm.endpoint.endpointId);
      expect(endpoint?.snapshot().failingSince).toBeNull();
    });
  });

  it('lists the latest deliveries of an endpoint, newest first', async () => {
    const crm = await register();
    await h.record.execute(h.event());
    await h.record.execute(h.event());

    const { deliveries } = await h.endpoints.deliveriesOf(
      TENANT,
      crm.endpoint.endpointId,
    );

    expect(deliveries.map((d) => d.deliveryId)).toEqual([
      stored(1).id,
      stored(0).id,
    ]);
    await expect(
      h.endpoints.deliveriesOf(OTHER_TENANT, crm.endpoint.endpointId),
    ).rejects.toThrow();
  });

  describe('replay', () => {
    const failed = async () => {
      const crm = await register();
      await h.record.execute(h.event());
      h.sender.next = { status: null, error: 'connection refused' };
      await h.send.execute();
      for (const delay of WebhookDelivery.RETRY_DELAYS_MS) {
        h.clock.advance(delay);
        await h.send.execute();
      }
      return { endpointId: crm.endpoint.endpointId, deliveryId: stored().id };
    };

    it('sends a failed delivery again with the same id and the whole schedule ahead', async () => {
      const { endpointId, deliveryId } = await failed();
      h.sender.next = { status: 200, error: null };
      h.clock.advance(DurationMs.Hour);

      const view = await h.endpoints.replay(TENANT, endpointId, deliveryId);
      await h.send.execute();

      expect(view).toMatchObject({
        deliveryId,
        status: DeliveryStatus.Pending,
        attempts: 0,
        nextAttemptAt: h.clock.now().toISOString(),
      });
      expect(h.sender.requests.at(-1)?.headers['webhook-id']).toBe(deliveryId);
      expect(stored()).toMatchObject({
        status: DeliveryStatus.Delivered,
        attempts: 1,
        lastResponseStatus: 200,
      });
    });

    it('refuses a delivery that did not fail, one of another endpoint or tenant, and a disabled endpoint', async () => {
      const { endpointId, deliveryId } = await failed();
      const other = await register([WebhookEventType.TaskCreated]);
      const code = (call: Promise<unknown>) =>
        call.then(
          () => null,
          (error: { code: string }) => error.code,
        );

      expect(
        await code(
          h.endpoints.replay(TENANT, other.endpoint.endpointId, deliveryId),
        ),
      ).toBe(WebhooksErrorCode.DeliveryNotFound);
      expect(
        await code(h.endpoints.replay(OTHER_TENANT, endpointId, deliveryId)),
      ).toBe(WebhooksErrorCode.EndpointNotFound);
      await h.endpoints.replay(TENANT, endpointId, deliveryId);
      expect(
        await code(h.endpoints.replay(TENANT, endpointId, deliveryId)),
      ).toBe(WebhooksErrorCode.DeliveryNotFailed);
      const endpoint = await h.store.forTenant(TENANT).find(endpointId);
      endpoint?.disable();
      await (endpoint && h.store.forTenant(TENANT).save(endpoint));
      expect(
        await code(h.endpoints.replay(TENANT, endpointId, deliveryId)),
      ).toBe(WebhooksErrorCode.EndpointDisabled);
    });
  });
});

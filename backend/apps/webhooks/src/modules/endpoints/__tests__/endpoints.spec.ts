import {
  EndpointStatus,
  WebhookEventType,
  WebhooksErrorCode,
  WebhooksLimits,
} from '@contracts/webhooks';
import { DurationMs } from '@platform/kernel';
import { EndpointUrlPolicy } from '../domain/endpoint-url-policy.ts';
import { EndpointsHarness } from './utils/index.ts';

const { TENANT, OTHER_TENANT } = EndpointsHarness;

describe('endpoints', () => {
  let h: EndpointsHarness;

  beforeEach(() => {
    h = new EndpointsHarness();
  });

  describe('registering', () => {
    it('stores an active endpoint and shows its whsec_ secret once', async () => {
      const created = await h.endpoints.create(
        TENANT,
        h.request({
          url: 'https://hooks.example.com/in#ignored',
          eventTypes: [
            WebhookEventType.TaskCreated,
            WebhookEventType.FileReady,
          ],
          description: 'CRM',
        }),
      );

      expect(created.secret).toMatch(/^whsec_[A-Za-z0-9+/]{43}=$/);
      expect(created.endpoint).toMatchObject({
        url: 'https://hooks.example.com/in',
        status: EndpointStatus.Active,
        description: 'CRM',
        createdAt: h.clock.now().toISOString(),
      });
      const { endpoints } = await h.endpoints.list(TENANT);
      expect(endpoints).toEqual([created.endpoint]);
      expect(JSON.stringify(endpoints)).not.toContain(created.secret);
    });

    it('keeps each tenant to its own endpoints', async () => {
      await h.endpoints.create(TENANT, h.request());

      expect((await h.endpoints.list(OTHER_TENANT)).endpoints).toEqual([]);
    });

    it('refuses an endpoint past the limit of the tenant', async () => {
      for (let i = 0; i < WebhooksLimits.endpointsMax; i += 1) {
        await h.endpoints.create(TENANT, h.request());
      }

      await expect(
        h.endpoints.create(TENANT, h.request()),
      ).rejects.toMatchObject({ code: WebhooksErrorCode.LimitReached });
      await expect(
        h.endpoints.create(OTHER_TENANT, h.request()),
      ).resolves.toBeDefined();
    });

    it.each([
      'http://hooks.example.com/in',
      'https://user:pass@hooks.example.com/in',
      'https://localhost/in',
      'https://api.localhost/in',
      'https://printer.local/in',
      'https://metadata/in',
      'https://127.0.0.1/in',
      'https://10.1.2.3/in',
      'https://172.20.0.1/in',
      'https://192.168.1.1/in',
      'https://169.254.169.254/latest',
      'https://100.64.0.1/in',
      'https://0x7f.1/in',
      'https://[::1]/in',
      'not a url',
    ])('refuses %s', async (url) => {
      await expect(
        h.endpoints.create(TENANT, h.request({ url })),
      ).rejects.toMatchObject({ code: WebhooksErrorCode.UrlNotAllowed });
    });

    it.each([
      ['93.184.216.34', true],
      ['2606:4700::1111', true],
      ['::ffff:93.184.216.34', true],
      ['::1', false],
      ['::', false],
      ['fd00::1', false],
      ['fe80::1', false],
      ['ff02::1', false],
      ['2001:db8::1', false],
      ['::ffff:10.0.0.1', false],
      ['64:ff9b::7f00:1', false],
      ['::ffff:7f00:1', false],
      ['10.0.0.1', false],
      ['not-an-ip', false],
    ])('judges the resolved address %s public: %s', (address, expected) => {
      expect(EndpointUrlPolicy.isPublicAddress(address)).toBe(expected);
    });

    it('accepts a public IPv4 address', () => {
      expect(EndpointUrlPolicy.normalize('https://8.8.8.8:8443/in')).toBe(
        'https://8.8.8.8:8443/in',
      );
      expect(EndpointUrlPolicy.isPublicIpv4('172.32.0.1')).toBe(true);
      expect(EndpointUrlPolicy.isPublicIpv4('172.31.255.255')).toBe(false);
    });
  });

  describe('changing', () => {
    it('rotates the secret and keeps the previous one signing for a while', async () => {
      const created = await h.endpoints.create(TENANT, h.request());
      const id = created.endpoint.endpointId;
      h.clock.advance(DurationMs.Hour);

      const rotated = await h.endpoints.rotateSecret(TENANT, id);

      expect(rotated.secret).not.toBe(created.secret);
      expect(rotated.endpoint.secretRotatedAt).toBe(
        h.clock.now().toISOString(),
      );
      const endpoint = await h.store.forTenant(TENANT).find(id);
      expect(endpoint?.signingSecrets(h.clock.now())).toEqual([
        rotated.secret,
        created.secret,
      ]);
      const later = new Date(
        h.clock.now().getTime() +
          WebhooksLimits.previousSecretHours * DurationMs.Hour,
      );
      expect(endpoint?.signingSecrets(later)).toEqual([rotated.secret]);
    });

    it('enables an endpoint that was disabled', async () => {
      const created = await h.endpoints.create(TENANT, h.request());
      const id = created.endpoint.endpointId;
      const store = h.store.forTenant(TENANT);
      const endpoint = await store.find(id);
      endpoint?.disable();
      if (endpoint !== null) {
        await store.save(endpoint);
      }

      const enabled = await h.endpoints.enable(TENANT, id);

      expect(enabled.status).toBe(EndpointStatus.Active);
    });

    it('removes an endpoint', async () => {
      const created = await h.endpoints.create(TENANT, h.request());

      await h.endpoints.remove(TENANT, created.endpoint.endpointId);

      expect((await h.endpoints.list(TENANT)).endpoints).toEqual([]);
    });

    it('does not find the endpoint of another tenant', async () => {
      const created = await h.endpoints.create(TENANT, h.request());
      const id = created.endpoint.endpointId;

      for (const attempt of [
        () => h.endpoints.remove(OTHER_TENANT, id),
        () => h.endpoints.rotateSecret(OTHER_TENANT, id),
        () => h.endpoints.enable(OTHER_TENANT, id),
      ]) {
        await expect(attempt()).rejects.toMatchObject({
          code: WebhooksErrorCode.EndpointNotFound,
        });
      }
    });
  });
});

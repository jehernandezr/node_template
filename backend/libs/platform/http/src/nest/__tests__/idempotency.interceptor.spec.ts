import { HttpTestApp } from './utils/http-test-app.ts';
import {
  demoContract,
  DEMO_CONTROLLERS,
  StartedHttpTestApp,
} from './utils/index.ts';

describe('IdempotencyInterceptor', () => {
  let app: StartedHttpTestApp;
  let auth: { authorization: string };

  beforeAll(async () => {
    app = await HttpTestApp.start({
      controllers: DEMO_CONTROLLERS,
      contract: demoContract,
    });
    const token = await app.tokenFor({
      claims: { sub: StartedHttpTestApp.USER_ID },
    });
    auth = { authorization: `Bearer ${token}` };
  });

  afterAll(async () => {
    await app.stop();
  });

  it('replays the stored response to a retry with the same key', async () => {
    const headers = { ...auth, 'idempotency-key': 'pay-1' };
    const first = await app.client.post('/v1/payments', {
      headers,
      body: { amount: 10 },
    });
    const retry = await app.client.post('/v1/payments', {
      headers,
      body: { amount: 10 },
    });

    expect(first.status).toBe(201);
    expect(retry.status).toBe(201);
    expect(retry.body).toEqual(first.body);
  });

  it('runs again for a different key', async () => {
    const first = await app.client.post('/v1/payments', {
      headers: { ...auth, 'idempotency-key': 'pay-2' },
      body: { amount: 5 },
    });
    const second = await app.client.post('/v1/payments', {
      headers: { ...auth, 'idempotency-key': 'pay-3' },
      body: { amount: 5 },
    });

    expect(second.body).not.toEqual(first.body);
  });

  it('rejects a key reused with a different body with 422', async () => {
    await app.client.post('/v1/payments', {
      headers: { ...auth, 'idempotency-key': 'pay-4' },
      body: { amount: 1 },
    });
    const reused = await app.client.post('/v1/payments', {
      headers: { ...auth, 'idempotency-key': 'pay-4' },
      body: { amount: 2 },
    });

    expect(reused.status).toBe(422);
    expect(reused.body).toMatchObject({
      code: 'PLATFORM.HTTP.IDEMPOTENCY_KEY_REUSE',
    });
  });

  it('requires the header on a route that declares it required', async () => {
    const response = await app.client.post('/v1/payments', {
      headers: auth,
      body: { amount: 1 },
    });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: 'PLATFORM.HTTP.IDEMPOTENCY_KEY_MISSING',
    });
  });

  it('rejects a key with characters outside visible ASCII', async () => {
    const response = await app.client.post('/v1/payments', {
      headers: { ...auth, 'idempotency-key': 'has space' },
      body: { amount: 1 },
    });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: 'PLATFORM.HTTP.IDEMPOTENCY_KEY_INVALID',
    });
  });

  it('frees the key after a failed run so a retry runs the handler', async () => {
    const headers = { ...auth, 'idempotency-key': 'pay-5' };
    const failed = await app.client.post('/v1/payments', {
      headers,
      body: { amount: -1 },
    });
    const retried = await app.client.post('/v1/payments', {
      headers,
      body: { amount: -1 },
    });

    expect(failed.status).toBe(409);
    expect(retried.status).toBe(409);
  });

  it('runs without protection when an optional key is absent', async () => {
    const first = await app.client.post('/v1/transfers', {
      headers: auth,
      body: { amount: 3 },
    });
    const second = await app.client.post('/v1/transfers', {
      headers: auth,
      body: { amount: 3 },
    });

    expect(first.status).toBe(201);
    expect(second.body).not.toEqual(first.body);
  });
});

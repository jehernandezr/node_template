import { defineServiceContract, PlatformErrorCode } from '@contracts/platform';
import {
  HeldController,
  HttpTestApp,
  type StartedHttpTestApp,
} from './utils/index.ts';

const heldContract = defineServiceContract({
  service: 'held',
  description: 'Contract without routes: the held controller has no endpoint.',
  routes: {},
});

describe('LoadSheddingMiddleware', () => {
  let app: StartedHttpTestApp;

  beforeAll(async () => {
    app = await HttpTestApp.start({
      controllers: [HeldController],
      contract: heldContract,
      env: { HTTP_MAX_IN_FLIGHT: '1', HTTP_SHED_RETRY_AFTER: '3s' },
    });
  });

  afterEach(() => {
    HeldController.releaseAll();
  });

  afterAll(async () => {
    await app.stop();
  });

  async function holdOne(): Promise<{ response: Promise<unknown> }> {
    let settled = false;
    const pending = app.client.get('/held').finally(() => {
      settled = true;
    });
    while (HeldController.held === 0 && !settled) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    return { response: pending };
  }

  it('answers 503 with Retry-After once the instance serves its limit', async () => {
    const held = await holdOne();

    const response = await app.client.get('/held');

    expect(response.status).toBe(503);
    expect(response.headers.get('retry-after')).toBe('3');
    expect(response.body).toMatchObject({
      code: PlatformErrorCode.ResilienceOverloaded,
    });
    HeldController.releaseAll();
    await held.response;
  });

  it('never sheds the liveness probe', async () => {
    const held = await holdOne();

    const response = await app.client.get('/health/live');

    expect(response.status).toBe(200);
    HeldController.releaseAll();
    await held.response;
  });

  it('serves again once the held request answers', async () => {
    const held = await holdOne();
    HeldController.releaseAll();
    await held.response;

    const next = await holdOne();
    HeldController.releaseAll();

    await expect(next.response).resolves.toMatchObject({ status: 200 });
  });
});

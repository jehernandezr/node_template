import 'reflect-metadata';
import { Test, type TestingModule } from '@nestjs/testing';
import { RpcMetadata } from '../../contract/rpc-metadata.ts';
import { InternalApiReason } from '../../contract/internal-api-reason.enum.ts';
import { HmacSigner } from '../../signing/hmac-signer.ts';
import { InternalClient } from '../../client/internal-client.ts';
import { InternalApiController } from '../internal-api.controller.ts';
import { InternalApiModule } from '../internal-api.module.ts';
import { InternalTransportKind } from '../internal-transport-kind.enum.ts';
import { HttpOutcomeReader } from '../../transport/http-outcome-reader.ts';
import { HttpTransport } from '../../transport/http-transport.ts';
import { ServiceBaseUrls } from '../../transport/service-base-urls.ts';
import {
  RpcOutcome,
  RpcOutcomeKind,
  RetryAfterParser,
} from '@platform/primitives';
import { FixedClock } from '@platform/kernel/test-utils';
import { Clock } from '@platform/kernel';
import { randomBytes } from 'node:crypto';
import { InMemoryProcessedRpcStore } from '../../__tests__/utils/index.ts';
import { InternalApiPlatformTestingModule } from './utils/internal-api-platform-testing.module.ts';
import { E2eCalls } from './utils/e2e-rpcs.ts';
import { GreeterHandlers } from './utils/greeter-handlers.ts';
import { NodeHttpTestServer } from './utils/node-http-test-server.ts';

const SECRET = randomBytes(32).toString('hex');
const PREVIOUS_SECRET = randomBytes(32).toString('hex');
const TRACEPARENT = '00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01';
const SKEW_TABLE: Array<[number, Record<string, unknown>]> = [
  [-59_000, { kind: RpcOutcomeKind.Success }],
  [59_000, { kind: RpcOutcomeKind.Success }],
  [
    -61_000,
    {
      kind: RpcOutcomeKind.ProtocolViolation,
      reason: InternalApiReason.Unauthenticated,
    },
  ],
  [
    61_000,
    {
      kind: RpcOutcomeKind.ProtocolViolation,
      reason: InternalApiReason.Unauthenticated,
    },
  ],
];

describe('Internal API end to end over HTTP', () => {
  let serverRef: TestingModule;
  let clientRef: TestingModule;
  let server: NodeHttpTestServer;
  let serverUrl: string;
  let handlers: GreeterHandlers;
  let client: InternalClient;
  const serverClock = (): Clock => serverRef.get(Clock);

  beforeAll(async () => {
    serverRef = await Test.createTestingModule({
      imports: [
        InternalApiPlatformTestingModule,
        InternalApiModule.forRoot({
          transport: InternalTransportKind.InProcess,
          processedStore: InMemoryProcessedRpcStore,
          rpcs: [E2eCalls.Greet, E2eCalls.Flaky],
          http: {
            baseUrls: {},
            secret: SECRET,
            previousSecret: PREVIOUS_SECRET,
          },
        }),
      ],
      providers: [GreeterHandlers],
    }).compile();
    await serverRef.init();
    handlers = serverRef.get(GreeterHandlers);
    server = new NodeHttpTestServer(serverRef.get(InternalApiController));
    serverUrl = await server.start();

    clientRef = await Test.createTestingModule({
      imports: [
        InternalApiPlatformTestingModule,
        InternalApiModule.forRoot({
          transport: InternalTransportKind.Http,
          processedStore: InMemoryProcessedRpcStore,
          rpcs: [],
          remoteRpcs: [E2eCalls.Greet, E2eCalls.Flaky],
          http: { baseUrls: { greeter: serverUrl }, secret: SECRET },
        }),
      ],
    }).compile();
    await clientRef.init();
    client = clientRef.get(InternalClient);
  });

  afterAll(async () => {
    await server.stop();
    await clientRef.close();
    await serverRef.close();
  });

  it('calls a remote call and carries the RPC metadata to the handler', async () => {
    const outcome = await client.call(
      E2eCalls.Greet,
      { name: 'Ana' },
      {
        idempotencyKey: 'greet-ana-1',
        traceparent: TRACEPARENT,
        tenantId: 'tenant-1',
        actorId: 'actor-1',
      },
    );

    expect(outcome).toEqual(RpcOutcome.success({ greeting: 'Hello Ana' }));
    expect(handlers.lastContext).toMatchObject({
      idempotencyKey: 'greet-ana-1',
      traceparent: TRACEPARENT,
      tenantId: 'tenant-1',
      actorId: 'actor-1',
    });
  });

  it('rejects an invalid input on the client without calling the handler', async () => {
    const before = handlers.greetCalls;

    const outcome = await client.callById(
      E2eCalls.Greet.id,
      { name: 5 },
      { idempotencyKey: 'greet-invalid-1' },
    );

    expect(outcome).toMatchObject({
      kind: RpcOutcomeKind.BusinessError,
      code: RpcMetadata.INVALID_INPUT_CODE,
    });
    expect(handlers.greetCalls).toBe(before);
  });

  it('accepts an RPC signed with the previous secret while a rotation reaches every service', async () => {
    const transport = new HttpTransport(
      new ServiceBaseUrls({ greeter: serverUrl }),
      new HmacSigner(PREVIOUS_SECRET, serverClock()),
      new HttpOutcomeReader(new RetryAfterParser(serverClock())),
      globalThis.fetch,
    );

    const outcome = await transport.invoke(
      E2eCalls.Greet.id,
      { name: 'Ana' },
      {
        idempotencyKey: 'greet-previous-secret-1',
        deadline: serverClock().now().getTime() + 5_000,
      },
    );

    expect(outcome).toMatchObject({ kind: RpcOutcomeKind.Success });
  });

  it('rejects an RPC signed with another secret as unauthenticated', async () => {
    const before = handlers.greetCalls;
    const transport = new HttpTransport(
      new ServiceBaseUrls({ greeter: serverUrl }),
      new HmacSigner('another-secret-of-the-test', serverClock()),
      new HttpOutcomeReader(new RetryAfterParser(serverClock())),
      globalThis.fetch,
    );

    const outcome = await transport.invoke(
      E2eCalls.Greet.id,
      { name: 'Ana' },
      {
        idempotencyKey: 'greet-forged-1',
        deadline: serverClock().now().getTime() + 5_000,
      },
    );

    expect(outcome).toMatchObject({
      kind: RpcOutcomeKind.ProtocolViolation,
      reason: InternalApiReason.Unauthenticated,
    });
    expect(handlers.greetCalls).toBe(before);
  });

  it.each(SKEW_TABLE)(
    'accepts or rejects an RPC whose clock is off by %i ms',
    async (skewMs, expected) => {
      const transport = new HttpTransport(
        new ServiceBaseUrls({ greeter: serverUrl }),
        new HmacSigner(
          SECRET,
          new FixedClock(new Date(serverClock().now().getTime() + skewMs)),
        ),
        new HttpOutcomeReader(new RetryAfterParser(serverClock())),
        globalThis.fetch,
      );

      const outcome = await transport.invoke(
        E2eCalls.Greet.id,
        { name: 'Ana' },
        {
          idempotencyKey: `skew-${skewMs}`,
          deadline: serverClock().now().getTime() + 5_000,
        },
      );

      expect(outcome).toMatchObject(expected);
    },
  );

  it('retries a transient failure of an idempotent remote call until it succeeds', async () => {
    const outcome = await client.call(
      E2eCalls.Flaky,
      {},
      { idempotencyKey: 'flaky-1' },
    );

    expect(outcome).toEqual(RpcOutcome.success({ attempts: 2 }));
    expect(handlers.flakyCalls).toBe(2);
  });

  it('runs the handler once for two RPCs with the same idempotency key', async () => {
    const before = handlers.greetCalls;
    const options = { idempotencyKey: 'bea-1' };

    const first = await client.call(E2eCalls.Greet, { name: 'Bea' }, options);
    const second = await client.call(E2eCalls.Greet, { name: 'Bea' }, options);

    expect(second).toEqual(first);
    expect(handlers.greetCalls).toBe(before + 1);
  });
});

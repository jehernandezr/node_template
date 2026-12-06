import 'reflect-metadata';
import { Test } from '@nestjs/testing';
import { Transport } from '../../transport/transport.ts';
import { InProcessTransport } from '../../transport/in-process-transport.ts';
import { LocalFirstTransport } from '../../transport/local-first-transport.ts';
import { InternalClient } from '../../client/internal-client.ts';
import { ContractRegistry } from '../../contract/contract-registry.ts';
import { InternalApiErrorCode } from '../../errors/internal-api-error-code.enum.ts';
import {
  InMemoryProcessedCallStore,
  RecordingRequestSigner,
} from '../../__tests__/utils/index.ts';
import { InternalCallAuthenticator } from '../../auth/internal-call-authenticator.ts';
import { LatticeIdentityAuthenticator } from '../../auth/lattice-identity-authenticator.ts';
import { InternalRouter } from '../../server/internal-router.ts';
import { InternalApiModule } from '../internal-api.module.ts';
import { InternalTransportKind } from '../internal-transport-kind.enum.ts';
import { PublishedContracts } from '../published-contracts.ts';
import { InternalApiPlatformTestingModule } from './utils/index.ts';

const HTTP_OPTIONS = {
  baseUrls: { billing: 'http://127.0.0.1:9' },
  secret: 'test-secret-of-the-internal-api',
};

describe('InternalApiModule wiring', () => {
  it('resolves the in-process graph with the router, the client and both catalogues', async () => {
    const ref = await Test.createTestingModule({
      imports: [
        InternalApiPlatformTestingModule,
        InternalApiModule.forRoot({
          transport: InternalTransportKind.InProcess,
          processedStore: InMemoryProcessedCallStore,
          calls: [],
        }),
      ],
    }).compile();

    expect(ref.get(Transport)).toBeInstanceOf(InProcessTransport);
    expect(ref.get(InternalRouter)).toBeInstanceOf(InternalRouter);
    expect(ref.get(InternalClient)).toBeInstanceOf(InternalClient);
    expect(ref.get(ContractRegistry)).not.toBe(ref.get(PublishedContracts));
  });

  it('uses the HTTP transport for other services and the local router for its own calls when the service asks for it', async () => {
    const ref = await Test.createTestingModule({
      imports: [
        InternalApiPlatformTestingModule,
        InternalApiModule.forRoot({
          transport: InternalTransportKind.Http,
          processedStore: InMemoryProcessedCallStore,
          calls: [],
          http: HTTP_OPTIONS,
        }),
      ],
    }).compile();

    expect(ref.get(Transport)).toBeInstanceOf(LocalFirstTransport);
  });

  it('refuses to compose the module without a transport or a store', () => {
    expect(() =>
      InternalApiModule.forRoot({
        calls: [],
        processedStore: InMemoryProcessedCallStore,
      }),
    ).toThrow(
      expect.objectContaining({
        code: InternalApiErrorCode.InvalidConfiguration,
      }),
    );
  });

  it('fails to start the HTTP transport without the http options', async () => {
    await expect(
      Test.createTestingModule({
        imports: [
          InternalApiPlatformTestingModule,
          InternalApiModule.forRoot({
            transport: InternalTransportKind.Http,
            processedStore: InMemoryProcessedCallStore,
            calls: [],
          }),
        ],
      }).compile(),
    ).rejects.toMatchObject({
      code: InternalApiErrorCode.InvalidConfiguration,
    });
  });

  it('verifies incoming calls with the given authenticator and needs no secret with a signer', async () => {
    const authenticator = new LatticeIdentityAuthenticator({
      rolePrefix: 'nt-dev',
      callers: ['tasks'],
    });
    const ref = await Test.createTestingModule({
      imports: [
        InternalApiPlatformTestingModule,
        InternalApiModule.forRoot({
          transport: InternalTransportKind.Http,
          processedStore: InMemoryProcessedCallStore,
          calls: [],
          http: {
            baseUrls: HTTP_OPTIONS.baseUrls,
            authenticator,
            signer: new RecordingRequestSigner(),
          },
        }),
      ],
    }).compile();

    expect(ref.get(InternalCallAuthenticator, { strict: false })).toBe(
      authenticator,
    );
  });

  it('fails to start without the secret when an authenticator is missing', async () => {
    await expect(
      Test.createTestingModule({
        imports: [
          InternalApiPlatformTestingModule,
          InternalApiModule.forRoot({
            transport: InternalTransportKind.Http,
            processedStore: InMemoryProcessedCallStore,
            calls: [],
            http: {
              baseUrls: HTTP_OPTIONS.baseUrls,
              signer: new RecordingRequestSigner(),
            },
          }),
        ],
      }).compile(),
    ).rejects.toMatchObject({
      code: InternalApiErrorCode.InvalidConfiguration,
    });
  });
});

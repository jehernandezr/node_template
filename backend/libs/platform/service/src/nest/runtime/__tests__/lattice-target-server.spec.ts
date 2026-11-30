import type { IncomingMessage, ServerResponse } from 'node:http';
import type { HttpAdapterHost } from '@nestjs/core';
import { InternalHeader, LatticeEntries } from '@platform/internal-api';
import { LatticeTargetServer } from '../lattice-target-server.js';

const IDENTITY =
  'Principal=arn:aws:sts::123456789012:assumed-role/nt-dev-tasks-api-task/s1; Type=AWS_IAM';

describe('LatticeTargetServer', () => {
  const entries = new LatticeEntries();
  const application = (
    request: IncomingMessage,
    response: ServerResponse,
  ): void => {
    response.end(
      JSON.stringify({
        header: request.headers[InternalHeader.LatticeIdentity] ?? null,
        identity: entries.identityOf(request) ?? null,
      }),
    );
  };
  const host = {
    httpAdapter: { getInstance: () => application },
  } as unknown as HttpAdapterHost;
  let server: LatticeTargetServer;

  beforeEach(() => {
    server = new LatticeTargetServer(host, entries);
  });

  afterEach(async () => {
    await server.onModuleDestroy();
  });

  it('admits each request with its caller identity before the application reads it', async () => {
    const address = await server.listen(0, '127.0.0.1');

    const response = await fetch(
      `http://${address.host}:${address.port}/internal/operations/x`,
      {
        method: 'POST',
        headers: { [InternalHeader.LatticeIdentity]: IDENTITY },
      },
    );

    await expect(response.json()).resolves.toEqual({
      header: null,
      identity: IDENTITY,
    });
  });

  it('stops listening on shutdown', async () => {
    const address = await server.listen(0, '127.0.0.1');

    await server.onModuleDestroy();

    await expect(
      fetch(`http://${address.host}:${address.port}/health`),
    ).rejects.toThrow();
  });

  it('has nothing to drain when it never listened', async () => {
    await expect(server.onModuleDestroy()).resolves.toBeUndefined();
  });
});

import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  BillingErrorCode,
  CheckQuotaRpc,
  type UsageMetric,
} from '@contracts/billing';
import { InternalApiRoute } from '@platform/internal-api';
import { RpcOutcome } from '@platform/primitives';
import type { TestServer } from '@platform/service/test-utils';

/**
 * Fake billing for files: it answers the quota checks with the limits a test sets, and that the tenant has no
 * subscription otherwise, so its quotas do not apply.
 */
export class BillingStub implements TestServer {
  private readonly limits = new Map<string, number>();
  private readonly server: Server = createServer((request, response) => {
    this.answer(request, response).catch((error: unknown) => {
      if (!response.headersSent) {
        response.writeHead(500);
      }
      response.end(String(error));
    });
  });

  /** Listens on a free local port. */
  async start(): Promise<void> {
    await new Promise<void>((resolve) =>
      this.server.listen(0, '127.0.0.1', resolve),
    );
  }

  /** Stops listening. */
  async stop(): Promise<void> {
    this.server.closeAllConnections();
    await new Promise<void>((resolve) => this.server.close(() => resolve()));
  }

  /**
   * The base URL files calls billing at.
   * @returns The URL of the stub.
   */
  baseUrl(): string {
    const { port } = this.server.address() as AddressInfo;
    return `http://127.0.0.1:${port}`;
  }

  /**
   * Gives a tenant a limit of a metric in its plan.
   * @param tenantId Tenant.
   * @param metric Metric.
   * @param limit Limit of the plan.
   */
  limit(tenantId: string, metric: UsageMetric, limit: number): void {
    this.limits.set(`${tenantId}:${metric}`, limit);
  }

  private async answer(
    request: IncomingMessage,
    response: ServerResponse,
  ): Promise<void> {
    const chunks: Buffer[] = [];
    for await (const chunk of request) {
      chunks.push(chunk as Buffer);
    }
    const { input } = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
      input: { tenantId: string; metric: UsageMetric };
    };
    const limit = (request.url ?? '').endsWith(
      InternalApiRoute.pathOf(CheckQuotaRpc.id),
    )
      ? this.limits.get(`${input.tenantId}:${input.metric}`)
      : undefined;
    const outcome =
      limit === undefined
        ? RpcOutcome.businessError(BillingErrorCode.SubscriptionNotFound)
        : RpcOutcome.success({
            metric: input.metric,
            limit,
            used: 0,
            allowed: true,
          });
    response
      .writeHead(200, { 'content-type': 'application/json' })
      .end(JSON.stringify({ outcome }));
  }
}

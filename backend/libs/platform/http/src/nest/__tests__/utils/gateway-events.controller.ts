import type { RouteRequest } from '@contracts/platform';
import { RequestContextStore } from '@platform/observability';
import { Endpoint } from '../../endpoint.decorator.ts';
import { Input } from '../../input.decorator.ts';
import { Resource } from '../../resource.decorator.ts';
import { ReceiveGatewayEventRoute } from './demo-contract.ts';
import { DemoResource } from './demo-resource.enum.ts';

/** Signed webhook route: keeps the events that passed the signature check and the tenant each one ran in. */
@Resource(DemoResource.Items)
export class GatewayEventsController {
  readonly received: string[] = [];
  readonly tenants: (string | undefined)[] = [];

  constructor(private readonly store: RequestContextStore) {}

  @Endpoint(ReceiveGatewayEventRoute)
  receive(@Input() input: RouteRequest<typeof ReceiveGatewayEventRoute>): void {
    this.received.push(input.event);
    this.tenants.push(this.store.current()?.tenantId);
  }
}

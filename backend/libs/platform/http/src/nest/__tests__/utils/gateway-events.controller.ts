import type { RouteRequest } from '@contracts/platform';
import { Endpoint } from '../../endpoint.decorator.ts';
import { Input } from '../../input.decorator.ts';
import { Resource } from '../../resource.decorator.ts';
import { ReceiveGatewayEventRoute } from './demo-contract.ts';
import { DemoResource } from './demo-resource.enum.ts';

/** Signed webhook route: keeps the events that passed the signature check. */
@Resource(DemoResource.Items)
export class GatewayEventsController {
  readonly received: string[] = [];

  @Endpoint(ReceiveGatewayEventRoute)
  receive(@Input() input: RouteRequest<typeof ReceiveGatewayEventRoute>): void {
    this.received.push(input.event);
  }
}

import { randomUUID } from 'node:crypto';
import type { RouteRequest } from '@contracts/platform';
import { AuthMethod } from '../../../auth-method.enum.ts';
import { RateLimitTier } from '../../../rate-limit-tier.enum.ts';
import { Endpoint } from '../../endpoint.decorator.ts';
import { Input } from '../../input.decorator.ts';
import { Resource } from '../../resource.decorator.ts';
import {
  ApiKeyItemsRoute,
  CreateItemRoute,
  GoneItemsRoute,
  ListItemsRoute,
  OldItemsRoute,
} from './demo-contract.ts';
import { DemoResource } from './demo-resource.enum.ts';

/** Item routes, with and without deprecation. */
@Resource(DemoResource.Items)
export class ItemsController {
  @Endpoint(CreateItemRoute, { rateLimit: RateLimitTier.Standard })
  createItem(@Input() input: RouteRequest<typeof CreateItemRoute>) {
    return { id: randomUUID(), name: input.name };
  }

  @Endpoint(ListItemsRoute, { rateLimit: RateLimitTier.Standard })
  listItems(@Input() input: RouteRequest<typeof ListItemsRoute>) {
    return { limit: input.limit };
  }

  @Endpoint(OldItemsRoute, { rateLimit: RateLimitTier.Standard })
  oldItems() {
    return { ok: true as const };
  }

  @Endpoint(GoneItemsRoute, { rateLimit: RateLimitTier.Standard })
  goneItems() {
    return { ok: true as const };
  }

  @Endpoint(ApiKeyItemsRoute, { auth: [AuthMethod.Jwt, AuthMethod.ApiKey] })
  apiKeyItems() {
    return { ok: true as const };
  }
}

import type { Actor } from '@platform/auth';
import { RequestContextStore } from '@platform/observability';
import { CurrentActor } from '../../current-actor.decorator.ts';
import { Endpoint } from '../../endpoint.decorator.ts';
import { RateLimitTier } from '../../../rate-limit-tier.enum.ts';
import { Resource } from '../../resource.decorator.ts';
import {
  DangerousRoute,
  GetMeRoute,
  ReadSecretRoute,
} from './demo-contract.ts';
import { DemoResource } from './demo-resource.enum.ts';

/** Routes of the authenticated user. */
@Resource(DemoResource.Me)
export class MeController {
  constructor(private readonly store: RequestContextStore) {}

  @Endpoint(GetMeRoute)
  getMe(@CurrentActor() actor: Actor | undefined) {
    const context = this.store.current();
    return {
      ...(actor !== undefined && 'userId' in actor && { userId: actor.userId }),
      tenantId: context?.tenantId,
    };
  }

  @Endpoint(ReadSecretRoute)
  readSecret() {
    return { ok: true as const };
  }

  @Endpoint(DangerousRoute, { rateLimit: RateLimitTier.Sensitive })
  dangerous() {
    return undefined;
  }
}

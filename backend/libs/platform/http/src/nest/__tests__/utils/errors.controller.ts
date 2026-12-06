import { Endpoint } from '../../endpoint.decorator.ts';
import { RateLimitTier } from '../../../rate-limit-tier.enum.ts';
import { Resource } from '../../resource.decorator.ts';
import { DemoConflictError } from './demo-conflict.error.ts';
import {
  BadOutputRoute,
  BoomRoute,
  ConflictRoute,
  SlowRoute,
} from './demo-contract.ts';
import { DemoResource } from './demo-resource.enum.ts';

/** Routes that fail on purpose, to test the error filter and the time cap. */
@Resource(DemoResource.Errors)
export class ErrorsController {
  @Endpoint(BoomRoute, { rateLimit: RateLimitTier.Standard })
  boom(): never {
    throw new Error('internal detail that must not leave the server');
  }

  @Endpoint(BadOutputRoute, { rateLimit: RateLimitTier.Standard })
  badOutput() {
    return { ok: 'yes' };
  }

  @Endpoint(ConflictRoute, { rateLimit: RateLimitTier.Standard })
  conflict(): never {
    throw new DemoConflictError('item already exists');
  }

  @Endpoint(SlowRoute, { rateLimit: RateLimitTier.Standard, timeoutMs: 50 })
  async slow(): Promise<undefined> {
    await new Promise((resolve) => setTimeout(resolve, 200));
    return undefined;
  }
}

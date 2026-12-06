import { Injectable, type ExecutionContext } from '@nestjs/common';
import { RateLimitKeyResolver } from './rate-limit-key-resolver.ts';
import { RateLimitKey } from './rate-limit-key.enum.ts';

/** Limits by the request IP. Without an IP, all share the anonymous key. */
@Injectable()
export class IpRateLimitKeyResolver extends RateLimitKeyResolver {
  override resolve(context: ExecutionContext): string {
    const ip = context.switchToHttp().getRequest<{ ip?: string }>().ip;
    return ip === undefined || ip === '' ? RateLimitKey.Anonymous : ip;
  }
}

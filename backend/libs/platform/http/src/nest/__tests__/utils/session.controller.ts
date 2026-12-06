import { randomBytes } from 'node:crypto';
import type { RouteRequest } from '@contracts/platform';
import { RateLimitTier } from '../../../rate-limit-tier.enum.ts';
import { SessionCookieMode } from '../../../session-cookie-mode.enum.ts';
import { Endpoint } from '../../endpoint.decorator.ts';
import { Input } from '../../input.decorator.ts';
import { Resource } from '../../resource.decorator.ts';
import {
  ClearSessionRoute,
  IssueSessionRoute,
  LimitedRoute,
  RotateSessionRoute,
} from './demo-contract.ts';
import { DemoResource } from './demo-resource.enum.ts';

/** Session routes of the web and native channels. */
@Resource(DemoResource.Auth)
export class SessionController {
  @Endpoint(IssueSessionRoute, {
    rateLimit: RateLimitTier.Standard,
    sessionCookie: SessionCookieMode.Issue,
  })
  issueSession() {
    return {
      sessionToken: `st1_${randomBytes(16).toString('hex')}`,
      accessToken: 'access-token',
    };
  }

  @Endpoint(RotateSessionRoute, {
    rateLimit: RateLimitTier.Standard,
    sessionCookie: SessionCookieMode.Rotate,
  })
  rotateSession(@Input() input: RouteRequest<typeof RotateSessionRoute>) {
    return {
      accessToken: 'access-token',
      ...(input.sessionToken !== undefined && {
        sessionToken: input.sessionToken,
      }),
    };
  }

  @Endpoint(ClearSessionRoute, {
    rateLimit: RateLimitTier.Standard,
    sessionCookie: SessionCookieMode.Clear,
  })
  clearSession() {
    return undefined;
  }

  @Endpoint(LimitedRoute)
  limited() {
    return undefined;
  }
}

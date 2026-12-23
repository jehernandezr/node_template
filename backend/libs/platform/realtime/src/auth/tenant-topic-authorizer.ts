import type { StreamPrincipal } from './stream-principal.ts';
import { TopicAuthorizer } from './topic-authorizer.ts';

/**
 * `TopicAuthorizer` that lets a principal follow any topic of its tenant; the tenant scope comes from the topic's
 * channel. A service with private topics provides its own authorizer.
 */
export class TenantTopicAuthorizer extends TopicAuthorizer {
  override async canFollow(principal: StreamPrincipal): Promise<boolean> {
    return principal.tenantId.length > 0;
  }
}

import type { StreamPrincipal } from './stream-principal.ts';

/** Port that decides whether a principal may follow a broadcast topic of its tenant. */
export abstract class TopicAuthorizer {
  /**
   * Whether the principal may follow the topic.
   * @param principal Who connects.
   * @param topic The topic, already checked by `RealtimeTopics.parse`.
   * @returns True to follow it.
   */
  abstract canFollow(
    principal: StreamPrincipal,
    topic: string,
  ): Promise<boolean>;
}

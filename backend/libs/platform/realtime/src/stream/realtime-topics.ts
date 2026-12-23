/**
 * Broadcast topics: a channel many viewers follow, such as a showtime's seat map or a live chat. A topic lives inside
 * its tenant, so its channel is `topic:<tenant>:<topic>` and nobody follows another tenant's topic.
 */
export class RealtimeTopics {
  static readonly MAX_PER_CONNECTION = 10;
  private static readonly NAME = /^[a-z0-9][a-z0-9:._-]{0,127}$/;

  /**
   * The stream channel of a topic.
   * @param tenantId Tenant the topic belongs to.
   * @param topic Name of the topic.
   * @returns The channel.
   */
  static channelOf(tenantId: string, topic: string): string {
    return `topic:${tenantId}:${topic}`;
  }

  /**
   * Reads and checks the topics a client asks to follow: names of lower case letters, digits, `:`, `.`, `_` and `-`,
   * without repeats and at most `MAX_PER_CONNECTION`.
   * @param requested Topics as the transport received them.
   * @returns The topics, or `null` when one is malformed or there are too many.
   */
  static parse(requested: unknown): readonly string[] | null {
    if (requested === undefined || requested === null || requested === '') {
      return [];
    }
    const topics =
      typeof requested === 'string' ? requested.split(',') : requested;
    if (
      !Array.isArray(topics) ||
      topics.length > RealtimeTopics.MAX_PER_CONNECTION ||
      !topics.every(
        (topic) => typeof topic === 'string' && RealtimeTopics.NAME.test(topic),
      )
    ) {
      return null;
    }
    return [...new Set(topics as string[])];
  }
}

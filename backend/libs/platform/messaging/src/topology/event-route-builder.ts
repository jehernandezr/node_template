import {
  type EventDefinition,
  MessageKind,
} from '../contracts/message-contract.ts';
import { RouteDef } from './route-def.ts';
import { TargetKind } from './target-kind.enum.ts';
import type { TopicDef } from './topic-def.ts';

/** Second step of `Route.event(...)`. */
export class EventRouteBuilder {
  private readonly type: string;
  private readonly contract: EventDefinition | null;

  constructor(source: string | EventDefinition) {
    this.type = typeof source === 'string' ? source : source.type;
    this.contract = typeof source === 'string' ? null : source;
  }

  /**
   * Publishes this event type to a topic.
   * @param topic Target topic.
   * @returns The route.
   */
  to(topic: TopicDef): RouteDef {
    return new RouteDef(
      MessageKind.Event,
      this.type,
      topic,
      TargetKind.Topic,
      this.contract,
    );
  }
}

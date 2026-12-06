import {
  type CommandDefinition,
  MessageKind,
} from '../contracts/message-contract.ts';
import type { QueueDef } from './queue-def.ts';
import { RouteDef } from './route-def.ts';
import { TargetKind } from './target-kind.enum.ts';

/** Second step of `Route.command(...)`. */
export class CommandRouteBuilder {
  private readonly type: string;
  private readonly contract: CommandDefinition | null;

  constructor(source: string | CommandDefinition) {
    this.type = typeof source === 'string' ? source : source.type;
    this.contract = typeof source === 'string' ? null : source;
  }

  /**
   * Sends this command type to a queue.
   * @param queue Target queue.
   * @returns The route.
   */
  to(queue: QueueDef): RouteDef {
    return new RouteDef(
      MessageKind.Command,
      this.type,
      queue,
      TargetKind.Queue,
      this.contract,
    );
  }
}

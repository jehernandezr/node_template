import { ActingMember } from '@platform/auth';
import { UsageMetric } from '@contracts/billing';
import type { Actor } from '@platform/auth';
import type { RouteEvents } from '@platform/http';
import {
  CurrentActor,
  Endpoint,
  Events,
  Input,
  Resource,
} from '@platform/http/nest';
import { Quota } from '@platform/quotas/nest';
import {
  AskAssistantRoute,
  type AskAssistantRequest,
  type AssistantAnswer,
  type AssistantTextDelta,
} from '@contracts/tasks';
import { TasksResource } from '../../../shared/enums/tasks-resource.enum.ts';
import { AskAssistantUseCase } from '../application/ask-assistant.use-case.ts';

/** HTTP route of the assistant that answers questions about the tasks of the actor's tenant. */
@Resource(TasksResource.Assistant)
export class AssistantController {
  constructor(private readonly askAssistant: AskAssistantUseCase) {}

  /**
   * Answers a question about the tasks of the actor's tenant.
   * @param input The question and the earlier exchanges of its conversation.
   * @param actor Signed-in actor, whose tenant and user the model's calls are charged to.
   * @param events Where the text goes as the model writes it, when the client asked for the stream.
   * @returns The answer and the tasks it looked at.
   */
  @Endpoint(AskAssistantRoute)
  @Quota(UsageMetric.ApiCalls)
  ask(
    @Input() input: AskAssistantRequest,
    @CurrentActor() actor: Actor | null,
    @Events() events: RouteEvents<AssistantTextDelta> | null,
  ): Promise<AssistantAnswer> {
    const member = ActingMember.of(actor);
    return this.askAssistant.execute(
      { tenantId: member.tenantId, userId: member.ref.userId },
      input,
      events === null
        ? null
        : (text) => {
            if (text !== '') events.send({ text });
          },
    );
  }
}

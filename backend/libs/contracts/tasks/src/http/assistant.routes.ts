import {
  Access,
  defineRoute,
  HttpMethod,
  PlatformErrorCode,
} from '@contracts/platform';
import { BillingErrorCode } from '@contracts/billing';
import {
  Permission,
  PlanFeature,
  SessionGuardErrors,
} from '@contracts/identity';
import { TasksErrorCode, TasksRoute } from '../enums/identifiers.enum.ts';
import {
  AskAssistantRequestSchema,
  AssistantAnswerSchema,
  AssistantTextDeltaSchema,
} from '../schemas/assistant.schema.ts';

/** `POST /v1/assistant/answers`: answers a question about the tenant's tasks with the tools of the assistant. */
export const AskAssistantRoute = defineRoute({
  id: TasksRoute.AskAssistant,
  method: HttpMethod.Post,
  path: '/v1/assistant/answers',
  request: AskAssistantRequestSchema,
  response: AssistantAnswerSchema,
  events: AssistantTextDeltaSchema,
  errors: [
    ...SessionGuardErrors,
    BillingErrorCode.QuotaExceeded,
    PlatformErrorCode.AccessFeatureNotIncluded,
    PlatformErrorCode.ValidationInvalidInput,
    TasksErrorCode.AssistantUnavailable,
    TasksErrorCode.AssistantDeclined,
    TasksErrorCode.AssistantUserLimitReached,
  ],
  access: Access.authenticated({
    permissions: [Permission.TasksRead],
    features: [PlanFeature.AiAssistant],
  }),
  description:
    'Answers a question about the tasks of the active tenant, searching them with the permissions of the user; with `Accept: text/event-stream` it streams the text as the model writes it.',
});

import { defineErrorCatalog, ErrorSpecs } from '@contracts/platform';
import { TasksErrorCode as C } from '../enums/identifiers.enum.ts';

const pub = ErrorSpecs.pub;

/** Catalog of the tasks codes. */
export const tasksErrorCatalog = defineErrorCatalog(C, {
  [C.TaskNotFound]: pub(
    404,
    false,
    'The task does not exist in the active tenant.',
  ),
  [C.TaskVersionConflict]: pub(
    409,
    false,
    'The task changed since it was read: the expected version is no longer the current one.',
  ),
  [C.SearchQueryTooShort]: pub(
    400,
    false,
    'The search text is shorter than the allowed minimum.',
  ),
  [C.AssistantUnavailable]: pub(
    503,
    true,
    'The model behind the assistant did not answer; the same question can be asked again.',
  ),
  [C.AssistantDeclined]: pub(
    422,
    false,
    'The assistant declined the question or could not finish its answer.',
  ),
  [C.AssistantUserLimitReached]: pub(
    429,
    false,
    'The user spent their daily assistant tokens; `retryAfterSeconds` says when a question fits again.',
  ),
});

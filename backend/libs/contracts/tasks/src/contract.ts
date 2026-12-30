import { RecordUsageCommand } from '@contracts/billing';
import {
  defineServiceContract,
  defineTenantDirectoryRpcs,
  defineTenantDirectoryDescribeRpc,
  defineScheduledJobRpcs,
  defineFeatureFlagRpcs,
  defineTenantMoveRpcs,
} from '@contracts/platform';
import { TasksLimits } from './constants/tasks.constants.ts';
import {
  TasksErrorCode,
  TasksEvent,
  TasksRpc,
  TasksRoute,
  TasksTopic,
} from './enums/identifiers.enum.ts';
import { TaskField, TaskStatus } from './enums/tasks.enum.ts';
import { tasksErrorCatalog } from './errors/tasks-error-catalog.ts';
import {
  TaskCreatedEvent,
  TaskDeletedEvent,
  TasksEventsTopic,
  TaskUpdatedEvent,
} from './events/index.ts';
import * as http from './http/index.ts';
import * as internal from './internal/index.ts';
import * as schemas from './schemas/index.ts';

/** The tenant move RPCs of tasks, with their exact type to register and call them. */
export const TasksTenantMoveRpcs = defineTenantMoveRpcs('tasks');

/** The scheduled job RPCs of tasks, with their exact type to register and call them. */
export const TasksScheduledJobRpcs = defineScheduledJobRpcs('tasks');

/** The feature flag RPCs of tasks, with their exact type to register and call them. */
export const TasksFeatureFlagRpcs = defineFeatureFlagRpcs('tasks');

/** The tasks tenant directory describe RPC, with its exact type to register and call it. */
export const TasksTenantDirectoryDescribeRpc =
  defineTenantDirectoryDescribeRpc('tasks');

/** The tenant directory RPCs of tasks, with their exact type to register and call them. */
export const TasksTenantDirectoryRpcs = defineTenantDirectoryRpcs('tasks');

/** Contract of the tasks service: tenant tasks, search and events. */
export const tasksContract = defineServiceContract({
  service: 'tasks',
  description:
    'Organization tasks: creation, reading, search, change and deletion, an assistant that answers questions about them, and the events other services consume.',
  enums: {
    TaskStatus,
    TaskField,
    TasksErrorCode,
    TasksRoute,
    TasksRpc,
    TasksEvent,
    TasksTopic,
  },
  constants: { TasksLimits },
  schemas: {
    TaskStatus: schemas.TaskStatusSchema,
    TaskField: schemas.TaskFieldSchema,
    TaskCreatedPayload: schemas.TaskCreatedPayloadSchema,
    TaskUpdatedPayload: schemas.TaskUpdatedPayloadSchema,
    TaskDeletedPayload: schemas.TaskDeletedPayloadSchema,
    Task: schemas.TaskSchema,
    TaskPage: schemas.TaskPageSchema,
    ListTasksRequest: schemas.ListTasksRequestSchema,
    GetTaskRequest: schemas.GetTaskRequestSchema,
    CreateTaskRequest: schemas.CreateTaskRequestSchema,
    UpdateTaskRequest: schemas.UpdateTaskRequestSchema,
    DeleteTaskRequest: schemas.DeleteTaskRequestSchema,
    TaskChange: schemas.TaskChangeSchema,
    TaskChangePage: schemas.TaskChangePageSchema,
    ListTaskChangesInput: schemas.ListTaskChangesInputSchema,
    EraseTasksUserInput: schemas.EraseTasksUserInputSchema,
    EraseTasksUserResult: schemas.EraseTasksUserResultSchema,
    RestoreTasksUserInput: schemas.RestoreTasksUserInputSchema,
    RestoreTasksUserResult: schemas.RestoreTasksUserResultSchema,
    AssistantExchange: schemas.AssistantExchangeSchema,
    AskAssistantRequest: schemas.AskAssistantRequestSchema,
    AssistantTaskRef: schemas.AssistantTaskRefSchema,
    AssistantAnswer: schemas.AssistantAnswerSchema,
    AssistantTextDelta: schemas.AssistantTextDeltaSchema,
  },
  routes: {
    listTasks: http.ListTasksRoute,
    getTask: http.GetTaskRoute,
    createTask: http.CreateTaskRoute,
    updateTask: http.UpdateTaskRoute,
    deleteTask: http.DeleteTaskRoute,
    askAssistant: http.AskAssistantRoute,
  },
  rpcs: {
    listChanges: internal.ListTaskChangesRpc,
    eraseUserData: internal.EraseTasksUserDataRpc,
    restoreUserData: internal.RestoreTasksUserDataRpc,
    tenantMoveSync: TasksTenantMoveRpcs.tenantMoveSync,
    tenantMoveFinalize: TasksTenantMoveRpcs.tenantMoveFinalize,
    tenantMoveAbort: TasksTenantMoveRpcs.tenantMoveAbort,
    tenantMovePoint: TasksTenantMoveRpcs.tenantMovePoint,
    tenantMoveUnpoint: TasksTenantMoveRpcs.tenantMoveUnpoint,
    tenantMoveReopen: TasksTenantMoveRpcs.tenantMoveReopen,
    tenantMoveCleanup: TasksTenantMoveRpcs.tenantMoveCleanup,
    tenantMoveErase: TasksTenantMoveRpcs.tenantMoveErase,
    ...TasksScheduledJobRpcs,
    ...TasksFeatureFlagRpcs,
    tenantDirectoryDescribe: TasksTenantDirectoryDescribeRpc,
    tenantDirectoryPlace: TasksTenantDirectoryRpcs.tenantDirectoryPlace,
    tenantDirectoryRemove: TasksTenantDirectoryRpcs.tenantDirectoryRemove,
  },
  events: {
    taskCreated: TaskCreatedEvent,
    taskUpdated: TaskUpdatedEvent,
    taskDeleted: TaskDeletedEvent,
  },
  topics: { events: TasksEventsTopic },
  sends: [RecordUsageCommand],
  errors: { TasksErrorCode: tasksErrorCatalog },
});

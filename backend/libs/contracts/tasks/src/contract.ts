import { RecordUsageCommand } from '@contracts/billing';
import {
  defineServiceContract,
  defineTenantDirectoryCalls,
  defineTenantDirectoryDescribeCall,
  defineTenantSagasCall,
  defineTenantMoveCalls,
} from '@contracts/platform';
import { TasksLimits } from './constants/tasks.constants.ts';
import {
  TasksErrorCode,
  TasksEvent,
  TasksCall,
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

/** The tenant move calls of tasks, with their exact type to register and call them. */
export const TasksTenantMoveCalls = defineTenantMoveCalls('tasks');

/** The tasks tenant directory describe call, with its exact type to register and call it. */
export const TasksTenantDirectoryDescribeCall =
  defineTenantDirectoryDescribeCall('tasks');

/** The tasks call that lists a tenant's unsettled sagas, with its exact type to register and call it. */
export const TasksTenantSagasCall = defineTenantSagasCall('tasks');

/** The tenant directory calls of tasks, with their exact type to register and call them. */
export const TasksTenantDirectoryCalls = defineTenantDirectoryCalls('tasks');

/** Contract of the tasks service: tenant tasks, search and events. */
export const tasksContract = defineServiceContract({
  service: 'tasks',
  description:
    'Organization tasks: creation, reading, search, change and deletion, and the events other services consume.',
  enums: {
    TaskStatus,
    TaskField,
    TasksErrorCode,
    TasksRoute,
    TasksCall,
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
  },
  routes: {
    listTasks: http.ListTasksRoute,
    getTask: http.GetTaskRoute,
    createTask: http.CreateTaskRoute,
    updateTask: http.UpdateTaskRoute,
    deleteTask: http.DeleteTaskRoute,
  },
  calls: {
    listChanges: internal.ListTaskChangesCall,
    eraseUserData: internal.EraseTasksUserDataCall,
    restoreUserData: internal.RestoreTasksUserDataCall,
    tenantMoveSync: TasksTenantMoveCalls.tenantMoveSync,
    tenantMoveFinalize: TasksTenantMoveCalls.tenantMoveFinalize,
    tenantMoveAbort: TasksTenantMoveCalls.tenantMoveAbort,
    tenantMovePoint: TasksTenantMoveCalls.tenantMovePoint,
    tenantMoveUnpoint: TasksTenantMoveCalls.tenantMoveUnpoint,
    tenantMoveReopen: TasksTenantMoveCalls.tenantMoveReopen,
    tenantMoveCleanup: TasksTenantMoveCalls.tenantMoveCleanup,
    tenantDirectoryDescribe: TasksTenantDirectoryDescribeCall,
    tenantSagas: TasksTenantSagasCall,
    tenantDirectoryPlace: TasksTenantDirectoryCalls.tenantDirectoryPlace,
    tenantDirectoryRemove: TasksTenantDirectoryCalls.tenantDirectoryRemove,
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

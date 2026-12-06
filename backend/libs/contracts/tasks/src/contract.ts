import { RecordUsageCommand } from '@contracts/billing';
import {
  defineServiceContract,
  defineTenantDirectoryCalls,
  defineTenantMoveCalls,
} from '@contracts/platform';
import { TasksLimits } from './constants/tasks.constants.js';
import {
  TasksErrorCode,
  TasksEvent,
  TasksCall,
  TasksRoute,
  TasksTopic,
} from './enums/identifiers.enum.js';
import { TaskField, TaskStatus } from './enums/tasks.enum.js';
import { tasksErrorCatalog } from './errors/tasks-error-catalog.js';
import {
  TaskCreatedEvent,
  TaskDeletedEvent,
  TasksEventsTopic,
  TaskUpdatedEvent,
} from './events/index.js';
import * as http from './http/index.js';
import * as internal from './internal/index.js';
import * as schemas from './schemas/index.js';

/** The tenant move calls of tasks, with their exact type to register and call them. */
export const TasksTenantMoveCalls = defineTenantMoveCalls('tasks');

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
    ErasedTaskAuthorship: schemas.ErasedTaskAuthorshipSchema,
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
    tenantMoveSwitch: TasksTenantMoveCalls.tenantMoveSwitch,
    tenantMoveCleanup: TasksTenantMoveCalls.tenantMoveCleanup,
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

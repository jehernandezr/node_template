/** Error codes of the tasks service. */
export enum TasksErrorCode {
  TaskNotFound = 'TASKS.TASK.NOT_FOUND',
  TaskVersionConflict = 'TASKS.TASK.VERSION_CONFLICT',
  SearchQueryTooShort = 'TASKS.SEARCH.QUERY_TOO_SHORT',
  AssistantUnavailable = 'TASKS.ASSISTANT.UNAVAILABLE',
  AssistantDeclined = 'TASKS.ASSISTANT.DECLINED',
  AssistantUserLimitReached = 'TASKS.ASSISTANT.USER_LIMIT_REACHED',
}

/** Identifiers of the public routes of tasks. */
export enum TasksRoute {
  ListTasks = 'tasks.task.list',
  GetTask = 'tasks.task.get',
  CreateTask = 'tasks.task.create',
  UpdateTask = 'tasks.task.update',
  DeleteTask = 'tasks.task.delete',
  AskAssistant = 'tasks.assistant.ask',
}

/** Identifiers of the internal RPCs of tasks. */
export enum TasksRpc {
  ListChanges = 'tasks.tasks.list-changes.v1',
  EraseUserData = 'tasks.user-data.erase.v1',
  RestoreUserData = 'tasks.user-data.restore.v1',
  TenantMoveSync = 'tasks.tenant-move.sync.v1',
  TenantMoveFinalize = 'tasks.tenant-move.finalize.v1',
  TenantMoveAbort = 'tasks.tenant-move.abort.v1',
  TenantMovePoint = 'tasks.tenant-move.point.v1',
  TenantMoveUnpoint = 'tasks.tenant-move.unpoint.v1',
  TenantMoveReopen = 'tasks.tenant-move.reopen.v1',
  TenantMoveCleanup = 'tasks.tenant-move.cleanup.v1',
  TenantMoveErase = 'tasks.tenant-move.erase.v1',
  TenantDirectoryDescribe = 'tasks.tenant-directory.describe.v1',
  ScheduledJobsList = 'tasks.jobs.list.v1',
  ScheduledJobRuns = 'tasks.jobs.runs.v1',
  ScheduledJobRun = 'tasks.jobs.run.v1',
  LongJobsList = 'tasks.jobs.long-list.v1',
  LongJobCancel = 'tasks.jobs.long-cancel.v1',
  FeatureFlagsList = 'tasks.flags.list.v1',
  FeatureFlagPut = 'tasks.flags.put.v1',
  FeatureFlagRemove = 'tasks.flags.remove.v1',
  TenantDirectoryPlace = 'tasks.tenant-directory.place.v1',
  TenantDirectoryRemove = 'tasks.tenant-directory.remove.v1',
}

/** CloudEvents types of the events tasks publishes. */
export enum TasksEvent {
  TaskCreated = 'tasks.task.created.v1',
  TaskUpdated = 'tasks.task.updated.v1',
  TaskDeleted = 'tasks.task.deleted.v1',
}

/** Topics where tasks publishes its events. */
export enum TasksTopic {
  Events = 'tasks-events',
}

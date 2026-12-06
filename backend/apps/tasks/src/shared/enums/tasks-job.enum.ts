/** tasks periodic jobs. */
export enum TasksJob {
  /** Permanently removes the tasks deleted more than `TASKS_DELETED_RETENTION_DAYS` ago. */
  PurgeDeleted = 'tasks.purge-deleted',
  /** Anonymizes the authors erased more than `TASKS_ERASURE_GRACE_DAYS` ago and takes their mark away. */
  PurgeErasedAuthors = 'tasks.purge-erased-authors',
}

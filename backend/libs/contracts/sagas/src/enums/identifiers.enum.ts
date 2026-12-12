/** Identifiers of the internal RPCs of sagas. */
export enum SagasRpc {
  GetSaga = 'sagas.sagas.get.v1',
  TenantMoveSync = 'sagas.tenant-move.sync.v1',
  TenantMoveFinalize = 'sagas.tenant-move.finalize.v1',
  TenantMoveAbort = 'sagas.tenant-move.abort.v1',
  TenantMovePoint = 'sagas.tenant-move.point.v1',
  TenantMoveUnpoint = 'sagas.tenant-move.unpoint.v1',
  TenantMoveReopen = 'sagas.tenant-move.reopen.v1',
  TenantMoveCleanup = 'sagas.tenant-move.cleanup.v1',
  TenantDirectoryPlace = 'sagas.tenant-directory.place.v1',
  TenantDirectoryRemove = 'sagas.tenant-directory.remove.v1',
  TenantDirectoryDescribe = 'sagas.tenant-directory.describe.v1',
  TenantSagasList = 'sagas.sagas.list-unsettled.v1',
}

/** Identifiers of the HTTP routes of sagas. */
export enum SagasRoute {
  GetSaga = 'sagas.sagas.get',
}

/** Commands the sagas service received; retired with `StartSagaCommand`. */
export enum SagasCommand {
  StartSaga = 'sagas.saga.start.v1',
}

/** Queues of the sagas service. */
export enum SagasQueue {
  Start = 'sagas-start',
}

/** Every saga the platform runs, named after the service that owns and runs it. */
export enum SagaType {
  TenantOnboarding = 'identity.tenant-onboarding',
  DeleteAccount = 'identity.delete-account',
  MoveTenant = 'identity.move-tenant',
}

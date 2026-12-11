/** Identifiers of the internal calls of __name__. */
export enum __Name__Call {
  TenantMoveSync = '__name__.tenant-move.sync.v1',
  TenantMoveFinalize = '__name__.tenant-move.finalize.v1',
  TenantMoveAbort = '__name__.tenant-move.abort.v1',
  TenantMovePoint = '__name__.tenant-move.point.v1',
  TenantMoveUnpoint = '__name__.tenant-move.unpoint.v1',
  TenantMoveReopen = '__name__.tenant-move.reopen.v1',
  TenantMoveCleanup = '__name__.tenant-move.cleanup.v1',
  TenantDirectoryPlace = '__name__.tenant-directory.place.v1',
  TenantDirectoryRemove = '__name__.tenant-directory.remove.v1',
  TenantDirectoryDescribe = '__name__.tenant-directory.describe.v1',
  TenantSagasList = '__name__.sagas.list-unsettled.v1',
}

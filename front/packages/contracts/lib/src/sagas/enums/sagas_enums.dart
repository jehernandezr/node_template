// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

/// Saga the platform runs.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum SagaType {
  tenantOnboarding('identity.tenant-onboarding'),
  deleteAccount('identity.delete-account'),
  moveTenant('identity.move-tenant'),
  deleteTenant('identity.delete-tenant');

  const SagaType(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static SagaType? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Enum `SagasRpc` of the `sagas` contract.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum SagasRpc {
  getSaga('sagas.sagas.get.v1'),
  tenantMoveSync('sagas.tenant-move.sync.v1'),
  tenantMoveFinalize('sagas.tenant-move.finalize.v1'),
  tenantMoveAbort('sagas.tenant-move.abort.v1'),
  tenantMovePoint('sagas.tenant-move.point.v1'),
  tenantMoveUnpoint('sagas.tenant-move.unpoint.v1'),
  tenantMoveReopen('sagas.tenant-move.reopen.v1'),
  tenantMoveCleanup('sagas.tenant-move.cleanup.v1'),
  tenantMoveErase('sagas.tenant-move.erase.v1'),
  tenantDirectoryPlace('sagas.tenant-directory.place.v1'),
  tenantDirectoryRemove('sagas.tenant-directory.remove.v1'),
  tenantDirectoryDescribe('sagas.tenant-directory.describe.v1'),
  scheduledJobsList('sagas.jobs.list.v1'),
  scheduledJobRuns('sagas.jobs.runs.v1'),
  scheduledJobRun('sagas.jobs.run.v1'),
  longJobsList('sagas.jobs.long-list.v1'),
  longJobCancel('sagas.jobs.long-cancel.v1'),
  featureFlagsList('sagas.flags.list.v1'),
  featureFlagPut('sagas.flags.put.v1'),
  featureFlagRemove('sagas.flags.remove.v1'),
  tenantSagasList('sagas.sagas.list-unsettled.v1'),
  interveneSaga('sagas.sagas.intervene.v1'),
  listRegionSagas('sagas.sagas.list-region.v1'),
  describeSaga('sagas.sagas.describe.v1');

  const SagasRpc(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static SagasRpc? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Enum `SagasRoute` of the `sagas` contract.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum SagasRoute {
  getSaga('sagas.sagas.get');

  const SagasRoute(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static SagasRoute? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// What an operator does to a stopped saga.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum SagaIntervention {
  retry('retry'),
  compensate('compensate'),
  resolve('resolve');

  const SagaIntervention(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static SagaIntervention? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Enum `SagaStepStatus` of the `sagas` contract.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum SagaStepStatus {
  dispatched('dispatched'),
  succeeded('succeeded'),
  failed('failed'),
  uncertain('uncertain');

  const SagaStepStatus(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static SagaStepStatus? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Status of a saga.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum SagaStatus {
  running('running'),
  suspended('suspended'),
  compensating('compensating'),
  completed('completed'),
  compensated('compensated'),
  compensationFailed('compensation_failed'),
  requiresIntervention('requires_intervention'),
  resolved('resolved');

  const SagaStatus(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static SagaStatus? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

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
  moveTenant('identity.move-tenant');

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

/// Enum `SagasCall` of the `sagas` contract.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum SagasCall {
  getSaga('sagas.sagas.get.v1'),
  tenantMoveSync('sagas.tenant-move.sync.v1'),
  tenantMoveFinalize('sagas.tenant-move.finalize.v1'),
  tenantMoveAbort('sagas.tenant-move.abort.v1'),
  tenantMovePoint('sagas.tenant-move.point.v1'),
  tenantMoveUnpoint('sagas.tenant-move.unpoint.v1'),
  tenantMoveReopen('sagas.tenant-move.reopen.v1'),
  tenantMoveCleanup('sagas.tenant-move.cleanup.v1'),
  tenantDirectoryPlace('sagas.tenant-directory.place.v1'),
  tenantDirectoryRemove('sagas.tenant-directory.remove.v1'),
  tenantDirectoryDescribe('sagas.tenant-directory.describe.v1'),
  tenantSagasList('sagas.sagas.list-unsettled.v1');

  const SagasCall(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static SagasCall? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Enum `SagasCommand` of the `sagas` contract.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum SagasCommand {
  startSaga('sagas.saga.start.v1');

  const SagasCommand(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static SagasCommand? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Enum `SagasQueue` of the `sagas` contract.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum SagasQueue {
  start('sagas-start');

  const SagasQueue(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static SagasQueue? tryParse(String code) {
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
  requiresIntervention('requires_intervention');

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

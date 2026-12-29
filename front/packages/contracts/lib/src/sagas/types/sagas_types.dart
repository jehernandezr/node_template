// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import 'package:meta/meta.dart';

import '../../core/core.dart';
import '../../platform/types/platform_types.dart';
import '../../sagas/enums/sagas_enums.dart';

/// Tenant to create, its owner and the placement identity chose.
@immutable
final class TenantOnboardingState {
  const TenantOnboardingState({
    required this.tenantId,
    required this.slug,
    required this.name,
    required this.region,
    required this.owner,
    required this.welcomeId,
    required this.directory,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory TenantOnboardingState.fromJson(Map<String, dynamic> json) {
    try {
      return TenantOnboardingState(
        tenantId: json['tenantId'] as String,
        slug: json['slug'] as String,
        name: json['name'] as String,
        region: json['region'] as String,
        owner: UserRef.fromJson(json['owner'] as Map<String, dynamic>),
        welcomeId: json['welcomeId'] as String,
        directory: TenantDirectoryEntry.fromJson(
          json['directory'] as Map<String, dynamic>,
        ),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid TenantOnboardingState: $error', json);
    }
  }

  final String tenantId;

  final String slug;

  final String name;

  final String region;

  final UserRef owner;

  final String welcomeId;

  final TenantDirectoryEntry directory;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'tenantId': tenantId,
    'slug': slug,
    'name': name,
    'region': region,
    'owner': owner.toJson(),
    'welcomeId': welcomeId,
    'directory': directory.toJson(),
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(TenantOnboardingState value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TenantOnboardingState &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(slug, other.slug) &&
          contractEquals(name, other.name) &&
          contractEquals(region, other.region) &&
          contractEquals(owner, other.owner) &&
          contractEquals(welcomeId, other.welcomeId) &&
          contractEquals(directory, other.directory);

  @override
  int get hashCode =>
      contractHash([tenantId, slug, name, region, owner, welcomeId, directory]);
}

/// User whose account is deleted.
@immutable
final class DeleteAccountState {
  const DeleteAccountState({required this.user});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory DeleteAccountState.fromJson(Map<String, dynamic> json) {
    try {
      return DeleteAccountState(
        user: UserRef.fromJson(json['user'] as Map<String, dynamic>),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid DeleteAccountState: $error', json);
    }
  }

  final UserRef user;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'user': user.toJson()};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(DeleteAccountState value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is DeleteAccountState && contractEquals(user, other.user);

  @override
  int get hashCode => contractHash([user]);
}

/// Saga to query.
@immutable
final class GetSagaRequest {
  const GetSagaRequest({required this.sagaId});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory GetSagaRequest.fromJson(Map<String, dynamic> json) {
    try {
      return GetSagaRequest(sagaId: json['sagaId'] as String);
    } on TypeError catch (error) {
      throw FormatException('Invalid GetSagaRequest: $error', json);
    }
  }

  final String sagaId;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'sagaId': sagaId};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(GetSagaRequest value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is GetSagaRequest && contractEquals(sagaId, other.sagaId);

  @override
  int get hashCode => contractHash([sagaId]);
}

/// Status of a saga.
@immutable
final class SagaSummary {
  const SagaSummary({
    required this.sagaId,
    required this.type,
    required this.status,
    required this.startedAt,
    required this.finishedAt,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory SagaSummary.fromJson(Map<String, dynamic> json) {
    try {
      return SagaSummary(
        sagaId: json['sagaId'] as String,
        type: decodeEnum(json['type'], SagaType.tryParse, 'SagaType'),
        status: decodeEnum(json['status'], SagaStatus.tryParse, 'SagaStatus'),
        startedAt: DateTime.parse(json['startedAt'] as String),
        finishedAt: json['finishedAt'] == null
            ? null
            : DateTime.parse(json['finishedAt'] as String),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid SagaSummary: $error', json);
    }
  }

  final String sagaId;

  final SagaType type;

  final SagaStatus status;

  final DateTime startedAt;

  final DateTime? finishedAt;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'sagaId': sagaId,
    'type': type.wireCode,
    'status': status.wireCode,
    'startedAt': startedAt.toUtc().toIso8601String(),
    'finishedAt': switch (finishedAt) {
      final value? => value.toUtc().toIso8601String(),
      null => null,
    },
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(SagaSummary value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is SagaSummary &&
          contractEquals(sagaId, other.sagaId) &&
          contractEquals(type, other.type) &&
          contractEquals(status, other.status) &&
          contractEquals(startedAt, other.startedAt) &&
          contractEquals(finishedAt, other.finishedAt);

  @override
  int get hashCode =>
      contractHash([sagaId, type, status, startedAt, finishedAt]);
}

/// A saga, or null when it does not exist.
@immutable
final class SagaLookup {
  const SagaLookup({required this.saga});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory SagaLookup.fromJson(Map<String, dynamic> json) {
    try {
      return SagaLookup(
        saga: json['saga'] == null
            ? null
            : SagaSummary.fromJson(json['saga'] as Map<String, dynamic>),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid SagaLookup: $error', json);
    }
  }

  final SagaSummary? saga;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'saga': switch (saga) {
      final value? => value.toJson(),
      null => null,
    },
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(SagaLookup value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is SagaLookup && contractEquals(saga, other.saga);

  @override
  int get hashCode => contractHash([saga]);
}

/// What an operator decided for a stopped saga of a tenant, and why.
@immutable
final class InterveneSagaRequest {
  const InterveneSagaRequest({
    required this.tenantId,
    required this.sagaId,
    required this.intervention,
    required this.reason,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory InterveneSagaRequest.fromJson(Map<String, dynamic> json) {
    try {
      return InterveneSagaRequest(
        tenantId: json['tenantId'] as String,
        sagaId: json['sagaId'] as String,
        intervention: decodeEnum(
          json['intervention'],
          SagaIntervention.tryParse,
          'SagaIntervention',
        ),
        reason: json['reason'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid InterveneSagaRequest: $error', json);
    }
  }

  final String tenantId;

  final String sagaId;

  final SagaIntervention intervention;

  final String reason;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'tenantId': tenantId,
    'sagaId': sagaId,
    'intervention': intervention.wireCode,
    'reason': reason,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(InterveneSagaRequest value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is InterveneSagaRequest &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(sagaId, other.sagaId) &&
          contractEquals(intervention, other.intervention) &&
          contractEquals(reason, other.reason);

  @override
  int get hashCode => contractHash([tenantId, sagaId, intervention, reason]);
}

/// The saga after the intervention.
@immutable
final class SagaInterventionResult {
  const SagaInterventionResult({required this.sagaId, required this.status});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory SagaInterventionResult.fromJson(Map<String, dynamic> json) {
    try {
      return SagaInterventionResult(
        sagaId: json['sagaId'] as String,
        status: decodeEnum(json['status'], SagaStatus.tryParse, 'SagaStatus'),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid SagaInterventionResult: $error', json);
    }
  }

  final String sagaId;

  final SagaStatus status;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'sagaId': sagaId,
    'status': status.wireCode,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(SagaInterventionResult value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is SagaInterventionResult &&
          contractEquals(sagaId, other.sagaId) &&
          contractEquals(status, other.status);

  @override
  int get hashCode => contractHash([sagaId, status]);
}

/// An unfinished saga of the region with its tenant, null outside any tenant.
@immutable
final class RegionSaga {
  const RegionSaga({
    required this.sagaId,
    required this.type,
    required this.status,
    required this.direction,
    required this.currentStep,
    required this.attempts,
    required this.lastErrorCode,
    required this.startedAt,
    required this.updatedAt,
    required this.tenantId,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory RegionSaga.fromJson(Map<String, dynamic> json) {
    try {
      return RegionSaga(
        sagaId: json['sagaId'] as String,
        type: json['type'] as String,
        status: json['status'] as String,
        direction: json['direction'] as String,
        currentStep: (json['currentStep'] as num).toInt(),
        attempts: (json['attempts'] as num).toInt(),
        lastErrorCode: json['lastErrorCode'] as String?,
        startedAt: DateTime.parse(json['startedAt'] as String),
        updatedAt: DateTime.parse(json['updatedAt'] as String),
        tenantId: json['tenantId'] as String?,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid RegionSaga: $error', json);
    }
  }

  final String sagaId;

  final String type;

  final String status;

  final String direction;

  final int currentStep;

  final int attempts;

  final String? lastErrorCode;

  final DateTime startedAt;

  final DateTime updatedAt;

  final String? tenantId;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'sagaId': sagaId,
    'type': type,
    'status': status,
    'direction': direction,
    'currentStep': currentStep,
    'attempts': attempts,
    'lastErrorCode': lastErrorCode,
    'startedAt': startedAt.toUtc().toIso8601String(),
    'updatedAt': updatedAt.toUtc().toIso8601String(),
    'tenantId': tenantId,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(RegionSaga value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is RegionSaga &&
          contractEquals(sagaId, other.sagaId) &&
          contractEquals(type, other.type) &&
          contractEquals(status, other.status) &&
          contractEquals(direction, other.direction) &&
          contractEquals(currentStep, other.currentStep) &&
          contractEquals(attempts, other.attempts) &&
          contractEquals(lastErrorCode, other.lastErrorCode) &&
          contractEquals(startedAt, other.startedAt) &&
          contractEquals(updatedAt, other.updatedAt) &&
          contractEquals(tenantId, other.tenantId);

  @override
  int get hashCode => contractHash([
    sagaId,
    type,
    status,
    direction,
    currentStep,
    attempts,
    lastErrorCode,
    startedAt,
    updatedAt,
    tenantId,
  ]);
}

/// The unfinished sagas of every tenant, newest first.
@immutable
final class RegionSagas {
  const RegionSagas({required this.sagas});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory RegionSagas.fromJson(Map<String, dynamic> json) {
    try {
      return RegionSagas(
        sagas: [
          for (final e0 in json['sagas'] as List<dynamic>)
            RegionSaga.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid RegionSagas: $error', json);
    }
  }

  final List<RegionSaga> sagas;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'sagas': [for (final e0 in sagas) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(RegionSagas value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is RegionSagas && contractEquals(sagas, other.sagas);

  @override
  int get hashCode => contractHash([sagas]);
}

/// One entry of a saga step journal.
@immutable
final class SagaStep {
  const SagaStep({
    required this.stepIndex,
    required this.call,
    required this.direction,
    required this.status,
    required this.errorCode,
    required this.startedAt,
    required this.finishedAt,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory SagaStep.fromJson(Map<String, dynamic> json) {
    try {
      return SagaStep(
        stepIndex: (json['stepIndex'] as num).toInt(),
        call: json['call'] as String,
        direction: json['direction'] as String,
        status: json['status'] as String,
        errorCode: json['errorCode'] as String?,
        startedAt: DateTime.parse(json['startedAt'] as String),
        finishedAt: json['finishedAt'] == null
            ? null
            : DateTime.parse(json['finishedAt'] as String),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid SagaStep: $error', json);
    }
  }

  final int stepIndex;

  final String call;

  final String direction;

  final String status;

  final String? errorCode;

  final DateTime startedAt;

  final DateTime? finishedAt;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'stepIndex': stepIndex,
    'call': call,
    'direction': direction,
    'status': status,
    'errorCode': errorCode,
    'startedAt': startedAt.toUtc().toIso8601String(),
    'finishedAt': switch (finishedAt) {
      final value? => value.toUtc().toIso8601String(),
      null => null,
    },
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(SagaStep value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is SagaStep &&
          contractEquals(stepIndex, other.stepIndex) &&
          contractEquals(call, other.call) &&
          contractEquals(direction, other.direction) &&
          contractEquals(status, other.status) &&
          contractEquals(errorCode, other.errorCode) &&
          contractEquals(startedAt, other.startedAt) &&
          contractEquals(finishedAt, other.finishedAt);

  @override
  int get hashCode => contractHash([
    stepIndex,
    call,
    direction,
    status,
    errorCode,
    startedAt,
    finishedAt,
  ]);
}

/// A saga with its trace and its step journal, in run order.
@immutable
final class SagaDetail {
  const SagaDetail({
    required this.sagaId,
    required this.type,
    required this.status,
    required this.direction,
    required this.currentStep,
    required this.attempts,
    required this.lastErrorCode,
    required this.startedAt,
    required this.updatedAt,
    required this.tenantId,
    required this.traceId,
    required this.steps,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory SagaDetail.fromJson(Map<String, dynamic> json) {
    try {
      return SagaDetail(
        sagaId: json['sagaId'] as String,
        type: json['type'] as String,
        status: json['status'] as String,
        direction: json['direction'] as String,
        currentStep: (json['currentStep'] as num).toInt(),
        attempts: (json['attempts'] as num).toInt(),
        lastErrorCode: json['lastErrorCode'] as String?,
        startedAt: DateTime.parse(json['startedAt'] as String),
        updatedAt: DateTime.parse(json['updatedAt'] as String),
        tenantId: json['tenantId'] as String?,
        traceId: json['traceId'] as String?,
        steps: [
          for (final e0 in json['steps'] as List<dynamic>)
            SagaStep.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid SagaDetail: $error', json);
    }
  }

  final String sagaId;

  final String type;

  final String status;

  final String direction;

  final int currentStep;

  final int attempts;

  final String? lastErrorCode;

  final DateTime startedAt;

  final DateTime updatedAt;

  final String? tenantId;

  final String? traceId;

  final List<SagaStep> steps;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'sagaId': sagaId,
    'type': type,
    'status': status,
    'direction': direction,
    'currentStep': currentStep,
    'attempts': attempts,
    'lastErrorCode': lastErrorCode,
    'startedAt': startedAt.toUtc().toIso8601String(),
    'updatedAt': updatedAt.toUtc().toIso8601String(),
    'tenantId': tenantId,
    'traceId': traceId,
    'steps': [for (final e0 in steps) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(SagaDetail value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is SagaDetail &&
          contractEquals(sagaId, other.sagaId) &&
          contractEquals(type, other.type) &&
          contractEquals(status, other.status) &&
          contractEquals(direction, other.direction) &&
          contractEquals(currentStep, other.currentStep) &&
          contractEquals(attempts, other.attempts) &&
          contractEquals(lastErrorCode, other.lastErrorCode) &&
          contractEquals(startedAt, other.startedAt) &&
          contractEquals(updatedAt, other.updatedAt) &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(traceId, other.traceId) &&
          contractEquals(steps, other.steps);

  @override
  int get hashCode => contractHash([
    sagaId,
    type,
    status,
    direction,
    currentStep,
    attempts,
    lastErrorCode,
    startedAt,
    updatedAt,
    tenantId,
    traceId,
    steps,
  ]);
}

/// A saga with its steps, or null when it does not exist.
@immutable
final class SagaDetailLookup {
  const SagaDetailLookup({required this.saga});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory SagaDetailLookup.fromJson(Map<String, dynamic> json) {
    try {
      return SagaDetailLookup(
        saga: json['saga'] == null
            ? null
            : SagaDetail.fromJson(json['saga'] as Map<String, dynamic>),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid SagaDetailLookup: $error', json);
    }
  }

  final SagaDetail? saga;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'saga': switch (saga) {
      final value? => value.toJson(),
      null => null,
    },
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(SagaDetailLookup value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is SagaDetailLookup && contractEquals(saga, other.saga);

  @override
  int get hashCode => contractHash([saga]);
}

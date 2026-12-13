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

// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import 'package:meta/meta.dart';

import '../../core/core.dart';

/// Cursor pagination parameters.
@immutable
final class PageQuery {
  const PageQuery({this.limit, this.after});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory PageQuery.fromJson(Map<String, dynamic> json) {
    try {
      return PageQuery(
        limit: json['limit'] == null ? null : (json['limit'] as num).toInt(),
        after: json['after'] as String?,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid PageQuery: $error', json);
    }
  }

  final int? limit;

  final String? after;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'limit': ?limit,
    'after': ?after,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(PageQuery value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PageQuery &&
          contractEquals(limit, other.limit) &&
          contractEquals(after, other.after);

  @override
  int get hashCode => contractHash([limit, after]);
}

/// Amount in minor units of the currency.
@immutable
final class MoneyAmount {
  const MoneyAmount({required this.amountMinor, required this.currency});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory MoneyAmount.fromJson(Map<String, dynamic> json) {
    try {
      return MoneyAmount(
        amountMinor: (json['amountMinor'] as num).toInt(),
        currency: json['currency'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid MoneyAmount: $error', json);
    }
  }

  final int amountMinor;

  final String currency;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'amountMinor': amountMinor,
    'currency': currency,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(MoneyAmount value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is MoneyAmount &&
          contractEquals(amountMinor, other.amountMinor) &&
          contractEquals(currency, other.currency);

  @override
  int get hashCode => contractHash([amountMinor, currency]);
}

/// Request without fields.
@immutable
final class Empty {
  const Empty();

  /// Reads the object from JSON. It has no fields.
  factory Empty.fromJson(Map<String, dynamic> json) => const Empty();

  /// JSON of the object: always empty.
  Map<String, dynamic> toJson() => <String, dynamic>{};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(Empty value) => value.toJson();

  @override
  bool operator ==(Object other) => other is Empty;

  @override
  int get hashCode => contractHash(const []);
}

/// Reference to a user with their home tenant.
@immutable
final class UserRef {
  const UserRef({required this.userId, required this.homeTenantId});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory UserRef.fromJson(Map<String, dynamic> json) {
    try {
      return UserRef(
        userId: json['userId'] as String,
        homeTenantId: json['homeTenantId'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid UserRef: $error', json);
    }
  }

  final String userId;

  final String homeTenantId;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'userId': userId,
    'homeTenantId': homeTenantId,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(UserRef value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is UserRef &&
          contractEquals(userId, other.userId) &&
          contractEquals(homeTenantId, other.homeTenantId);

  @override
  int get hashCode => contractHash([userId, homeTenantId]);
}

/// Move of a tenant to another shard group or region.
@immutable
final class TenantMoveRef {
  const TenantMoveRef({
    required this.moveId,
    required this.tenantId,
    required this.targetGroup,
    required this.targetRegion,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory TenantMoveRef.fromJson(Map<String, dynamic> json) {
    try {
      return TenantMoveRef(
        moveId: json['moveId'] as String,
        tenantId: json['tenantId'] as String,
        targetGroup: json['targetGroup'] as String,
        targetRegion: json['targetRegion'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid TenantMoveRef: $error', json);
    }
  }

  final String moveId;

  final String tenantId;

  final String targetGroup;

  final String targetRegion;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'moveId': moveId,
    'tenantId': tenantId,
    'targetGroup': targetGroup,
    'targetRegion': targetRegion,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(TenantMoveRef value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TenantMoveRef &&
          contractEquals(moveId, other.moveId) &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(targetGroup, other.targetGroup) &&
          contractEquals(targetRegion, other.targetRegion);

  @override
  int get hashCode =>
      contractHash([moveId, tenantId, targetGroup, targetRegion]);
}

/// Move of a tenant with the shard group and region it lived in before, to point it back.
@immutable
final class TenantMoveReturn {
  const TenantMoveReturn({
    required this.moveId,
    required this.tenantId,
    required this.targetGroup,
    required this.targetRegion,
    required this.sourceGroup,
    required this.sourceRegion,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory TenantMoveReturn.fromJson(Map<String, dynamic> json) {
    try {
      return TenantMoveReturn(
        moveId: json['moveId'] as String,
        tenantId: json['tenantId'] as String,
        targetGroup: json['targetGroup'] as String,
        targetRegion: json['targetRegion'] as String,
        sourceGroup: json['sourceGroup'] as String,
        sourceRegion: json['sourceRegion'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid TenantMoveReturn: $error', json);
    }
  }

  final String moveId;

  final String tenantId;

  final String targetGroup;

  final String targetRegion;

  final String sourceGroup;

  final String sourceRegion;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'moveId': moveId,
    'tenantId': tenantId,
    'targetGroup': targetGroup,
    'targetRegion': targetRegion,
    'sourceGroup': sourceGroup,
    'sourceRegion': sourceRegion,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(TenantMoveReturn value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TenantMoveReturn &&
          contractEquals(moveId, other.moveId) &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(targetGroup, other.targetGroup) &&
          contractEquals(targetRegion, other.targetRegion) &&
          contractEquals(sourceGroup, other.sourceGroup) &&
          contractEquals(sourceRegion, other.sourceRegion);

  @override
  int get hashCode => contractHash([
    moveId,
    tenantId,
    targetGroup,
    targetRegion,
    sourceGroup,
    sourceRegion,
  ]);
}

/// Copy progress of a table.
@immutable
final class TenantMoveTableProgress {
  const TenantMoveTableProgress({
    required this.table,
    required this.copiedRows,
    required this.pendingRows,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory TenantMoveTableProgress.fromJson(Map<String, dynamic> json) {
    try {
      return TenantMoveTableProgress(
        table: json['table'] as String,
        copiedRows: (json['copiedRows'] as num).toInt(),
        pendingRows: (json['pendingRows'] as num).toInt(),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid TenantMoveTableProgress: $error', json);
    }
  }

  final String table;

  final int copiedRows;

  final int pendingRows;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'table': table,
    'copiedRows': copiedRows,
    'pendingRows': pendingRows,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(TenantMoveTableProgress value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TenantMoveTableProgress &&
          contractEquals(table, other.table) &&
          contractEquals(copiedRows, other.copiedRows) &&
          contractEquals(pendingRows, other.pendingRows);

  @override
  int get hashCode => contractHash([table, copiedRows, pendingRows]);
}

/// Result of a copy round.
@immutable
final class TenantMoveProgress {
  const TenantMoveProgress({required this.tables, required this.caughtUp});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory TenantMoveProgress.fromJson(Map<String, dynamic> json) {
    try {
      return TenantMoveProgress(
        tables: [
          for (final e0 in json['tables'] as List<dynamic>)
            TenantMoveTableProgress.fromJson(e0 as Map<String, dynamic>),
        ],
        caughtUp: json['caughtUp'] as bool,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid TenantMoveProgress: $error', json);
    }
  }

  final List<TenantMoveTableProgress> tables;

  final bool caughtUp;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'tables': [for (final e0 in tables) e0.toJson()],
    'caughtUp': caughtUp,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(TenantMoveProgress value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TenantMoveProgress &&
          contractEquals(tables, other.tables) &&
          contractEquals(caughtUp, other.caughtUp);

  @override
  int get hashCode => contractHash([tables, caughtUp]);
}

/// Count and checksum of a table in the source and the target.
@immutable
final class TenantMoveTableCheck {
  const TenantMoveTableCheck({
    required this.table,
    required this.sourceRows,
    required this.targetRows,
    required this.sourceChecksum,
    required this.targetChecksum,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory TenantMoveTableCheck.fromJson(Map<String, dynamic> json) {
    try {
      return TenantMoveTableCheck(
        table: json['table'] as String,
        sourceRows: (json['sourceRows'] as num).toInt(),
        targetRows: (json['targetRows'] as num).toInt(),
        sourceChecksum: json['sourceChecksum'] as String,
        targetChecksum: json['targetChecksum'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid TenantMoveTableCheck: $error', json);
    }
  }

  final String table;

  final int sourceRows;

  final int targetRows;

  final String sourceChecksum;

  final String targetChecksum;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'table': table,
    'sourceRows': sourceRows,
    'targetRows': targetRows,
    'sourceChecksum': sourceChecksum,
    'targetChecksum': targetChecksum,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(TenantMoveTableCheck value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TenantMoveTableCheck &&
          contractEquals(table, other.table) &&
          contractEquals(sourceRows, other.sourceRows) &&
          contractEquals(targetRows, other.targetRows) &&
          contractEquals(sourceChecksum, other.sourceChecksum) &&
          contractEquals(targetChecksum, other.targetChecksum);

  @override
  int get hashCode => contractHash([
    table,
    sourceRows,
    targetRows,
    sourceChecksum,
    targetChecksum,
  ]);
}

/// Result of the last round and the verification of a move.
@immutable
final class TenantMoveVerification {
  const TenantMoveVerification({required this.verified, required this.tables});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory TenantMoveVerification.fromJson(Map<String, dynamic> json) {
    try {
      return TenantMoveVerification(
        verified: json['verified'] as bool,
        tables: [
          for (final e0 in json['tables'] as List<dynamic>)
            TenantMoveTableCheck.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid TenantMoveVerification: $error', json);
    }
  }

  final bool verified;

  final List<TenantMoveTableCheck> tables;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'verified': verified,
    'tables': [for (final e0 in tables) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(TenantMoveVerification value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TenantMoveVerification &&
          contractEquals(verified, other.verified) &&
          contractEquals(tables, other.tables);

  @override
  int get hashCode => contractHash([verified, tables]);
}

/// Acknowledgement of a move cancellation or cleanup.
@immutable
final class TenantMoveAck {
  const TenantMoveAck({required this.moveId});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory TenantMoveAck.fromJson(Map<String, dynamic> json) {
    try {
      return TenantMoveAck(moveId: json['moveId'] as String);
    } on TypeError catch (error) {
      throw FormatException('Invalid TenantMoveAck: $error', json);
    }
  }

  final String moveId;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'moveId': moveId};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(TenantMoveAck value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TenantMoveAck && contractEquals(moveId, other.moveId);

  @override
  int get hashCode => contractHash([moveId]);
}

/// Erasure of a tenant in a service when its company closes for good.
@immutable
final class TenantErasure {
  const TenantErasure({required this.erasureId, required this.tenantId});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory TenantErasure.fromJson(Map<String, dynamic> json) {
    try {
      return TenantErasure(
        erasureId: json['erasureId'] as String,
        tenantId: json['tenantId'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid TenantErasure: $error', json);
    }
  }

  final String erasureId;

  final String tenantId;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'erasureId': erasureId,
    'tenantId': tenantId,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(TenantErasure value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TenantErasure &&
          contractEquals(erasureId, other.erasureId) &&
          contractEquals(tenantId, other.tenantId);

  @override
  int get hashCode => contractHash([erasureId, tenantId]);
}

/// Location of a tenant that each service records in its shard directory.
@immutable
final class TenantDirectoryEntry {
  const TenantDirectoryEntry({
    required this.tenantId,
    required this.region,
    required this.groups,
    required this.dedicated,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory TenantDirectoryEntry.fromJson(Map<String, dynamic> json) {
    try {
      return TenantDirectoryEntry(
        tenantId: json['tenantId'] as String,
        region: json['region'] as String,
        groups: [
          for (final e0 in json['groups'] as List<dynamic>) e0 as String,
        ],
        dedicated: json['dedicated'] as bool,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid TenantDirectoryEntry: $error', json);
    }
  }

  final String tenantId;

  final String region;

  final List<String> groups;

  final bool dedicated;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'tenantId': tenantId,
    'region': region,
    'groups': groups,
    'dedicated': dedicated,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(TenantDirectoryEntry value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TenantDirectoryEntry &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(region, other.region) &&
          contractEquals(groups, other.groups) &&
          contractEquals(dedicated, other.dedicated);

  @override
  int get hashCode => contractHash([tenantId, region, groups, dedicated]);
}

/// Tenant whose row is removed from the directory of a service.
@immutable
final class TenantDirectoryRef {
  const TenantDirectoryRef({required this.tenantId});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory TenantDirectoryRef.fromJson(Map<String, dynamic> json) {
    try {
      return TenantDirectoryRef(tenantId: json['tenantId'] as String);
    } on TypeError catch (error) {
      throw FormatException('Invalid TenantDirectoryRef: $error', json);
    }
  }

  final String tenantId;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'tenantId': tenantId};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(TenantDirectoryRef value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TenantDirectoryRef && contractEquals(tenantId, other.tenantId);

  @override
  int get hashCode => contractHash([tenantId]);
}

/// Acknowledgement of the placement or removal of a tenant in the directory of a service.
@immutable
final class TenantDirectoryAck {
  const TenantDirectoryAck({required this.tenantId});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory TenantDirectoryAck.fromJson(Map<String, dynamic> json) {
    try {
      return TenantDirectoryAck(tenantId: json['tenantId'] as String);
    } on TypeError catch (error) {
      throw FormatException('Invalid TenantDirectoryAck: $error', json);
    }
  }

  final String tenantId;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'tenantId': tenantId};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(TenantDirectoryAck value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TenantDirectoryAck && contractEquals(tenantId, other.tenantId);

  @override
  int get hashCode => contractHash([tenantId]);
}

/// A logical shard of a tenant and the physical instance that hosts it, null when the catalog has none.
@immutable
final class TenantShardPlacement {
  const TenantShardPlacement({
    required this.logicalShard,
    required this.instance,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory TenantShardPlacement.fromJson(Map<String, dynamic> json) {
    try {
      return TenantShardPlacement(
        logicalShard: json['logicalShard'] as String,
        instance: json['instance'] as String?,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid TenantShardPlacement: $error', json);
    }
  }

  final String logicalShard;

  final String? instance;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'logicalShard': logicalShard,
    'instance': instance,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(TenantShardPlacement value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TenantShardPlacement &&
          contractEquals(logicalShard, other.logicalShard) &&
          contractEquals(instance, other.instance);

  @override
  int get hashCode => contractHash([logicalShard, instance]);
}

/// Where a service routes a tenant: region, status, ownership, version and shards.
@immutable
final class TenantDirectoryPlacement {
  const TenantDirectoryPlacement({
    required this.region,
    required this.status,
    required this.dedicated,
    required this.version,
    required this.shards,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory TenantDirectoryPlacement.fromJson(Map<String, dynamic> json) {
    try {
      return TenantDirectoryPlacement(
        region: json['region'] as String,
        status: json['status'] as String,
        dedicated: json['dedicated'] as bool,
        version: (json['version'] as num).toInt(),
        shards: [
          for (final e0 in json['shards'] as List<dynamic>)
            TenantShardPlacement.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid TenantDirectoryPlacement: $error', json);
    }
  }

  final String region;

  final String status;

  final bool dedicated;

  final int version;

  final List<TenantShardPlacement> shards;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'region': region,
    'status': status,
    'dedicated': dedicated,
    'version': version,
    'shards': [for (final e0 in shards) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(TenantDirectoryPlacement value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TenantDirectoryPlacement &&
          contractEquals(region, other.region) &&
          contractEquals(status, other.status) &&
          contractEquals(dedicated, other.dedicated) &&
          contractEquals(version, other.version) &&
          contractEquals(shards, other.shards);

  @override
  int get hashCode =>
      contractHash([region, status, dedicated, version, shards]);
}

/// What the shard directory of a service holds for a tenant, with a null placement when it does not hold it.
@immutable
final class TenantDirectoryDescription {
  const TenantDirectoryDescription({
    required this.tenantId,
    required this.placement,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory TenantDirectoryDescription.fromJson(Map<String, dynamic> json) {
    try {
      return TenantDirectoryDescription(
        tenantId: json['tenantId'] as String,
        placement: json['placement'] == null
            ? null
            : TenantDirectoryPlacement.fromJson(
                json['placement'] as Map<String, dynamic>,
              ),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid TenantDirectoryDescription: $error', json);
    }
  }

  final String tenantId;

  final TenantDirectoryPlacement? placement;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'tenantId': tenantId,
    'placement': switch (placement) {
      final value? => value.toJson(),
      null => null,
    },
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(TenantDirectoryDescription value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TenantDirectoryDescription &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(placement, other.placement);

  @override
  int get hashCode => contractHash([tenantId, placement]);
}

/// An unfinished saga of a tenant: type, status, direction, current step, attempts and last error.
@immutable
final class TenantSaga {
  const TenantSaga({
    required this.sagaId,
    required this.type,
    required this.status,
    required this.direction,
    required this.currentStep,
    required this.attempts,
    required this.lastErrorCode,
    required this.startedAt,
    required this.updatedAt,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory TenantSaga.fromJson(Map<String, dynamic> json) {
    try {
      return TenantSaga(
        sagaId: json['sagaId'] as String,
        type: json['type'] as String,
        status: json['status'] as String,
        direction: json['direction'] as String,
        currentStep: (json['currentStep'] as num).toInt(),
        attempts: (json['attempts'] as num).toInt(),
        lastErrorCode: json['lastErrorCode'] as String?,
        startedAt: DateTime.parse(json['startedAt'] as String),
        updatedAt: DateTime.parse(json['updatedAt'] as String),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid TenantSaga: $error', json);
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
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(TenantSaga value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TenantSaga &&
          contractEquals(sagaId, other.sagaId) &&
          contractEquals(type, other.type) &&
          contractEquals(status, other.status) &&
          contractEquals(direction, other.direction) &&
          contractEquals(currentStep, other.currentStep) &&
          contractEquals(attempts, other.attempts) &&
          contractEquals(lastErrorCode, other.lastErrorCode) &&
          contractEquals(startedAt, other.startedAt) &&
          contractEquals(updatedAt, other.updatedAt);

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
  ]);
}

/// The unfinished sagas of a tenant in one service, newest first.
@immutable
final class TenantSagas {
  const TenantSagas({required this.tenantId, required this.sagas});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory TenantSagas.fromJson(Map<String, dynamic> json) {
    try {
      return TenantSagas(
        tenantId: json['tenantId'] as String,
        sagas: [
          for (final e0 in json['sagas'] as List<dynamic>)
            TenantSaga.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid TenantSagas: $error', json);
    }
  }

  final String tenantId;

  final List<TenantSaga> sagas;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'tenantId': tenantId,
    'sagas': [for (final e0 in sagas) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(TenantSagas value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TenantSagas &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(sagas, other.sagas);

  @override
  int get hashCode => contractHash([tenantId, sagas]);
}

/// A dead-letter queue and its approximate message count.
@immutable
final class DeadLetterQueueSummary {
  const DeadLetterQueueSummary({required this.queue, required this.messages});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory DeadLetterQueueSummary.fromJson(Map<String, dynamic> json) {
    try {
      return DeadLetterQueueSummary(
        queue: json['queue'] as String,
        messages: (json['messages'] as num).toInt(),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid DeadLetterQueueSummary: $error', json);
    }
  }

  /// Logical name of a dead-letter queue.
  final String queue;

  final int messages;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'queue': queue,
    'messages': messages,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(DeadLetterQueueSummary value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is DeadLetterQueueSummary &&
          contractEquals(queue, other.queue) &&
          contractEquals(messages, other.messages);

  @override
  int get hashCode => contractHash([queue, messages]);
}

/// The dead-letter queues of the region.
@immutable
final class DeadLetterQueueList {
  const DeadLetterQueueList({required this.queues});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory DeadLetterQueueList.fromJson(Map<String, dynamic> json) {
    try {
      return DeadLetterQueueList(
        queues: [
          for (final e0 in json['queues'] as List<dynamic>)
            DeadLetterQueueSummary.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid DeadLetterQueueList: $error', json);
    }
  }

  final List<DeadLetterQueueSummary> queues;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'queues': [for (final e0 in queues) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(DeadLetterQueueList value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is DeadLetterQueueList && contractEquals(queues, other.queues);

  @override
  int get hashCode => contractHash([queues]);
}

/// A message held in a dead-letter queue, with the error it landed with.
@immutable
final class DeadLetteredMessage {
  const DeadLetteredMessage({
    required this.messageId,
    required this.type,
    required this.error,
    required this.errorCode,
    required this.receiveCount,
    required this.sentAt,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory DeadLetteredMessage.fromJson(Map<String, dynamic> json) {
    try {
      return DeadLetteredMessage(
        messageId: json['messageId'] as String,
        type: json['type'] as String?,
        error: json['error'] as String?,
        errorCode: json['errorCode'] as String?,
        receiveCount: (json['receiveCount'] as num).toInt(),
        sentAt: DateTime.parse(json['sentAt'] as String),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid DeadLetteredMessage: $error', json);
    }
  }

  final String messageId;

  final String? type;

  final String? error;

  final String? errorCode;

  final int receiveCount;

  final DateTime sentAt;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'messageId': messageId,
    'type': type,
    'error': error,
    'errorCode': errorCode,
    'receiveCount': receiveCount,
    'sentAt': sentAt.toUtc().toIso8601String(),
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(DeadLetteredMessage value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is DeadLetteredMessage &&
          contractEquals(messageId, other.messageId) &&
          contractEquals(type, other.type) &&
          contractEquals(error, other.error) &&
          contractEquals(errorCode, other.errorCode) &&
          contractEquals(receiveCount, other.receiveCount) &&
          contractEquals(sentAt, other.sentAt);

  @override
  int get hashCode =>
      contractHash([messageId, type, error, errorCode, receiveCount, sentAt]);
}

/// The first messages held in a dead-letter queue.
@immutable
final class DeadLetteredMessages {
  const DeadLetteredMessages({required this.queue, required this.messages});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory DeadLetteredMessages.fromJson(Map<String, dynamic> json) {
    try {
      return DeadLetteredMessages(
        queue: json['queue'] as String,
        messages: [
          for (final e0 in json['messages'] as List<dynamic>)
            DeadLetteredMessage.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid DeadLetteredMessages: $error', json);
    }
  }

  /// Logical name of a dead-letter queue.
  final String queue;

  final List<DeadLetteredMessage> messages;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'queue': queue,
    'messages': [for (final e0 in messages) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(DeadLetteredMessages value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is DeadLetteredMessages &&
          contractEquals(queue, other.queue) &&
          contractEquals(messages, other.messages);

  @override
  int get hashCode => contractHash([queue, messages]);
}

/// How many messages a redrive moved back to their source queue.
@immutable
final class DeadLetterRedrive {
  const DeadLetterRedrive({required this.queue, required this.moved});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory DeadLetterRedrive.fromJson(Map<String, dynamic> json) {
    try {
      return DeadLetterRedrive(
        queue: json['queue'] as String,
        moved: (json['moved'] as num).toInt(),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid DeadLetterRedrive: $error', json);
    }
  }

  /// Logical name of a dead-letter queue.
  final String queue;

  final int moved;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'queue': queue,
    'moved': moved,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(DeadLetterRedrive value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is DeadLetterRedrive &&
          contractEquals(queue, other.queue) &&
          contractEquals(moved, other.moved);

  @override
  int get hashCode => contractHash([queue, moved]);
}

/// A finished run of a scheduled job: trigger, result, times, failed items and error.
@immutable
final class ScheduledJobRun {
  const ScheduledJobRun({
    required this.runId,
    required this.job,
    required this.trigger,
    required this.result,
    required this.startedAt,
    required this.finishedAt,
    required this.failedItems,
    required this.error,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ScheduledJobRun.fromJson(Map<String, dynamic> json) {
    try {
      return ScheduledJobRun(
        runId: json['runId'] as String,
        job: json['job'] as String,
        trigger: json['trigger'] as String,
        result: json['result'] as String,
        startedAt: DateTime.parse(json['startedAt'] as String),
        finishedAt: DateTime.parse(json['finishedAt'] as String),
        failedItems: (json['failedItems'] as num).toInt(),
        error: json['error'] as String?,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid ScheduledJobRun: $error', json);
    }
  }

  final String runId;

  final String job;

  final String trigger;

  final String result;

  final DateTime startedAt;

  final DateTime finishedAt;

  final int failedItems;

  final String? error;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'runId': runId,
    'job': job,
    'trigger': trigger,
    'result': result,
    'startedAt': startedAt.toUtc().toIso8601String(),
    'finishedAt': finishedAt.toUtc().toIso8601String(),
    'failedItems': failedItems,
    'error': error,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(ScheduledJobRun value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ScheduledJobRun &&
          contractEquals(runId, other.runId) &&
          contractEquals(job, other.job) &&
          contractEquals(trigger, other.trigger) &&
          contractEquals(result, other.result) &&
          contractEquals(startedAt, other.startedAt) &&
          contractEquals(finishedAt, other.finishedAt) &&
          contractEquals(failedItems, other.failedItems) &&
          contractEquals(error, other.error);

  @override
  int get hashCode => contractHash([
    runId,
    job,
    trigger,
    result,
    startedAt,
    finishedAt,
    failedItems,
    error,
  ]);
}

/// A scheduled job of a service with its schedule and latest run.
@immutable
final class ScheduledJob {
  const ScheduledJob({
    required this.name,
    required this.scheduleKind,
    required this.everyMs,
    required this.cron,
    required this.exclusive,
    required this.lastRun,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ScheduledJob.fromJson(Map<String, dynamic> json) {
    try {
      return ScheduledJob(
        name: json['name'] as String,
        scheduleKind: json['scheduleKind'] as String,
        everyMs: json['everyMs'] == null
            ? null
            : (json['everyMs'] as num).toInt(),
        cron: json['cron'] as String?,
        exclusive: json['exclusive'] as bool,
        lastRun: json['lastRun'] == null
            ? null
            : ScheduledJobRun.fromJson(json['lastRun'] as Map<String, dynamic>),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid ScheduledJob: $error', json);
    }
  }

  final String name;

  final String scheduleKind;

  final int? everyMs;

  final String? cron;

  final bool exclusive;

  final ScheduledJobRun? lastRun;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'name': name,
    'scheduleKind': scheduleKind,
    'everyMs': everyMs,
    'cron': cron,
    'exclusive': exclusive,
    'lastRun': switch (lastRun) {
      final value? => value.toJson(),
      null => null,
    },
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(ScheduledJob value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ScheduledJob &&
          contractEquals(name, other.name) &&
          contractEquals(scheduleKind, other.scheduleKind) &&
          contractEquals(everyMs, other.everyMs) &&
          contractEquals(cron, other.cron) &&
          contractEquals(exclusive, other.exclusive) &&
          contractEquals(lastRun, other.lastRun);

  @override
  int get hashCode =>
      contractHash([name, scheduleKind, everyMs, cron, exclusive, lastRun]);
}

/// The scheduled jobs of a service, by name.
@immutable
final class ScheduledJobList {
  const ScheduledJobList({required this.jobs});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ScheduledJobList.fromJson(Map<String, dynamic> json) {
    try {
      return ScheduledJobList(
        jobs: [
          for (final e0 in json['jobs'] as List<dynamic>)
            ScheduledJob.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid ScheduledJobList: $error', json);
    }
  }

  final List<ScheduledJob> jobs;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'jobs': [for (final e0 in jobs) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(ScheduledJobList value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ScheduledJobList && contractEquals(jobs, other.jobs);

  @override
  int get hashCode => contractHash([jobs]);
}

/// A scheduled job of a service, by name.
@immutable
final class ScheduledJobRef {
  const ScheduledJobRef({required this.job});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ScheduledJobRef.fromJson(Map<String, dynamic> json) {
    try {
      return ScheduledJobRef(job: json['job'] as String);
    } on TypeError catch (error) {
      throw FormatException('Invalid ScheduledJobRef: $error', json);
    }
  }

  final String job;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'job': job};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(ScheduledJobRef value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ScheduledJobRef && contractEquals(job, other.job);

  @override
  int get hashCode => contractHash([job]);
}

/// The latest runs of a scheduled job, newest first.
@immutable
final class ScheduledJobRuns {
  const ScheduledJobRuns({required this.job, required this.runs});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ScheduledJobRuns.fromJson(Map<String, dynamic> json) {
    try {
      return ScheduledJobRuns(
        job: json['job'] as String,
        runs: [
          for (final e0 in json['runs'] as List<dynamic>)
            ScheduledJobRun.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid ScheduledJobRuns: $error', json);
    }
  }

  final String job;

  final List<ScheduledJobRun> runs;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'job': job,
    'runs': [for (final e0 in runs) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(ScheduledJobRuns value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ScheduledJobRuns &&
          contractEquals(job, other.job) &&
          contractEquals(runs, other.runs);

  @override
  int get hashCode => contractHash([job, runs]);
}

/// Whether a manual run of a scheduled job started.
@immutable
final class ScheduledJobManualRun {
  const ScheduledJobManualRun({required this.job, required this.start});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ScheduledJobManualRun.fromJson(Map<String, dynamic> json) {
    try {
      return ScheduledJobManualRun(
        job: json['job'] as String,
        start: json['start'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid ScheduledJobManualRun: $error', json);
    }
  }

  final String job;

  final String start;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'job': job,
    'start': start,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(ScheduledJobManualRun value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ScheduledJobManualRun &&
          contractEquals(job, other.job) &&
          contractEquals(start, other.start);

  @override
  int get hashCode => contractHash([job, start]);
}

/// A long job of a service: kind, state, progress, attempts and times, without its payload or checkpoint.
@immutable
final class LongJob {
  const LongJob({
    required this.jobId,
    required this.kind,
    required this.key,
    required this.state,
    required this.done,
    required this.total,
    required this.attempts,
    required this.cancelRequested,
    required this.lastError,
    required this.createdAt,
    required this.heartbeatAt,
    required this.finishedAt,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory LongJob.fromJson(Map<String, dynamic> json) {
    try {
      return LongJob(
        jobId: json['jobId'] as String,
        kind: json['kind'] as String,
        key: json['key'] as String?,
        state: json['state'] as String,
        done: (json['done'] as num).toInt(),
        total: json['total'] == null ? null : (json['total'] as num).toInt(),
        attempts: (json['attempts'] as num).toInt(),
        cancelRequested: json['cancelRequested'] as bool,
        lastError: json['lastError'] as String?,
        createdAt: DateTime.parse(json['createdAt'] as String),
        heartbeatAt: json['heartbeatAt'] == null
            ? null
            : DateTime.parse(json['heartbeatAt'] as String),
        finishedAt: json['finishedAt'] == null
            ? null
            : DateTime.parse(json['finishedAt'] as String),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid LongJob: $error', json);
    }
  }

  final String jobId;

  final String kind;

  final String? key;

  final String state;

  final int done;

  final int? total;

  final int attempts;

  final bool cancelRequested;

  final String? lastError;

  final DateTime createdAt;

  final DateTime? heartbeatAt;

  final DateTime? finishedAt;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'jobId': jobId,
    'kind': kind,
    'key': key,
    'state': state,
    'done': done,
    'total': total,
    'attempts': attempts,
    'cancelRequested': cancelRequested,
    'lastError': lastError,
    'createdAt': createdAt.toUtc().toIso8601String(),
    'heartbeatAt': switch (heartbeatAt) {
      final value? => value.toUtc().toIso8601String(),
      null => null,
    },
    'finishedAt': switch (finishedAt) {
      final value? => value.toUtc().toIso8601String(),
      null => null,
    },
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(LongJob value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is LongJob &&
          contractEquals(jobId, other.jobId) &&
          contractEquals(kind, other.kind) &&
          contractEquals(key, other.key) &&
          contractEquals(state, other.state) &&
          contractEquals(done, other.done) &&
          contractEquals(total, other.total) &&
          contractEquals(attempts, other.attempts) &&
          contractEquals(cancelRequested, other.cancelRequested) &&
          contractEquals(lastError, other.lastError) &&
          contractEquals(createdAt, other.createdAt) &&
          contractEquals(heartbeatAt, other.heartbeatAt) &&
          contractEquals(finishedAt, other.finishedAt);

  @override
  int get hashCode => contractHash([
    jobId,
    kind,
    key,
    state,
    done,
    total,
    attempts,
    cancelRequested,
    lastError,
    createdAt,
    heartbeatAt,
    finishedAt,
  ]);
}

/// The latest long jobs of a service, newest first.
@immutable
final class LongJobList {
  const LongJobList({required this.jobs});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory LongJobList.fromJson(Map<String, dynamic> json) {
    try {
      return LongJobList(
        jobs: [
          for (final e0 in json['jobs'] as List<dynamic>)
            LongJob.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid LongJobList: $error', json);
    }
  }

  final List<LongJob> jobs;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'jobs': [for (final e0 in jobs) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(LongJobList value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is LongJobList && contractEquals(jobs, other.jobs);

  @override
  int get hashCode => contractHash([jobs]);
}

/// A long job of a service, by id.
@immutable
final class LongJobRef {
  const LongJobRef({required this.jobId});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory LongJobRef.fromJson(Map<String, dynamic> json) {
    try {
      return LongJobRef(jobId: json['jobId'] as String);
    } on TypeError catch (error) {
      throw FormatException('Invalid LongJobRef: $error', json);
    }
  }

  final String jobId;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'jobId': jobId};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(LongJobRef value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is LongJobRef && contractEquals(jobId, other.jobId);

  @override
  int get hashCode => contractHash([jobId]);
}

/// Whether a long job was cancelled: false when it does not exist or already finished.
@immutable
final class LongJobCancellation {
  const LongJobCancellation({required this.jobId, required this.cancelled});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory LongJobCancellation.fromJson(Map<String, dynamic> json) {
    try {
      return LongJobCancellation(
        jobId: json['jobId'] as String,
        cancelled: json['cancelled'] as bool,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid LongJobCancellation: $error', json);
    }
  }

  final String jobId;

  final bool cancelled;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'jobId': jobId,
    'cancelled': cancelled,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(LongJobCancellation value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is LongJobCancellation &&
          contractEquals(jobId, other.jobId) &&
          contractEquals(cancelled, other.cancelled);

  @override
  int get hashCode => contractHash([jobId, cancelled]);
}

/// A movement a reconciliation left unmatched: run, side, amount, owner and resolution.
@immutable
final class ReconciliationException {
  const ReconciliationException({
    required this.exceptionId,
    required this.run,
    required this.side,
    required this.movementId,
    required this.amount,
    required this.currency,
    required this.movementDate,
    required this.reference,
    required this.counterparty,
    required this.state,
    required this.ownerId,
    required this.resolution,
    required this.resolvedBy,
    required this.createdAt,
    required this.resolvedAt,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ReconciliationException.fromJson(Map<String, dynamic> json) {
    try {
      return ReconciliationException(
        exceptionId: json['exceptionId'] as String,
        run: json['run'] as String,
        side: json['side'] as String,
        movementId: json['movementId'] as String,
        amount: json['amount'] as String,
        currency: json['currency'] as String,
        movementDate: DateTime.parse(json['movementDate'] as String),
        reference: json['reference'] as String?,
        counterparty: json['counterparty'] as String?,
        state: json['state'] as String,
        ownerId: json['ownerId'] as String?,
        resolution: json['resolution'] as String?,
        resolvedBy: json['resolvedBy'] as String?,
        createdAt: DateTime.parse(json['createdAt'] as String),
        resolvedAt: json['resolvedAt'] == null
            ? null
            : DateTime.parse(json['resolvedAt'] as String),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid ReconciliationException: $error', json);
    }
  }

  final String exceptionId;

  final String run;

  final String side;

  final String movementId;

  final String amount;

  final String currency;

  final DateTime movementDate;

  final String? reference;

  final String? counterparty;

  final String state;

  final String? ownerId;

  final String? resolution;

  final String? resolvedBy;

  final DateTime createdAt;

  final DateTime? resolvedAt;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'exceptionId': exceptionId,
    'run': run,
    'side': side,
    'movementId': movementId,
    'amount': amount,
    'currency': currency,
    'movementDate': movementDate.toUtc().toIso8601String(),
    'reference': reference,
    'counterparty': counterparty,
    'state': state,
    'ownerId': ownerId,
    'resolution': resolution,
    'resolvedBy': resolvedBy,
    'createdAt': createdAt.toUtc().toIso8601String(),
    'resolvedAt': switch (resolvedAt) {
      final value? => value.toUtc().toIso8601String(),
      null => null,
    },
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(ReconciliationException value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ReconciliationException &&
          contractEquals(exceptionId, other.exceptionId) &&
          contractEquals(run, other.run) &&
          contractEquals(side, other.side) &&
          contractEquals(movementId, other.movementId) &&
          contractEquals(amount, other.amount) &&
          contractEquals(currency, other.currency) &&
          contractEquals(movementDate, other.movementDate) &&
          contractEquals(reference, other.reference) &&
          contractEquals(counterparty, other.counterparty) &&
          contractEquals(state, other.state) &&
          contractEquals(ownerId, other.ownerId) &&
          contractEquals(resolution, other.resolution) &&
          contractEquals(resolvedBy, other.resolvedBy) &&
          contractEquals(createdAt, other.createdAt) &&
          contractEquals(resolvedAt, other.resolvedAt);

  @override
  int get hashCode => contractHash([
    exceptionId,
    run,
    side,
    movementId,
    amount,
    currency,
    movementDate,
    reference,
    counterparty,
    state,
    ownerId,
    resolution,
    resolvedBy,
    createdAt,
    resolvedAt,
  ]);
}

/// The open reconciliation exceptions of a service, oldest first.
@immutable
final class ReconciliationExceptionList {
  const ReconciliationExceptionList({required this.exceptions});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ReconciliationExceptionList.fromJson(Map<String, dynamic> json) {
    try {
      return ReconciliationExceptionList(
        exceptions: [
          for (final e0 in json['exceptions'] as List<dynamic>)
            ReconciliationException.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException(
        'Invalid ReconciliationExceptionList: $error',
        json,
      );
    }
  }

  final List<ReconciliationException> exceptions;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'exceptions': [for (final e0 in exceptions) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(ReconciliationExceptionList value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ReconciliationExceptionList &&
          contractEquals(exceptions, other.exceptions);

  @override
  int get hashCode => contractHash([exceptions]);
}

/// Gives an open reconciliation exception to a person.
@immutable
final class ReconciliationExceptionAssignment {
  const ReconciliationExceptionAssignment({
    required this.exceptionId,
    required this.ownerId,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ReconciliationExceptionAssignment.fromJson(
    Map<String, dynamic> json,
  ) {
    try {
      return ReconciliationExceptionAssignment(
        exceptionId: json['exceptionId'] as String,
        ownerId: json['ownerId'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException(
        'Invalid ReconciliationExceptionAssignment: $error',
        json,
      );
    }
  }

  final String exceptionId;

  final String ownerId;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'exceptionId': exceptionId,
    'ownerId': ownerId,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(ReconciliationExceptionAssignment value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ReconciliationExceptionAssignment &&
          contractEquals(exceptionId, other.exceptionId) &&
          contractEquals(ownerId, other.ownerId);

  @override
  int get hashCode => contractHash([exceptionId, ownerId]);
}

/// Closes an open reconciliation exception with what explains it.
@immutable
final class ReconciliationExceptionResolution {
  const ReconciliationExceptionResolution({
    required this.exceptionId,
    required this.resolvedBy,
    required this.resolution,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ReconciliationExceptionResolution.fromJson(
    Map<String, dynamic> json,
  ) {
    try {
      return ReconciliationExceptionResolution(
        exceptionId: json['exceptionId'] as String,
        resolvedBy: json['resolvedBy'] as String,
        resolution: json['resolution'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException(
        'Invalid ReconciliationExceptionResolution: $error',
        json,
      );
    }
  }

  final String exceptionId;

  final String resolvedBy;

  final String resolution;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'exceptionId': exceptionId,
    'resolvedBy': resolvedBy,
    'resolution': resolution,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(ReconciliationExceptionResolution value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ReconciliationExceptionResolution &&
          contractEquals(exceptionId, other.exceptionId) &&
          contractEquals(resolvedBy, other.resolvedBy) &&
          contractEquals(resolution, other.resolution);

  @override
  int get hashCode => contractHash([exceptionId, resolvedBy, resolution]);
}

/// Whether an assignment or resolution applied: false when the exception does not exist or is not open.
@immutable
final class ReconciliationExceptionChange {
  const ReconciliationExceptionChange({
    required this.exceptionId,
    required this.changed,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ReconciliationExceptionChange.fromJson(Map<String, dynamic> json) {
    try {
      return ReconciliationExceptionChange(
        exceptionId: json['exceptionId'] as String,
        changed: json['changed'] as bool,
      );
    } on TypeError catch (error) {
      throw FormatException(
        'Invalid ReconciliationExceptionChange: $error',
        json,
      );
    }
  }

  final String exceptionId;

  final bool changed;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'exceptionId': exceptionId,
    'changed': changed,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(ReconciliationExceptionChange value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ReconciliationExceptionChange &&
          contractEquals(exceptionId, other.exceptionId) &&
          contractEquals(changed, other.changed);

  @override
  int get hashCode => contractHash([exceptionId, changed]);
}

/// The rule of a feature flag: on or off, rollout, the users, tenants, plans and groups it names, and its variant.
@immutable
final class FeatureFlagRule {
  const FeatureFlagRule({
    required this.flag,
    required this.enabled,
    required this.rolloutPercent,
    required this.users,
    required this.tenants,
    required this.plans,
    required this.groups,
    required this.variant,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory FeatureFlagRule.fromJson(Map<String, dynamic> json) {
    try {
      return FeatureFlagRule(
        flag: json['flag'] as String,
        enabled: json['enabled'] as bool,
        rolloutPercent: (json['rolloutPercent'] as num).toInt(),
        users: [for (final e0 in json['users'] as List<dynamic>) e0 as String],
        tenants: [
          for (final e0 in json['tenants'] as List<dynamic>) e0 as String,
        ],
        plans: [for (final e0 in json['plans'] as List<dynamic>) e0 as String],
        groups: [
          for (final e0 in json['groups'] as List<dynamic>) e0 as String,
        ],
        variant: json['variant'] as String?,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid FeatureFlagRule: $error', json);
    }
  }

  final String flag;

  final bool enabled;

  final int rolloutPercent;

  final List<String> users;

  final List<String> tenants;

  final List<String> plans;

  final List<String> groups;

  final String? variant;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'flag': flag,
    'enabled': enabled,
    'rolloutPercent': rolloutPercent,
    'users': users,
    'tenants': tenants,
    'plans': plans,
    'groups': groups,
    'variant': variant,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(FeatureFlagRule value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is FeatureFlagRule &&
          contractEquals(flag, other.flag) &&
          contractEquals(enabled, other.enabled) &&
          contractEquals(rolloutPercent, other.rolloutPercent) &&
          contractEquals(users, other.users) &&
          contractEquals(tenants, other.tenants) &&
          contractEquals(plans, other.plans) &&
          contractEquals(groups, other.groups) &&
          contractEquals(variant, other.variant);

  @override
  int get hashCode => contractHash([
    flag,
    enabled,
    rolloutPercent,
    users,
    tenants,
    plans,
    groups,
    variant,
  ]);
}

/// A feature flag rule of a service and where it comes from.
@immutable
final class FeatureFlagSetting {
  const FeatureFlagSetting({
    required this.flag,
    required this.enabled,
    required this.rolloutPercent,
    required this.users,
    required this.tenants,
    required this.plans,
    required this.groups,
    required this.variant,
    required this.source,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory FeatureFlagSetting.fromJson(Map<String, dynamic> json) {
    try {
      return FeatureFlagSetting(
        flag: json['flag'] as String,
        enabled: json['enabled'] as bool,
        rolloutPercent: (json['rolloutPercent'] as num).toInt(),
        users: [for (final e0 in json['users'] as List<dynamic>) e0 as String],
        tenants: [
          for (final e0 in json['tenants'] as List<dynamic>) e0 as String,
        ],
        plans: [for (final e0 in json['plans'] as List<dynamic>) e0 as String],
        groups: [
          for (final e0 in json['groups'] as List<dynamic>) e0 as String,
        ],
        variant: json['variant'] as String?,
        source: json['source'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid FeatureFlagSetting: $error', json);
    }
  }

  final String flag;

  final bool enabled;

  final int rolloutPercent;

  final List<String> users;

  final List<String> tenants;

  final List<String> plans;

  final List<String> groups;

  final String? variant;

  final String source;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'flag': flag,
    'enabled': enabled,
    'rolloutPercent': rolloutPercent,
    'users': users,
    'tenants': tenants,
    'plans': plans,
    'groups': groups,
    'variant': variant,
    'source': source,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(FeatureFlagSetting value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is FeatureFlagSetting &&
          contractEquals(flag, other.flag) &&
          contractEquals(enabled, other.enabled) &&
          contractEquals(rolloutPercent, other.rolloutPercent) &&
          contractEquals(users, other.users) &&
          contractEquals(tenants, other.tenants) &&
          contractEquals(plans, other.plans) &&
          contractEquals(groups, other.groups) &&
          contractEquals(variant, other.variant) &&
          contractEquals(source, other.source);

  @override
  int get hashCode => contractHash([
    flag,
    enabled,
    rolloutPercent,
    users,
    tenants,
    plans,
    groups,
    variant,
    source,
  ]);
}

/// The feature flag rules of a service, by flag, and whether an operator can change them.
@immutable
final class FeatureFlagList {
  const FeatureFlagList({required this.editable, required this.flags});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory FeatureFlagList.fromJson(Map<String, dynamic> json) {
    try {
      return FeatureFlagList(
        editable: json['editable'] as bool,
        flags: [
          for (final e0 in json['flags'] as List<dynamic>)
            FeatureFlagSetting.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid FeatureFlagList: $error', json);
    }
  }

  final bool editable;

  final List<FeatureFlagSetting> flags;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'editable': editable,
    'flags': [for (final e0 in flags) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(FeatureFlagList value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is FeatureFlagList &&
          contractEquals(editable, other.editable) &&
          contractEquals(flags, other.flags);

  @override
  int get hashCode => contractHash([editable, flags]);
}

/// A feature flag of a service, by name.
@immutable
final class FeatureFlagRef {
  const FeatureFlagRef({required this.flag});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory FeatureFlagRef.fromJson(Map<String, dynamic> json) {
    try {
      return FeatureFlagRef(flag: json['flag'] as String);
    } on TypeError catch (error) {
      throw FormatException('Invalid FeatureFlagRef: $error', json);
    }
  }

  final String flag;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'flag': flag};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(FeatureFlagRef value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is FeatureFlagRef && contractEquals(flag, other.flag);

  @override
  int get hashCode => contractHash([flag]);
}

/// What storing or removing a feature flag rule did.
@immutable
final class FeatureFlagChangeResult {
  const FeatureFlagChangeResult({required this.flag, required this.change});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory FeatureFlagChangeResult.fromJson(Map<String, dynamic> json) {
    try {
      return FeatureFlagChangeResult(
        flag: json['flag'] as String,
        change: json['change'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid FeatureFlagChangeResult: $error', json);
    }
  }

  final String flag;

  final String change;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'flag': flag,
    'change': change,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(FeatureFlagChangeResult value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is FeatureFlagChangeResult &&
          contractEquals(flag, other.flag) &&
          contractEquals(change, other.change);

  @override
  int get hashCode => contractHash([flag, change]);
}

/// Public error data, for example the URL of the tenant region.
@immutable
final class ProblemDetailsDetails {
  const ProblemDetailsDetails({this.apiBaseUrl, this.region});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory ProblemDetailsDetails.fromJson(Map<String, dynamic> json) {
    try {
      return ProblemDetailsDetails(
        apiBaseUrl: json['apiBaseUrl'] as String?,
        region: json['region'] as String?,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid ProblemDetailsDetails: $error', json);
    }
  }

  final String? apiBaseUrl;

  final String? region;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'apiBaseUrl': ?apiBaseUrl,
    'region': ?region,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(ProblemDetailsDetails value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ProblemDetailsDetails &&
          contractEquals(apiBaseUrl, other.apiBaseUrl) &&
          contractEquals(region, other.region);

  @override
  int get hashCode => contractHash([apiBaseUrl, region]);
}

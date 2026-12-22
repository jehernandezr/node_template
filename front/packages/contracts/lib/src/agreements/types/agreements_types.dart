// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import 'package:meta/meta.dart';

import '../../agreements/enums/agreements_enums.dart';
import '../../core/core.dart';

/// Everyone, or the tenant, role or region named in value.
@immutable
final class Audience {
  const Audience({required this.kind, this.value});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory Audience.fromJson(Map<String, dynamic> json) {
    try {
      return Audience(
        kind: decodeEnum(json['kind'], AudienceKind.tryParse, 'AudienceKind'),
        value: json['value'] as String?,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid Audience: $error', json);
    }
  }

  final AudienceKind kind;

  final String? value;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'kind': kind.wireCode,
    'value': ?value,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(Audience value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Audience &&
          contractEquals(kind, other.kind) &&
          contractEquals(value, other.value);

  @override
  int get hashCode => contractHash([kind, value]);
}

/// The stable part of an agreement, shared by its versions.
@immutable
final class AgreementDefinition {
  const AgreementDefinition({
    required this.key,
    required this.type,
    required this.subject,
    required this.requirement,
    required this.revocable,
    required this.title,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory AgreementDefinition.fromJson(Map<String, dynamic> json) {
    try {
      return AgreementDefinition(
        key: json['key'] as String,
        type: decodeEnum(json['type'], AgreementType.tryParse, 'AgreementType'),
        subject: decodeEnum(
          json['subject'],
          AgreementSubject.tryParse,
          'AgreementSubject',
        ),
        requirement: decodeEnum(
          json['requirement'],
          AgreementRequirement.tryParse,
          'AgreementRequirement',
        ),
        revocable: json['revocable'] as bool,
        title: json['title'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid AgreementDefinition: $error', json);
    }
  }

  /// Stable key of the agreement, in kebab-case.
  final String key;

  final AgreementType type;

  final AgreementSubject subject;

  final AgreementRequirement requirement;

  final bool revocable;

  final String title;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'key': key,
    'type': type.wireCode,
    'subject': subject.wireCode,
    'requirement': requirement.wireCode,
    'revocable': revocable,
    'title': title,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(AgreementDefinition value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AgreementDefinition &&
          contractEquals(key, other.key) &&
          contractEquals(type, other.type) &&
          contractEquals(subject, other.subject) &&
          contractEquals(requirement, other.requirement) &&
          contractEquals(revocable, other.revocable) &&
          contractEquals(title, other.title);

  @override
  int get hashCode =>
      contractHash([key, type, subject, requirement, revocable, title]);
}

/// A new immutable version: its document in files, the hash, language, effective date, change type, grace period and audiences.
@immutable
final class AgreementVersionInput {
  const AgreementVersionInput({
    required this.fileId,
    required this.sha256,
    required this.language,
    required this.effectiveAt,
    required this.change,
    required this.graceDays,
    required this.audiences,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory AgreementVersionInput.fromJson(Map<String, dynamic> json) {
    try {
      return AgreementVersionInput(
        fileId: json['fileId'] as String,
        sha256: json['sha256'] as String,
        language: json['language'] as String,
        effectiveAt: DateTime.parse(json['effectiveAt'] as String),
        change: decodeEnum(
          json['change'],
          AgreementChange.tryParse,
          'AgreementChange',
        ),
        graceDays: (json['graceDays'] as num).toInt(),
        audiences: [
          for (final e0 in json['audiences'] as List<dynamic>)
            Audience.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid AgreementVersionInput: $error', json);
    }
  }

  final String fileId;

  /// Standard base64 of the SHA-256 of the document.
  final String sha256;

  /// BCP 47 language tag of the document.
  final String language;

  final DateTime effectiveAt;

  final AgreementChange change;

  final int graceDays;

  final List<Audience> audiences;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'fileId': fileId,
    'sha256': sha256,
    'language': language,
    'effectiveAt': effectiveAt.toUtc().toIso8601String(),
    'change': change.wireCode,
    'graceDays': graceDays,
    'audiences': [for (final e0 in audiences) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(AgreementVersionInput value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AgreementVersionInput &&
          contractEquals(fileId, other.fileId) &&
          contractEquals(sha256, other.sha256) &&
          contractEquals(language, other.language) &&
          contractEquals(effectiveAt, other.effectiveAt) &&
          contractEquals(change, other.change) &&
          contractEquals(graceDays, other.graceDays) &&
          contractEquals(audiences, other.audiences);

  @override
  int get hashCode => contractHash([
    fileId,
    sha256,
    language,
    effectiveAt,
    change,
    graceDays,
    audiences,
  ]);
}

/// An agreement, created on its first version, and the version to append.
@immutable
final class PublishAgreementVersionInput {
  const PublishAgreementVersionInput({
    required this.agreement,
    required this.version,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory PublishAgreementVersionInput.fromJson(Map<String, dynamic> json) {
    try {
      return PublishAgreementVersionInput(
        agreement: AgreementDefinition.fromJson(
          json['agreement'] as Map<String, dynamic>,
        ),
        version: AgreementVersionInput.fromJson(
          json['version'] as Map<String, dynamic>,
        ),
      );
    } on TypeError catch (error) {
      throw FormatException(
        'Invalid PublishAgreementVersionInput: $error',
        json,
      );
    }
  }

  final AgreementDefinition agreement;

  final AgreementVersionInput version;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'agreement': agreement.toJson(),
    'version': version.toJson(),
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(PublishAgreementVersionInput value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PublishAgreementVersionInput &&
          contractEquals(agreement, other.agreement) &&
          contractEquals(version, other.version);

  @override
  int get hashCode => contractHash([agreement, version]);
}

/// A published version.
@immutable
final class AgreementVersionView {
  const AgreementVersionView({
    required this.fileId,
    required this.sha256,
    required this.language,
    required this.effectiveAt,
    required this.change,
    required this.graceDays,
    required this.audiences,
    required this.versionId,
    required this.agreementId,
    required this.version,
    required this.publishedAt,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory AgreementVersionView.fromJson(Map<String, dynamic> json) {
    try {
      return AgreementVersionView(
        fileId: json['fileId'] as String,
        sha256: json['sha256'] as String,
        language: json['language'] as String,
        effectiveAt: DateTime.parse(json['effectiveAt'] as String),
        change: decodeEnum(
          json['change'],
          AgreementChange.tryParse,
          'AgreementChange',
        ),
        graceDays: (json['graceDays'] as num).toInt(),
        audiences: [
          for (final e0 in json['audiences'] as List<dynamic>)
            Audience.fromJson(e0 as Map<String, dynamic>),
        ],
        versionId: json['versionId'] as String,
        agreementId: json['agreementId'] as String,
        version: (json['version'] as num).toInt(),
        publishedAt: DateTime.parse(json['publishedAt'] as String),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid AgreementVersionView: $error', json);
    }
  }

  final String fileId;

  /// Standard base64 of the SHA-256 of the document.
  final String sha256;

  /// BCP 47 language tag of the document.
  final String language;

  final DateTime effectiveAt;

  final AgreementChange change;

  final int graceDays;

  final List<Audience> audiences;

  final String versionId;

  final String agreementId;

  final int version;

  final DateTime publishedAt;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'fileId': fileId,
    'sha256': sha256,
    'language': language,
    'effectiveAt': effectiveAt.toUtc().toIso8601String(),
    'change': change.wireCode,
    'graceDays': graceDays,
    'audiences': [for (final e0 in audiences) e0.toJson()],
    'versionId': versionId,
    'agreementId': agreementId,
    'version': version,
    'publishedAt': publishedAt.toUtc().toIso8601String(),
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(AgreementVersionView value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AgreementVersionView &&
          contractEquals(fileId, other.fileId) &&
          contractEquals(sha256, other.sha256) &&
          contractEquals(language, other.language) &&
          contractEquals(effectiveAt, other.effectiveAt) &&
          contractEquals(change, other.change) &&
          contractEquals(graceDays, other.graceDays) &&
          contractEquals(audiences, other.audiences) &&
          contractEquals(versionId, other.versionId) &&
          contractEquals(agreementId, other.agreementId) &&
          contractEquals(version, other.version) &&
          contractEquals(publishedAt, other.publishedAt);

  @override
  int get hashCode => contractHash([
    fileId,
    sha256,
    language,
    effectiveAt,
    change,
    graceDays,
    audiences,
    versionId,
    agreementId,
    version,
    publishedAt,
  ]);
}

/// An agreement with its versions, oldest first.
@immutable
final class AgreementView {
  const AgreementView({
    required this.key,
    required this.type,
    required this.subject,
    required this.requirement,
    required this.revocable,
    required this.title,
    required this.agreementId,
    required this.versions,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory AgreementView.fromJson(Map<String, dynamic> json) {
    try {
      return AgreementView(
        key: json['key'] as String,
        type: decodeEnum(json['type'], AgreementType.tryParse, 'AgreementType'),
        subject: decodeEnum(
          json['subject'],
          AgreementSubject.tryParse,
          'AgreementSubject',
        ),
        requirement: decodeEnum(
          json['requirement'],
          AgreementRequirement.tryParse,
          'AgreementRequirement',
        ),
        revocable: json['revocable'] as bool,
        title: json['title'] as String,
        agreementId: json['agreementId'] as String,
        versions: [
          for (final e0 in json['versions'] as List<dynamic>)
            AgreementVersionView.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid AgreementView: $error', json);
    }
  }

  /// Stable key of the agreement, in kebab-case.
  final String key;

  final AgreementType type;

  final AgreementSubject subject;

  final AgreementRequirement requirement;

  final bool revocable;

  final String title;

  final String agreementId;

  final List<AgreementVersionView> versions;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'key': key,
    'type': type.wireCode,
    'subject': subject.wireCode,
    'requirement': requirement.wireCode,
    'revocable': revocable,
    'title': title,
    'agreementId': agreementId,
    'versions': [for (final e0 in versions) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(AgreementView value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AgreementView &&
          contractEquals(key, other.key) &&
          contractEquals(type, other.type) &&
          contractEquals(subject, other.subject) &&
          contractEquals(requirement, other.requirement) &&
          contractEquals(revocable, other.revocable) &&
          contractEquals(title, other.title) &&
          contractEquals(agreementId, other.agreementId) &&
          contractEquals(versions, other.versions);

  @override
  int get hashCode => contractHash([
    key,
    type,
    subject,
    requirement,
    revocable,
    title,
    agreementId,
    versions,
  ]);
}

/// Every agreement.
@immutable
final class AgreementList {
  const AgreementList({required this.items});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory AgreementList.fromJson(Map<String, dynamic> json) {
    try {
      return AgreementList(
        items: [
          for (final e0 in json['items'] as List<dynamic>)
            AgreementView.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid AgreementList: $error', json);
    }
  }

  final List<AgreementView> items;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'items': [for (final e0 in items) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(AgreementList value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AgreementList && contractEquals(items, other.items);

  @override
  int get hashCode => contractHash([items]);
}

/// A version to accept; blocking tells whether what it protects is already blocked, dueAt when a grace period ends.
@immutable
final class PendingAgreement {
  const PendingAgreement({
    required this.agreementId,
    required this.key,
    required this.type,
    required this.subject,
    required this.requirement,
    required this.revocable,
    required this.title,
    required this.versionId,
    required this.version,
    required this.fileId,
    required this.sha256,
    required this.language,
    required this.blocking,
    this.dueAt,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory PendingAgreement.fromJson(Map<String, dynamic> json) {
    try {
      return PendingAgreement(
        agreementId: json['agreementId'] as String,
        key: json['key'] as String,
        type: decodeEnum(json['type'], AgreementType.tryParse, 'AgreementType'),
        subject: decodeEnum(
          json['subject'],
          AgreementSubject.tryParse,
          'AgreementSubject',
        ),
        requirement: decodeEnum(
          json['requirement'],
          AgreementRequirement.tryParse,
          'AgreementRequirement',
        ),
        revocable: json['revocable'] as bool,
        title: json['title'] as String,
        versionId: json['versionId'] as String,
        version: (json['version'] as num).toInt(),
        fileId: json['fileId'] as String,
        sha256: json['sha256'] as String,
        language: json['language'] as String,
        blocking: json['blocking'] as bool,
        dueAt: json['dueAt'] == null
            ? null
            : DateTime.parse(json['dueAt'] as String),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid PendingAgreement: $error', json);
    }
  }

  final String agreementId;

  /// Stable key of the agreement, in kebab-case.
  final String key;

  final AgreementType type;

  final AgreementSubject subject;

  final AgreementRequirement requirement;

  final bool revocable;

  final String title;

  final String versionId;

  final int version;

  final String fileId;

  /// Standard base64 of the SHA-256 of the document.
  final String sha256;

  /// BCP 47 language tag of the document.
  final String language;

  final bool blocking;

  final DateTime? dueAt;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'agreementId': agreementId,
    'key': key,
    'type': type.wireCode,
    'subject': subject.wireCode,
    'requirement': requirement.wireCode,
    'revocable': revocable,
    'title': title,
    'versionId': versionId,
    'version': version,
    'fileId': fileId,
    'sha256': sha256,
    'language': language,
    'blocking': blocking,
    if (dueAt case final value?) 'dueAt': value.toUtc().toIso8601String(),
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(PendingAgreement value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PendingAgreement &&
          contractEquals(agreementId, other.agreementId) &&
          contractEquals(key, other.key) &&
          contractEquals(type, other.type) &&
          contractEquals(subject, other.subject) &&
          contractEquals(requirement, other.requirement) &&
          contractEquals(revocable, other.revocable) &&
          contractEquals(title, other.title) &&
          contractEquals(versionId, other.versionId) &&
          contractEquals(version, other.version) &&
          contractEquals(fileId, other.fileId) &&
          contractEquals(sha256, other.sha256) &&
          contractEquals(language, other.language) &&
          contractEquals(blocking, other.blocking) &&
          contractEquals(dueAt, other.dueAt);

  @override
  int get hashCode => contractHash([
    agreementId,
    key,
    type,
    subject,
    requirement,
    revocable,
    title,
    versionId,
    version,
    fileId,
    sha256,
    language,
    blocking,
    dueAt,
  ]);
}

/// The versions the person and the tenant still have to accept.
@immutable
final class PendingAgreements {
  const PendingAgreements({required this.items});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory PendingAgreements.fromJson(Map<String, dynamic> json) {
    try {
      return PendingAgreements(
        items: [
          for (final e0 in json['items'] as List<dynamic>)
            PendingAgreement.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid PendingAgreements: $error', json);
    }
  }

  final List<PendingAgreement> items;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'items': [for (final e0 in items) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(PendingAgreements value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PendingAgreements && contractEquals(items, other.items);

  @override
  int get hashCode => contractHash([items]);
}

/// The person, their active tenant, roles and region, and optionally the agreement types to check.
@immutable
final class CheckPendingInput {
  const CheckPendingInput({
    required this.tenantId,
    required this.userId,
    required this.homeTenantId,
    required this.roles,
    required this.region,
    this.types,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory CheckPendingInput.fromJson(Map<String, dynamic> json) {
    try {
      return CheckPendingInput(
        tenantId: json['tenantId'] as String,
        userId: json['userId'] as String,
        homeTenantId: json['homeTenantId'] as String,
        roles: [for (final e0 in json['roles'] as List<dynamic>) e0 as String],
        region: json['region'] as String,
        types: json['types'] == null
            ? null
            : [
                for (final e0 in json['types'] as List<dynamic>)
                  ?AgreementType.tryParse(e0 as String),
              ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid CheckPendingInput: $error', json);
    }
  }

  final String tenantId;

  final String userId;

  final String homeTenantId;

  final List<String> roles;

  final String region;

  final List<AgreementType>? types;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'tenantId': tenantId,
    'userId': userId,
    'homeTenantId': homeTenantId,
    'roles': roles,
    'region': region,
    if (types case final value?) 'types': [for (final e0 in value) e0.wireCode],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(CheckPendingInput value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CheckPendingInput &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(userId, other.userId) &&
          contractEquals(homeTenantId, other.homeTenantId) &&
          contractEquals(roles, other.roles) &&
          contractEquals(region, other.region) &&
          contractEquals(types, other.types);

  @override
  int get hashCode =>
      contractHash([tenantId, userId, homeTenantId, roles, region, types]);
}

/// The version accepted and the hash of the document the person was shown.
@immutable
final class AcceptAgreementRequest {
  const AcceptAgreementRequest({required this.versionId, required this.sha256});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory AcceptAgreementRequest.fromJson(Map<String, dynamic> json) {
    try {
      return AcceptAgreementRequest(
        versionId: json['versionId'] as String,
        sha256: json['sha256'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid AcceptAgreementRequest: $error', json);
    }
  }

  final String versionId;

  /// Standard base64 of the SHA-256 of the document.
  final String sha256;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'versionId': versionId,
    'sha256': sha256,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(AcceptAgreementRequest value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AcceptAgreementRequest &&
          contractEquals(versionId, other.versionId) &&
          contractEquals(sha256, other.sha256);

  @override
  int get hashCode => contractHash([versionId, sha256]);
}

/// The agreement whose consent is withdrawn.
@immutable
final class RevokeAgreementRequest {
  const RevokeAgreementRequest({required this.agreementId});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory RevokeAgreementRequest.fromJson(Map<String, dynamic> json) {
    try {
      return RevokeAgreementRequest(agreementId: json['agreementId'] as String);
    } on TypeError catch (error) {
      throw FormatException('Invalid RevokeAgreementRequest: $error', json);
    }
  }

  final String agreementId;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'agreementId': agreementId,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(RevokeAgreementRequest value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is RevokeAgreementRequest &&
          contractEquals(agreementId, other.agreementId);

  @override
  int get hashCode => contractHash([agreementId]);
}

/// An acceptance and, if it was withdrawn, when.
@immutable
final class AcceptanceView {
  const AcceptanceView({
    required this.acceptanceId,
    required this.agreementId,
    required this.versionId,
    required this.version,
    required this.subject,
    required this.acceptedBy,
    required this.method,
    required this.acceptedAt,
    this.revokedAt,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory AcceptanceView.fromJson(Map<String, dynamic> json) {
    try {
      return AcceptanceView(
        acceptanceId: json['acceptanceId'] as String,
        agreementId: json['agreementId'] as String,
        versionId: json['versionId'] as String,
        version: (json['version'] as num).toInt(),
        subject: decodeEnum(
          json['subject'],
          AgreementSubject.tryParse,
          'AgreementSubject',
        ),
        acceptedBy: json['acceptedBy'] as String,
        method: decodeEnum(
          json['method'],
          AcceptanceMethod.tryParse,
          'AcceptanceMethod',
        ),
        acceptedAt: DateTime.parse(json['acceptedAt'] as String),
        revokedAt: json['revokedAt'] == null
            ? null
            : DateTime.parse(json['revokedAt'] as String),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid AcceptanceView: $error', json);
    }
  }

  final String acceptanceId;

  final String agreementId;

  final String versionId;

  final int version;

  final AgreementSubject subject;

  final String acceptedBy;

  final AcceptanceMethod method;

  final DateTime acceptedAt;

  final DateTime? revokedAt;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'acceptanceId': acceptanceId,
    'agreementId': agreementId,
    'versionId': versionId,
    'version': version,
    'subject': subject.wireCode,
    'acceptedBy': acceptedBy,
    'method': method.wireCode,
    'acceptedAt': acceptedAt.toUtc().toIso8601String(),
    if (revokedAt case final value?)
      'revokedAt': value.toUtc().toIso8601String(),
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(AcceptanceView value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AcceptanceView &&
          contractEquals(acceptanceId, other.acceptanceId) &&
          contractEquals(agreementId, other.agreementId) &&
          contractEquals(versionId, other.versionId) &&
          contractEquals(version, other.version) &&
          contractEquals(subject, other.subject) &&
          contractEquals(acceptedBy, other.acceptedBy) &&
          contractEquals(method, other.method) &&
          contractEquals(acceptedAt, other.acceptedAt) &&
          contractEquals(revokedAt, other.revokedAt);

  @override
  int get hashCode => contractHash([
    acceptanceId,
    agreementId,
    versionId,
    version,
    subject,
    acceptedBy,
    method,
    acceptedAt,
    revokedAt,
  ]);
}

/// The acceptances of the person and of the active tenant, newest first.
@immutable
final class AcceptanceList {
  const AcceptanceList({required this.items});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory AcceptanceList.fromJson(Map<String, dynamic> json) {
    try {
      return AcceptanceList(
        items: [
          for (final e0 in json['items'] as List<dynamic>)
            AcceptanceView.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid AcceptanceList: $error', json);
    }
  }

  final List<AcceptanceView> items;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'items': [for (final e0 in items) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(AcceptanceList value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AcceptanceList && contractEquals(items, other.items);

  @override
  int get hashCode => contractHash([items]);
}

/// A person accepted a version, for themselves or for their tenant.
@immutable
final class AgreementAcceptedPayload {
  const AgreementAcceptedPayload({
    required this.tenantId,
    required this.userId,
    required this.subject,
    required this.agreementId,
    required this.key,
    required this.type,
    required this.acceptanceId,
    required this.versionId,
    required this.version,
    required this.acceptedAt,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory AgreementAcceptedPayload.fromJson(Map<String, dynamic> json) {
    try {
      return AgreementAcceptedPayload(
        tenantId: json['tenantId'] as String,
        userId: json['userId'] as String,
        subject: decodeEnum(
          json['subject'],
          AgreementSubject.tryParse,
          'AgreementSubject',
        ),
        agreementId: json['agreementId'] as String,
        key: json['key'] as String,
        type: decodeEnum(json['type'], AgreementType.tryParse, 'AgreementType'),
        acceptanceId: json['acceptanceId'] as String,
        versionId: json['versionId'] as String,
        version: (json['version'] as num).toInt(),
        acceptedAt: DateTime.parse(json['acceptedAt'] as String),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid AgreementAcceptedPayload: $error', json);
    }
  }

  final String tenantId;

  final String userId;

  final AgreementSubject subject;

  final String agreementId;

  final String key;

  final AgreementType type;

  final String acceptanceId;

  final String versionId;

  final int version;

  final DateTime acceptedAt;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'tenantId': tenantId,
    'userId': userId,
    'subject': subject.wireCode,
    'agreementId': agreementId,
    'key': key,
    'type': type.wireCode,
    'acceptanceId': acceptanceId,
    'versionId': versionId,
    'version': version,
    'acceptedAt': acceptedAt.toUtc().toIso8601String(),
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(AgreementAcceptedPayload value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AgreementAcceptedPayload &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(userId, other.userId) &&
          contractEquals(subject, other.subject) &&
          contractEquals(agreementId, other.agreementId) &&
          contractEquals(key, other.key) &&
          contractEquals(type, other.type) &&
          contractEquals(acceptanceId, other.acceptanceId) &&
          contractEquals(versionId, other.versionId) &&
          contractEquals(version, other.version) &&
          contractEquals(acceptedAt, other.acceptedAt);

  @override
  int get hashCode => contractHash([
    tenantId,
    userId,
    subject,
    agreementId,
    key,
    type,
    acceptanceId,
    versionId,
    version,
    acceptedAt,
  ]);
}

/// A revocable consent was withdrawn.
@immutable
final class AgreementRevokedPayload {
  const AgreementRevokedPayload({
    required this.tenantId,
    required this.userId,
    required this.subject,
    required this.agreementId,
    required this.key,
    required this.type,
    required this.acceptanceId,
    required this.revokedAt,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory AgreementRevokedPayload.fromJson(Map<String, dynamic> json) {
    try {
      return AgreementRevokedPayload(
        tenantId: json['tenantId'] as String,
        userId: json['userId'] as String,
        subject: decodeEnum(
          json['subject'],
          AgreementSubject.tryParse,
          'AgreementSubject',
        ),
        agreementId: json['agreementId'] as String,
        key: json['key'] as String,
        type: decodeEnum(json['type'], AgreementType.tryParse, 'AgreementType'),
        acceptanceId: json['acceptanceId'] as String,
        revokedAt: DateTime.parse(json['revokedAt'] as String),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid AgreementRevokedPayload: $error', json);
    }
  }

  final String tenantId;

  final String userId;

  final AgreementSubject subject;

  final String agreementId;

  final String key;

  final AgreementType type;

  final String acceptanceId;

  final DateTime revokedAt;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'tenantId': tenantId,
    'userId': userId,
    'subject': subject.wireCode,
    'agreementId': agreementId,
    'key': key,
    'type': type.wireCode,
    'acceptanceId': acceptanceId,
    'revokedAt': revokedAt.toUtc().toIso8601String(),
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(AgreementRevokedPayload value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AgreementRevokedPayload &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(userId, other.userId) &&
          contractEquals(subject, other.subject) &&
          contractEquals(agreementId, other.agreementId) &&
          contractEquals(key, other.key) &&
          contractEquals(type, other.type) &&
          contractEquals(acceptanceId, other.acceptanceId) &&
          contractEquals(revokedAt, other.revokedAt);

  @override
  int get hashCode => contractHash([
    tenantId,
    userId,
    subject,
    agreementId,
    key,
    type,
    acceptanceId,
    revokedAt,
  ]);
}

// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import 'package:meta/meta.dart';

import '../../core/core.dart';
import '../../files/enums/files_enums.dart';
import '../../platform/types/platform_types.dart';

/// Metadata of a file of the organization.
@immutable
final class StoredFileView {
  const StoredFileView({
    required this.id,
    required this.fileName,
    required this.contentType,
    required this.size,
    required this.status,
    required this.createdAt,
    this.readyAt,
    required this.createdBy,
    this.sha256,
    this.deleteAfter,
    this.rejection,
    this.lockedUntil,
    this.recordClass,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory StoredFileView.fromJson(Map<String, dynamic> json) {
    try {
      return StoredFileView(
        id: json['id'] as String,
        fileName: json['fileName'] as String,
        contentType: json['contentType'] as String,
        size: (json['size'] as num).toInt(),
        status: decodeEnum(json['status'], FileStatus.tryParse, 'FileStatus'),
        createdAt: DateTime.parse(json['createdAt'] as String),
        readyAt: json['readyAt'] == null
            ? null
            : DateTime.parse(json['readyAt'] as String),
        createdBy: UserRef.fromJson(json['createdBy'] as Map<String, dynamic>),
        sha256: json['sha256'] as String?,
        deleteAfter: json['deleteAfter'] == null
            ? null
            : DateTime.parse(json['deleteAfter'] as String),
        rejection: json['rejection'] == null
            ? null
            : decodeEnum(
                json['rejection'],
                FileRejection.tryParse,
                'FileRejection',
              ),
        lockedUntil: json['lockedUntil'] == null
            ? null
            : DateTime.parse(json['lockedUntil'] as String),
        recordClass: json['recordClass'] == null
            ? null
            : decodeEnum(
                json['recordClass'],
                RecordClass.tryParse,
                'RecordClass',
              ),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid StoredFileView: $error', json);
    }
  }

  final String id;

  final String fileName;

  final String contentType;

  final int size;

  final FileStatus status;

  final DateTime createdAt;

  final DateTime? readyAt;

  final UserRef createdBy;

  /// Standard base64 of a SHA-256 digest.
  final String? sha256;

  final DateTime? deleteAfter;

  final FileRejection? rejection;

  final DateTime? lockedUntil;

  final RecordClass? recordClass;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'id': id,
    'fileName': fileName,
    'contentType': contentType,
    'size': size,
    'status': status.wireCode,
    'createdAt': createdAt.toUtc().toIso8601String(),
    if (readyAt case final value?) 'readyAt': value.toUtc().toIso8601String(),
    'createdBy': createdBy.toJson(),
    'sha256': ?sha256,
    if (deleteAfter case final value?)
      'deleteAfter': value.toUtc().toIso8601String(),
    if (rejection case final value?) 'rejection': value.wireCode,
    if (lockedUntil case final value?)
      'lockedUntil': value.toUtc().toIso8601String(),
    if (recordClass case final value?) 'recordClass': value.wireCode,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(StoredFileView value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is StoredFileView &&
          contractEquals(id, other.id) &&
          contractEquals(fileName, other.fileName) &&
          contractEquals(contentType, other.contentType) &&
          contractEquals(size, other.size) &&
          contractEquals(status, other.status) &&
          contractEquals(createdAt, other.createdAt) &&
          contractEquals(readyAt, other.readyAt) &&
          contractEquals(createdBy, other.createdBy) &&
          contractEquals(sha256, other.sha256) &&
          contractEquals(deleteAfter, other.deleteAfter) &&
          contractEquals(rejection, other.rejection) &&
          contractEquals(lockedUntil, other.lockedUntil) &&
          contractEquals(recordClass, other.recordClass);

  @override
  int get hashCode => contractHash([
    id,
    fileName,
    contentType,
    size,
    status,
    createdAt,
    readyAt,
    createdBy,
    sha256,
    deleteAfter,
    rejection,
    lockedUntil,
    recordClass,
  ]);
}

/// Name, lowercase media type, exact size, optional SHA-256 (single uploads only) and optional retention of the file to upload.
@immutable
final class CreateUploadIntentRequest {
  const CreateUploadIntentRequest({
    required this.fileName,
    required this.contentType,
    required this.size,
    this.sha256,
    this.retentionDays,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory CreateUploadIntentRequest.fromJson(Map<String, dynamic> json) {
    try {
      return CreateUploadIntentRequest(
        fileName: json['fileName'] as String,
        contentType: json['contentType'] as String,
        size: (json['size'] as num).toInt(),
        sha256: json['sha256'] as String?,
        retentionDays: json['retentionDays'] == null
            ? null
            : (json['retentionDays'] as num).toInt(),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid CreateUploadIntentRequest: $error', json);
    }
  }

  final String fileName;

  final String contentType;

  final int size;

  /// Standard base64 of a SHA-256 digest.
  final String? sha256;

  final int? retentionDays;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'fileName': fileName,
    'contentType': contentType,
    'size': size,
    'sha256': ?sha256,
    'retentionDays': ?retentionDays,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(CreateUploadIntentRequest value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CreateUploadIntentRequest &&
          contractEquals(fileName, other.fileName) &&
          contractEquals(contentType, other.contentType) &&
          contractEquals(size, other.size) &&
          contractEquals(sha256, other.sha256) &&
          contractEquals(retentionDays, other.retentionDays);

  @override
  int get hashCode =>
      contractHash([fileName, contentType, size, sha256, retentionDays]);
}

/// A header the client sends with a link, with its exact value.
@immutable
final class FileLinkHeader {
  const FileLinkHeader({required this.name, required this.value});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory FileLinkHeader.fromJson(Map<String, dynamic> json) {
    try {
      return FileLinkHeader(
        name: json['name'] as String,
        value: json['value'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid FileLinkHeader: $error', json);
    }
  }

  final String name;

  final String value;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'name': name,
    'value': value,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(FileLinkHeader value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is FileLinkHeader &&
          contractEquals(name, other.name) &&
          contractEquals(value, other.value);

  @override
  int get hashCode => contractHash([name, value]);
}

/// Signed link for one upload or download, with the headers to send.
@immutable
final class FileLink {
  const FileLink({
    required this.url,
    required this.method,
    required this.headers,
    required this.expiresAt,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory FileLink.fromJson(Map<String, dynamic> json) {
    try {
      return FileLink(
        url: json['url'] as String,
        method: json['method'] as String,
        headers: [
          for (final e0 in json['headers'] as List<dynamic>)
            FileLinkHeader.fromJson(e0 as Map<String, dynamic>),
        ],
        expiresAt: DateTime.parse(json['expiresAt'] as String),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid FileLink: $error', json);
    }
  }

  final String url;

  final String method;

  final List<FileLinkHeader> headers;

  final DateTime expiresAt;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'url': url,
    'method': method,
    'headers': [for (final e0 in headers) e0.toJson()],
    'expiresAt': expiresAt.toUtc().toIso8601String(),
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(FileLink value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is FileLink &&
          contractEquals(url, other.url) &&
          contractEquals(method, other.method) &&
          contractEquals(headers, other.headers) &&
          contractEquals(expiresAt, other.expiresAt);

  @override
  int get hashCode => contractHash([url, method, headers, expiresAt]);
}

/// The new file, pending its upload, and the link to upload it to or, for a large file, the link of each part in order.
@immutable
final class UploadIntent {
  const UploadIntent({required this.file, this.upload, this.parts});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory UploadIntent.fromJson(Map<String, dynamic> json) {
    try {
      return UploadIntent(
        file: StoredFileView.fromJson(json['file'] as Map<String, dynamic>),
        upload: json['upload'] == null
            ? null
            : FileLink.fromJson(json['upload'] as Map<String, dynamic>),
        parts: json['parts'] == null
            ? null
            : [
                for (final e0 in json['parts'] as List<dynamic>)
                  FileLink.fromJson(e0 as Map<String, dynamic>),
              ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid UploadIntent: $error', json);
    }
  }

  final StoredFileView file;

  final FileLink? upload;

  final List<FileLink>? parts;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'file': file.toJson(),
    if (upload case final value?) 'upload': value.toJson(),
    if (parts case final value?) 'parts': [for (final e0 in value) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(UploadIntent value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is UploadIntent &&
          contractEquals(file, other.file) &&
          contractEquals(upload, other.upload) &&
          contractEquals(parts, other.parts);

  @override
  int get hashCode => contractHash([file, upload, parts]);
}

/// File addressed by its id.
@immutable
final class FileRequest {
  const FileRequest({required this.fileId});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory FileRequest.fromJson(Map<String, dynamic> json) {
    try {
      return FileRequest(fileId: json['fileId'] as String);
    } on TypeError catch (error) {
      throw FormatException('Invalid FileRequest: $error', json);
    }
  }

  final String fileId;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'fileId': fileId};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(FileRequest value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is FileRequest && contractEquals(fileId, other.fileId);

  @override
  int get hashCode => contractHash([fileId]);
}

/// A file upload was accepted.
@immutable
final class FileReadyPayload {
  const FileReadyPayload({
    required this.tenantId,
    required this.fileId,
    required this.contentType,
    required this.size,
    required this.createdBy,
    required this.readyAt,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory FileReadyPayload.fromJson(Map<String, dynamic> json) {
    try {
      return FileReadyPayload(
        tenantId: json['tenantId'] as String,
        fileId: json['fileId'] as String,
        contentType: json['contentType'] as String,
        size: (json['size'] as num).toInt(),
        createdBy: UserRef.fromJson(json['createdBy'] as Map<String, dynamic>),
        readyAt: DateTime.parse(json['readyAt'] as String),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid FileReadyPayload: $error', json);
    }
  }

  final String tenantId;

  final String fileId;

  final String contentType;

  final int size;

  final UserRef createdBy;

  final DateTime readyAt;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'tenantId': tenantId,
    'fileId': fileId,
    'contentType': contentType,
    'size': size,
    'createdBy': createdBy.toJson(),
    'readyAt': readyAt.toUtc().toIso8601String(),
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(FileReadyPayload value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is FileReadyPayload &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(fileId, other.fileId) &&
          contractEquals(contentType, other.contentType) &&
          contractEquals(size, other.size) &&
          contractEquals(createdBy, other.createdBy) &&
          contractEquals(readyAt, other.readyAt);

  @override
  int get hashCode =>
      contractHash([tenantId, fileId, contentType, size, createdBy, readyAt]);
}

/// A file was deleted.
@immutable
final class FileDeletedPayload {
  const FileDeletedPayload({
    required this.tenantId,
    required this.fileId,
    required this.deletedAt,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory FileDeletedPayload.fromJson(Map<String, dynamic> json) {
    try {
      return FileDeletedPayload(
        tenantId: json['tenantId'] as String,
        fileId: json['fileId'] as String,
        deletedAt: DateTime.parse(json['deletedAt'] as String),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid FileDeletedPayload: $error', json);
    }
  }

  final String tenantId;

  final String fileId;

  final DateTime deletedAt;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'tenantId': tenantId,
    'fileId': fileId,
    'deletedAt': deletedAt.toUtc().toIso8601String(),
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(FileDeletedPayload value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is FileDeletedPayload &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(fileId, other.fileId) &&
          contractEquals(deletedAt, other.deletedAt);

  @override
  int get hashCode => contractHash([tenantId, fileId, deletedAt]);
}

/// The storage created an object under a key.
@immutable
final class StorageObjectCreatedPayload {
  const StorageObjectCreatedPayload({required this.key, required this.size});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory StorageObjectCreatedPayload.fromJson(Map<String, dynamic> json) {
    try {
      return StorageObjectCreatedPayload(
        key: json['key'] as String,
        size: (json['size'] as num).toInt(),
      );
    } on TypeError catch (error) {
      throw FormatException(
        'Invalid StorageObjectCreatedPayload: $error',
        json,
      );
    }
  }

  final String key;

  final int size;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'key': key, 'size': size};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(StorageObjectCreatedPayload value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is StorageObjectCreatedPayload &&
          contractEquals(key, other.key) &&
          contractEquals(size, other.size);

  @override
  int get hashCode => contractHash([key, size]);
}

/// User whose trace is anonymized in the files.
@immutable
final class EraseFilesUserInput {
  const EraseFilesUserInput({required this.user});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory EraseFilesUserInput.fromJson(Map<String, dynamic> json) {
    try {
      return EraseFilesUserInput(
        user: UserRef.fromJson(json['user'] as Map<String, dynamic>),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid EraseFilesUserInput: $error', json);
    }
  }

  final UserRef user;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'user': user.toJson()};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(EraseFilesUserInput value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is EraseFilesUserInput && contractEquals(user, other.user);

  @override
  int get hashCode => contractHash([user]);
}

/// Since when the user is hidden in the files, until the purge anonymizes it.
@immutable
final class EraseFilesUserResult {
  const EraseFilesUserResult({required this.userId, required this.erasedAt});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory EraseFilesUserResult.fromJson(Map<String, dynamic> json) {
    try {
      return EraseFilesUserResult(
        userId: json['userId'] as String,
        erasedAt: DateTime.parse(json['erasedAt'] as String),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid EraseFilesUserResult: $error', json);
    }
  }

  final String userId;

  final DateTime erasedAt;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'userId': userId,
    'erasedAt': erasedAt.toUtc().toIso8601String(),
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(EraseFilesUserResult value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is EraseFilesUserResult &&
          contractEquals(userId, other.userId) &&
          contractEquals(erasedAt, other.erasedAt);

  @override
  int get hashCode => contractHash([userId, erasedAt]);
}

/// Erased user to show again in the files before the purge.
@immutable
final class RestoreFilesUserInput {
  const RestoreFilesUserInput({required this.user});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory RestoreFilesUserInput.fromJson(Map<String, dynamic> json) {
    try {
      return RestoreFilesUserInput(
        user: UserRef.fromJson(json['user'] as Map<String, dynamic>),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid RestoreFilesUserInput: $error', json);
    }
  }

  final UserRef user;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'user': user.toJson()};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(RestoreFilesUserInput value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is RestoreFilesUserInput && contractEquals(user, other.user);

  @override
  int get hashCode => contractHash([user]);
}

/// Whether the user was still hidden in the files.
@immutable
final class RestoreFilesUserResult {
  const RestoreFilesUserResult({required this.userId, required this.restored});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory RestoreFilesUserResult.fromJson(Map<String, dynamic> json) {
    try {
      return RestoreFilesUserResult(
        userId: json['userId'] as String,
        restored: json['restored'] as bool,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid RestoreFilesUserResult: $error', json);
    }
  }

  final String userId;

  final bool restored;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'userId': userId,
    'restored': restored,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(RestoreFilesUserResult value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is RestoreFilesUserResult &&
          contractEquals(userId, other.userId) &&
          contractEquals(restored, other.restored);

  @override
  int get hashCode => contractHash([userId, restored]);
}

/// A document another service generated, its tenant, the person it is about and its compliance lock, in days or by kind of record.
@immutable
final class StoreDocumentInput {
  const StoreDocumentInput({
    required this.tenantId,
    required this.createdBy,
    required this.fileName,
    required this.contentType,
    required this.contentBase64,
    this.lockDays,
    this.recordClass,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory StoreDocumentInput.fromJson(Map<String, dynamic> json) {
    try {
      return StoreDocumentInput(
        tenantId: json['tenantId'] as String,
        createdBy: UserRef.fromJson(json['createdBy'] as Map<String, dynamic>),
        fileName: json['fileName'] as String,
        contentType: json['contentType'] as String,
        contentBase64: json['contentBase64'] as String,
        lockDays: json['lockDays'] == null
            ? null
            : (json['lockDays'] as num).toInt(),
        recordClass: json['recordClass'] == null
            ? null
            : decodeEnum(
                json['recordClass'],
                RecordClass.tryParse,
                'RecordClass',
              ),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid StoreDocumentInput: $error', json);
    }
  }

  final String tenantId;

  final UserRef createdBy;

  final String fileName;

  final String contentType;

  final String contentBase64;

  final int? lockDays;

  final RecordClass? recordClass;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'tenantId': tenantId,
    'createdBy': createdBy.toJson(),
    'fileName': fileName,
    'contentType': contentType,
    'contentBase64': contentBase64,
    'lockDays': ?lockDays,
    if (recordClass case final value?) 'recordClass': value.wireCode,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(StoreDocumentInput value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is StoreDocumentInput &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(createdBy, other.createdBy) &&
          contractEquals(fileName, other.fileName) &&
          contractEquals(contentType, other.contentType) &&
          contractEquals(contentBase64, other.contentBase64) &&
          contractEquals(lockDays, other.lockDays) &&
          contractEquals(recordClass, other.recordClass);

  @override
  int get hashCode => contractHash([
    tenantId,
    createdBy,
    fileName,
    contentType,
    contentBase64,
    lockDays,
    recordClass,
  ]);
}

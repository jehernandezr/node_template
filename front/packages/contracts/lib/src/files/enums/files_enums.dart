// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

/// Lifecycle of a file.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum FileStatus {
  pendingUpload('pending_upload'),
  scanning('scanning'),
  ready('ready'),
  rejected('rejected');

  const FileStatus(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static FileStatus? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Why a file was rejected.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum FileRejection {
  mismatch('mismatch'),
  malware('malware');

  const FileRejection(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static FileRejection? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Kind of legal record of a stored document, which sets its lock.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum RecordClass {
  accountingBook('accounting_book'),
  accountingSupport('accounting_support'),
  taxRecord('tax_record'),
  agreementEvidence('agreement_evidence');

  const RecordClass(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static RecordClass? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Public error codes of the `files` contract.
///
/// Only includes codes with `public` audience: internal ones never
/// reach the client. [messageKey] is the message key in the ARB.
enum FilesErrorCode {
  /// The file does not exist in the active tenant.
  fileNotFound(
    'FILES.FILE.NOT_FOUND',
    httpStatus: 404,
    retryable: false,
    messageKey: 'error_files_file_not_found',
  ),

  /// The file has no accepted upload yet, or it was rejected.
  fileNotReady(
    'FILES.FILE.NOT_READY',
    httpStatus: 409,
    retryable: false,
    messageKey: 'error_files_file_not_ready',
  ),

  /// Nothing was uploaded to the upload link yet, or a part of a multipart upload is still missing.
  uploadMissing(
    'FILES.UPLOAD.MISSING',
    httpStatus: 409,
    retryable: false,
    messageKey: 'error_files_upload_missing',
  ),

  /// The uploaded bytes do not have the declared size or media type; the file is rejected.
  uploadMismatch(
    'FILES.UPLOAD.MISMATCH',
    httpStatus: 422,
    retryable: false,
    messageKey: 'error_files_upload_mismatch',
  ),

  /// The malware scan found a threat in the uploaded bytes, or could not check them; the file is rejected.
  uploadMalware(
    'FILES.UPLOAD.MALWARE',
    httpStatus: 422,
    retryable: false,
    messageKey: 'error_files_upload_malware',
  ),

  /// The file is a document under a compliance lock; nobody can delete it before the lock ends.
  fileLocked(
    'FILES.FILE.LOCKED',
    httpStatus: 409,
    retryable: false,
    messageKey: 'error_files_file_locked',
  );

  const FilesErrorCode(
    this.code, {
    required this.httpStatus,
    required this.retryable,
    required this.messageKey,
  });

  /// Exact code sent by the backend, for example `FILES.FILE.NOT_FOUND`.
  final String code;

  /// HTTP status the backend responds with.
  final int httpStatus;

  /// Whether the client may retry the same request.
  final bool retryable;

  /// ARB key of the human-readable message.
  final String messageKey;

  /// Same as [code].
  String get wireCode => code;

  /// Value with [code], or null if this client does not know it.
  static FilesErrorCode? fromCode(String code) {
    for (final value in values) {
      if (value.code == code) return value;
    }
    return null;
  }

  /// Same as [fromCode].
  static FilesErrorCode? tryParse(String code) => fromCode(code);
}

/// Enum `FilesRoute` of the `files` contract.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum FilesRoute {
  createUploadIntent('files.upload-intent.create'),
  completeUpload('files.file.complete'),
  getFile('files.file.get'),
  getDownloadLink('files.file.download-link'),
  deleteFile('files.file.delete');

  const FilesRoute(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static FilesRoute? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Enum `FilesRpc` of the `files` contract.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum FilesRpc {
  tenantMoveSync('files.tenant-move.sync.v1'),
  tenantMoveFinalize('files.tenant-move.finalize.v1'),
  tenantMoveAbort('files.tenant-move.abort.v1'),
  tenantMovePoint('files.tenant-move.point.v1'),
  tenantMoveUnpoint('files.tenant-move.unpoint.v1'),
  tenantMoveReopen('files.tenant-move.reopen.v1'),
  tenantMoveCleanup('files.tenant-move.cleanup.v1'),
  tenantMoveErase('files.tenant-move.erase.v1'),
  tenantDirectoryPlace('files.tenant-directory.place.v1'),
  tenantDirectoryRemove('files.tenant-directory.remove.v1'),
  tenantDirectoryDescribe('files.tenant-directory.describe.v1'),
  scheduledJobsList('files.jobs.list.v1'),
  scheduledJobRuns('files.jobs.runs.v1'),
  scheduledJobRun('files.jobs.run.v1'),
  longJobsList('files.jobs.long-list.v1'),
  longJobCancel('files.jobs.long-cancel.v1'),
  featureFlagsList('files.flags.list.v1'),
  featureFlagPut('files.flags.put.v1'),
  featureFlagRemove('files.flags.remove.v1'),
  eraseUserData('files.user-data.erase.v1'),
  restoreUserData('files.user-data.restore.v1'),
  storeDocument('files.documents.store.v1');

  const FilesRpc(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static FilesRpc? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Enum `FilesEvent` of the `files` contract.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum FilesEvent {
  fileReady('files.file.ready.v1'),
  fileDeleted('files.file.deleted.v1');

  const FilesEvent(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static FilesEvent? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Enum `FilesCommand` of the `files` contract.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum FilesCommand {
  storageObjectCreated('files.storage.object-created.v1');

  const FilesCommand(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static FilesCommand? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Enum `FilesTopic` of the `files` contract.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum FilesTopic {
  events('files-events');

  const FilesTopic(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static FilesTopic? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Enum `FilesQueue` of the `files` contract.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum FilesQueue {
  storage('files-storage');

  const FilesQueue(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static FilesQueue? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import '../../core/core.dart';
import '../../files/schemas/files_schemas.dart';
import '../../files/types/files_types.dart';
import '../../platform/enums/platform_enums.dart';

/// Public HTTP routes of the `files` contract.
abstract final class FilesRoutes {
  /// Registers a file pending its upload and returns a signed link the client uploads the bytes to directly or, above 100 MiB, one link per 16 MiB part.
  ///
  /// `POST /v1/files/upload-intents`
  static const createUploadIntent =
      RouteDescriptor<CreateUploadIntentRequest, UploadIntent>(
        id: 'files.upload-intent.create',
        method: HttpMethod.post,
        path: '/v1/files/upload-intents',
        version: 1,
        pathParams: <String>[],
        requestLocation: RequestLocation.body,
        successStatus: 201,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'PLATFORM.VALIDATION.INVALID_INPUT',
        ],
        requiresAuth: true,
        permissions: <String>['files:write'],
        platformRoles: <String>[],
        encodeRequest: CreateUploadIntentRequest.encode,
        validateRequest: CreateUploadIntentRequestSchema.validate,
        validateResponse: UploadIntentSchema.validateIncoming,
        decodeResponse: UploadIntent.fromJson,
      );

  /// Joins the parts of a multipart upload, checks that the uploaded bytes have the declared size and type, and accepts the file or leaves it scanning for malware; repeating it returns the same file.
  ///
  /// `POST /v1/files/{fileId}/complete`
  static const completeUpload = RouteDescriptor<FileRequest, StoredFileView>(
    id: 'files.file.complete',
    method: HttpMethod.post,
    path: '/v1/files/{fileId}/complete',
    version: 1,
    pathParams: <String>['fileId'],
    requestLocation: RequestLocation.body,
    successStatus: 200,
    errors: <String>[
      'IDENTITY.SESSION.REVOKED',
      'IDENTITY.SESSION.EXPIRED',
      'IDENTITY.TOKEN.REVOKED',
      'IDENTITY.USER.SUSPENDED',
      'IDENTITY.TENANT.SUSPENDED',
      'IDENTITY.TOKEN.STALE_PERMISSIONS',
      'FILES.FILE.NOT_FOUND',
      'FILES.UPLOAD.MISSING',
      'FILES.UPLOAD.MISMATCH',
      'FILES.UPLOAD.MALWARE',
    ],
    requiresAuth: true,
    permissions: <String>['files:write'],
    platformRoles: <String>[],
    encodeRequest: FileRequest.encode,
    validateRequest: FileRequestSchema.validate,
    validateResponse: StoredFileViewSchema.validateIncoming,
    decodeResponse: StoredFileView.fromJson,
  );

  /// Returns the metadata of a file of the active tenant.
  ///
  /// `GET /v1/files/{fileId}`
  static const getFile = RouteDescriptor<FileRequest, StoredFileView>(
    id: 'files.file.get',
    method: HttpMethod.get,
    path: '/v1/files/{fileId}',
    version: 1,
    pathParams: <String>['fileId'],
    requestLocation: RequestLocation.query,
    successStatus: 200,
    errors: <String>[
      'IDENTITY.SESSION.REVOKED',
      'IDENTITY.SESSION.EXPIRED',
      'IDENTITY.TOKEN.REVOKED',
      'IDENTITY.USER.SUSPENDED',
      'IDENTITY.TENANT.SUSPENDED',
      'IDENTITY.TOKEN.STALE_PERMISSIONS',
      'FILES.FILE.NOT_FOUND',
    ],
    requiresAuth: true,
    permissions: <String>['files:read'],
    platformRoles: <String>[],
    encodeRequest: FileRequest.encode,
    validateRequest: FileRequestSchema.validate,
    validateResponse: StoredFileViewSchema.validateIncoming,
    decodeResponse: StoredFileView.fromJson,
  );

  /// Returns a short-lived signed link that downloads the file as an attachment with its name.
  ///
  /// `GET /v1/files/{fileId}/download-link`
  static const getDownloadLink = RouteDescriptor<FileRequest, FileLink>(
    id: 'files.file.download-link',
    method: HttpMethod.get,
    path: '/v1/files/{fileId}/download-link',
    version: 1,
    pathParams: <String>['fileId'],
    requestLocation: RequestLocation.query,
    successStatus: 200,
    errors: <String>[
      'IDENTITY.SESSION.REVOKED',
      'IDENTITY.SESSION.EXPIRED',
      'IDENTITY.TOKEN.REVOKED',
      'IDENTITY.USER.SUSPENDED',
      'IDENTITY.TENANT.SUSPENDED',
      'IDENTITY.TOKEN.STALE_PERMISSIONS',
      'FILES.FILE.NOT_FOUND',
      'FILES.FILE.NOT_READY',
    ],
    requiresAuth: true,
    permissions: <String>['files:read'],
    platformRoles: <String>[],
    encodeRequest: FileRequest.encode,
    validateRequest: FileRequestSchema.validate,
    validateResponse: FileLinkSchema.validateIncoming,
    decodeResponse: FileLink.fromJson,
  );

  /// Deletes a file and its bytes.
  ///
  /// `DELETE /v1/files/{fileId}`
  static const deleteFile = RouteDescriptor<FileRequest, void>(
    id: 'files.file.delete',
    method: HttpMethod.delete,
    path: '/v1/files/{fileId}',
    version: 1,
    pathParams: <String>['fileId'],
    requestLocation: RequestLocation.query,
    successStatus: 204,
    errors: <String>[
      'IDENTITY.SESSION.REVOKED',
      'IDENTITY.SESSION.EXPIRED',
      'IDENTITY.TOKEN.REVOKED',
      'IDENTITY.USER.SUSPENDED',
      'IDENTITY.TENANT.SUSPENDED',
      'IDENTITY.TOKEN.STALE_PERMISSIONS',
      'FILES.FILE.NOT_FOUND',
    ],
    requiresAuth: true,
    permissions: <String>['files:write'],
    platformRoles: <String>[],
    encodeRequest: FileRequest.encode,
    validateRequest: FileRequestSchema.validate,
  );
}

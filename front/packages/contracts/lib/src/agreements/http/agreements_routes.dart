// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import '../../agreements/schemas/agreements_schemas.dart';
import '../../agreements/types/agreements_types.dart';
import '../../core/core.dart';
import '../../platform/enums/platform_enums.dart';
import '../../platform/schemas/platform_schemas.dart';
import '../../platform/types/platform_types.dart';

/// Public HTTP routes of the `agreements` contract.
abstract final class AgreementsRoutes {
  /// Lists the current versions the person and the active tenant have not accepted, each saying whether it already blocks.
  ///
  /// `GET /v1/agreements/pending`
  static const listPending = RouteDescriptor<Empty, PendingAgreements>(
    id: 'agreements.pending.list',
    method: HttpMethod.get,
    path: '/v1/agreements/pending',
    version: 1,
    pathParams: <String>[],
    requestLocation: RequestLocation.query,
    successStatus: 200,
    errors: <String>[
      'IDENTITY.SESSION.REVOKED',
      'IDENTITY.SESSION.EXPIRED',
      'IDENTITY.TOKEN.REVOKED',
      'IDENTITY.USER.SUSPENDED',
      'IDENTITY.TENANT.SUSPENDED',
      'IDENTITY.TOKEN.STALE_PERMISSIONS',
    ],
    requiresAuth: true,
    permissions: <String>[],
    platformRoles: <String>[],
    encodeRequest: Empty.encode,
    validateRequest: EmptySchema.validate,
    validateResponse: PendingAgreementsSchema.validateIncoming,
    decodeResponse: PendingAgreements.fromJson,
  );

  /// Lists the acceptances of the person and of the active tenant, withdrawn ones included.
  ///
  /// `GET /v1/agreements/acceptances`
  static const listAcceptances = RouteDescriptor<Empty, AcceptanceList>(
    id: 'agreements.acceptances.list',
    method: HttpMethod.get,
    path: '/v1/agreements/acceptances',
    version: 1,
    pathParams: <String>[],
    requestLocation: RequestLocation.query,
    successStatus: 200,
    errors: <String>[
      'IDENTITY.SESSION.REVOKED',
      'IDENTITY.SESSION.EXPIRED',
      'IDENTITY.TOKEN.REVOKED',
      'IDENTITY.USER.SUSPENDED',
      'IDENTITY.TENANT.SUSPENDED',
      'IDENTITY.TOKEN.STALE_PERMISSIONS',
    ],
    requiresAuth: true,
    permissions: <String>[],
    platformRoles: <String>[],
    encodeRequest: Empty.encode,
    validateRequest: EmptySchema.validate,
    validateResponse: AcceptanceListSchema.validateIncoming,
    decodeResponse: AcceptanceList.fromJson,
  );

  /// Records that the person accepted the current version of an agreement that binds each person, with the evidence of the request; repeating it returns the same acceptance.
  ///
  /// `POST /v1/agreements/versions/{versionId}/acceptances`
  static const accept = RouteDescriptor<AcceptAgreementRequest, AcceptanceView>(
    id: 'agreements.acceptance.user.create',
    method: HttpMethod.post,
    path: '/v1/agreements/versions/{versionId}/acceptances',
    version: 1,
    pathParams: <String>['versionId'],
    requestLocation: RequestLocation.body,
    successStatus: 201,
    errors: <String>[
      'IDENTITY.SESSION.REVOKED',
      'IDENTITY.SESSION.EXPIRED',
      'IDENTITY.TOKEN.REVOKED',
      'IDENTITY.USER.SUSPENDED',
      'IDENTITY.TENANT.SUSPENDED',
      'IDENTITY.TOKEN.STALE_PERMISSIONS',
      'AGREEMENTS.VERSION.NOT_FOUND',
      'AGREEMENTS.VERSION.NOT_CURRENT',
      'AGREEMENTS.VERSION.HASH_MISMATCH',
      'AGREEMENTS.ACCEPTANCE.NOT_IN_AUDIENCE',
      'AGREEMENTS.ACCEPTANCE.WRONG_SUBJECT',
      'AGREEMENTS.CODE.REQUIRED',
      'AGREEMENTS.CODE.INVALID',
      'AGREEMENTS.SIGNATURE.REQUIRED',
      'AGREEMENTS.SIGNATURE.INVALID',
    ],
    requiresAuth: true,
    permissions: <String>[],
    platformRoles: <String>[],
    encodeRequest: AcceptAgreementRequest.encode,
    validateRequest: AcceptAgreementRequestSchema.validate,
    validateResponse: AcceptanceViewSchema.validateIncoming,
    decodeResponse: AcceptanceView.fromJson,
  );

  /// Records that a member who may sign for the active tenant accepted the current version of an agreement that binds the tenant; repeating it returns the same acceptance.
  ///
  /// `POST /v1/agreements/versions/{versionId}/tenant-acceptances`
  static const acceptForTenant =
      RouteDescriptor<AcceptAgreementRequest, AcceptanceView>(
        id: 'agreements.acceptance.tenant.create',
        method: HttpMethod.post,
        path: '/v1/agreements/versions/{versionId}/tenant-acceptances',
        version: 1,
        pathParams: <String>['versionId'],
        requestLocation: RequestLocation.body,
        successStatus: 201,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'AGREEMENTS.VERSION.NOT_FOUND',
          'AGREEMENTS.VERSION.NOT_CURRENT',
          'AGREEMENTS.VERSION.HASH_MISMATCH',
          'AGREEMENTS.ACCEPTANCE.NOT_IN_AUDIENCE',
          'AGREEMENTS.ACCEPTANCE.WRONG_SUBJECT',
          'AGREEMENTS.CODE.REQUIRED',
          'AGREEMENTS.CODE.INVALID',
          'AGREEMENTS.SIGNATURE.REQUIRED',
          'AGREEMENTS.SIGNATURE.INVALID',
        ],
        requiresAuth: true,
        permissions: <String>['agreements:sign'],
        platformRoles: <String>[],
        encodeRequest: AcceptAgreementRequest.encode,
        validateRequest: AcceptAgreementRequestSchema.validate,
        validateResponse: AcceptanceViewSchema.validateIncoming,
        decodeResponse: AcceptanceView.fromJson,
      );

  /// Withdraws the person’s consent to a revocable agreement, with immediate effect.
  ///
  /// `POST /v1/agreements/{agreementId}/revocation`
  static const revoke = RouteDescriptor<RevokeAgreementRequest, AcceptanceView>(
    id: 'agreements.revocation.user.create',
    method: HttpMethod.post,
    path: '/v1/agreements/{agreementId}/revocation',
    version: 1,
    pathParams: <String>['agreementId'],
    requestLocation: RequestLocation.body,
    successStatus: 200,
    errors: <String>[
      'IDENTITY.SESSION.REVOKED',
      'IDENTITY.SESSION.EXPIRED',
      'IDENTITY.TOKEN.REVOKED',
      'IDENTITY.USER.SUSPENDED',
      'IDENTITY.TENANT.SUSPENDED',
      'IDENTITY.TOKEN.STALE_PERMISSIONS',
      'AGREEMENTS.AGREEMENT.NOT_FOUND',
      'AGREEMENTS.ACCEPTANCE.WRONG_SUBJECT',
      'AGREEMENTS.ACCEPTANCE.NOT_REVOCABLE',
      'AGREEMENTS.ACCEPTANCE.NOT_ACCEPTED',
    ],
    requiresAuth: true,
    permissions: <String>[],
    platformRoles: <String>[],
    encodeRequest: RevokeAgreementRequest.encode,
    validateRequest: RevokeAgreementRequestSchema.validate,
    validateResponse: AcceptanceViewSchema.validateIncoming,
    decodeResponse: AcceptanceView.fromJson,
  );

  /// Withdraws the active tenant’s consent to a revocable agreement, with immediate effect.
  ///
  /// `POST /v1/agreements/{agreementId}/tenant-revocation`
  static const revokeForTenant =
      RouteDescriptor<RevokeAgreementRequest, AcceptanceView>(
        id: 'agreements.revocation.tenant.create',
        method: HttpMethod.post,
        path: '/v1/agreements/{agreementId}/tenant-revocation',
        version: 1,
        pathParams: <String>['agreementId'],
        requestLocation: RequestLocation.body,
        successStatus: 200,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'AGREEMENTS.AGREEMENT.NOT_FOUND',
          'AGREEMENTS.ACCEPTANCE.WRONG_SUBJECT',
          'AGREEMENTS.ACCEPTANCE.NOT_REVOCABLE',
          'AGREEMENTS.ACCEPTANCE.NOT_ACCEPTED',
        ],
        requiresAuth: true,
        permissions: <String>['agreements:sign'],
        platformRoles: <String>[],
        encodeRequest: RevokeAgreementRequest.encode,
        validateRequest: RevokeAgreementRequestSchema.validate,
        validateResponse: AcceptanceViewSchema.validateIncoming,
        decodeResponse: AcceptanceView.fromJson,
      );

  /// Emails the person a one-time code for the current version of an agreement accepted with a code; each call sends a new code.
  ///
  /// `POST /v1/agreements/versions/{versionId}/codes`
  static const issueCode =
      RouteDescriptor<IssueAcceptanceCodeRequest, AcceptanceCodeView>(
        id: 'agreements.code.create',
        method: HttpMethod.post,
        path: '/v1/agreements/versions/{versionId}/codes',
        version: 1,
        pathParams: <String>['versionId'],
        requestLocation: RequestLocation.body,
        successStatus: 201,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'AGREEMENTS.VERSION.NOT_FOUND',
          'AGREEMENTS.VERSION.NOT_CURRENT',
          'AGREEMENTS.ACCEPTANCE.NOT_IN_AUDIENCE',
          'AGREEMENTS.CODE.NOT_NEEDED',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>[],
        encodeRequest: IssueAcceptanceCodeRequest.encode,
        validateRequest: IssueAcceptanceCodeRequestSchema.validate,
        validateResponse: AcceptanceCodeViewSchema.validateIncoming,
        decodeResponse: AcceptanceCodeView.fromJson,
      );
}

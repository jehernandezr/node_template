// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import '../../core/core.dart';
import '../../platform/enums/platform_enums.dart';
import '../../sagas/schemas/sagas_schemas.dart';
import '../../sagas/types/sagas_types.dart';

/// Public HTTP routes of the `sagas` contract.
abstract final class SagasRoutes {
  /// Returns the status of a saga the user requested, such as the onboarding of their tenant or the deletion of their account.
  ///
  /// `GET /v1/sagas/{sagaId}`
  static const getSaga = RouteDescriptor<GetSagaRequest, SagaSummary>(
    id: 'sagas.sagas.get',
    method: HttpMethod.get,
    path: '/v1/sagas/{sagaId}',
    version: 1,
    pathParams: <String>['sagaId'],
    requestLocation: RequestLocation.query,
    successStatus: 200,
    errors: <String>[
      'IDENTITY.SESSION.REVOKED',
      'IDENTITY.SESSION.EXPIRED',
      'IDENTITY.TOKEN.REVOKED',
      'IDENTITY.USER.SUSPENDED',
      'IDENTITY.TENANT.SUSPENDED',
      'IDENTITY.TOKEN.STALE_PERMISSIONS',
      'PLATFORM.RESOURCE.NOT_FOUND',
    ],
    requiresAuth: true,
    permissions: <String>[],
    platformRoles: <String>[],
    encodeRequest: GetSagaRequest.encode,
    validateRequest: GetSagaRequestSchema.validate,
    validateResponse: SagaSummarySchema.validateIncoming,
    decodeResponse: SagaSummary.fromJson,
  );
}

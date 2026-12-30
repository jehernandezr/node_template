// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import '../../agreements/schemas/agreements_schemas.dart';
import '../../agreements/types/agreements_types.dart';
import '../../backoffice_api/schemas/backoffice_api_schemas.dart';
import '../../backoffice_api/types/backoffice_api_types.dart';
import '../../billing/schemas/billing_schemas.dart';
import '../../billing/types/billing_types.dart';
import '../../core/core.dart';
import '../../identity/schemas/identity_schemas.dart';
import '../../identity/types/identity_types.dart';
import '../../platform/enums/platform_enums.dart';
import '../../platform/schemas/platform_schemas.dart';
import '../../platform/types/platform_types.dart';
import '../../sagas/schemas/sagas_schemas.dart';
import '../../sagas/types/sagas_types.dart';

/// Public HTTP routes of the `backoffice-api` contract.
abstract final class BackofficeApiRoutes {
  /// Pages the companies of the region for the backoffice.
  ///
  /// `GET /v1/companies`
  static const listCompanies =
      RouteDescriptor<ListCompaniesRequest, CompanyPage>(
        id: 'backoffice-api.company.list',
        method: HttpMethod.get,
        path: '/v1/companies',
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
          'PLATFORM.AUTH.FORBIDDEN',
          'PLATFORM.DEPENDENCY.UNAVAILABLE',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>[
          'super_admin',
          'support',
          'finance',
          'read_only',
        ],
        encodeRequest: ListCompaniesRequest.encode,
        validateRequest: ListCompaniesRequestSchema.validate,
        validateResponse: CompanyPageSchema.validateIncoming,
        decodeResponse: CompanyPage.fromJson,
      );

  /// Reads the placement, unfinished sagas and billing of a company for the backoffice.
  ///
  /// `GET /v1/companies/{tenantId}`
  static const getCompanyConsole =
      RouteDescriptor<GetCompanyConsoleRequest, CompanyConsole>(
        id: 'backoffice-api.company.get',
        method: HttpMethod.get,
        path: '/v1/companies/{tenantId}',
        version: 1,
        pathParams: <String>['tenantId'],
        requestLocation: RequestLocation.query,
        successStatus: 200,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'PLATFORM.AUTH.FORBIDDEN',
          'PLATFORM.RESOURCE.NOT_FOUND',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>[
          'super_admin',
          'support',
          'finance',
          'read_only',
        ],
        encodeRequest: GetCompanyConsoleRequest.encode,
        validateRequest: GetCompanyConsoleRequestSchema.validate,
        validateResponse: CompanyConsoleSchema.validateIncoming,
        decodeResponse: CompanyConsole.fromJson,
      );

  /// Suspends a company with a reason for the audit log.
  ///
  /// `POST /v1/companies/{tenantId}/suspend`
  static const suspendCompany =
      RouteDescriptor<ChangeCompanyStatusRequest, CompanyStatus>(
        id: 'backoffice-api.company.suspend',
        method: HttpMethod.post,
        path: '/v1/companies/{tenantId}/suspend',
        version: 1,
        pathParams: <String>['tenantId'],
        requestLocation: RequestLocation.body,
        successStatus: 200,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'PLATFORM.AUTH.FORBIDDEN',
          'PLATFORM.RESOURCE.NOT_FOUND',
          'PLATFORM.DEPENDENCY.UNAVAILABLE',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>['super_admin', 'support'],
        encodeRequest: ChangeCompanyStatusRequest.encode,
        validateRequest: ChangeCompanyStatusRequestSchema.validate,
        validateResponse: CompanyStatusSchema.validateIncoming,
        decodeResponse: CompanyStatus.fromJson,
      );

  /// Reactivates a suspended company with a reason for the audit log.
  ///
  /// `POST /v1/companies/{tenantId}/reactivate`
  static const reactivateCompany =
      RouteDescriptor<ChangeCompanyStatusRequest, CompanyStatus>(
        id: 'backoffice-api.company.reactivate',
        method: HttpMethod.post,
        path: '/v1/companies/{tenantId}/reactivate',
        version: 1,
        pathParams: <String>['tenantId'],
        requestLocation: RequestLocation.body,
        successStatus: 200,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'PLATFORM.AUTH.FORBIDDEN',
          'PLATFORM.RESOURCE.NOT_FOUND',
          'PLATFORM.DEPENDENCY.UNAVAILABLE',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>['super_admin', 'support'],
        encodeRequest: ChangeCompanyStatusRequest.encode,
        validateRequest: ChangeCompanyStatusRequestSchema.validate,
        validateResponse: CompanyStatusSchema.validateIncoming,
        decodeResponse: CompanyStatus.fromJson,
      );

  /// Retries, compensates or resolves a stopped saga of a company with a reason.
  ///
  /// `POST /v1/companies/{tenantId}/sagas/{sagaId}/intervene`
  static const interveneCompanySaga =
      RouteDescriptor<InterveneCompanySagaRequest, SagaInterventionResult>(
        id: 'backoffice-api.company.saga.intervene',
        method: HttpMethod.post,
        path: '/v1/companies/{tenantId}/sagas/{sagaId}/intervene',
        version: 1,
        pathParams: <String>['tenantId', 'sagaId'],
        requestLocation: RequestLocation.body,
        successStatus: 200,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'PLATFORM.AUTH.FORBIDDEN',
          'PLATFORM.RESOURCE.NOT_FOUND',
          'PLATFORM.DEPENDENCY.UNAVAILABLE',
          'PLATFORM.CONFLICT.VERSION_MISMATCH',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>['super_admin', 'support'],
        encodeRequest: InterveneCompanySagaRequest.encode,
        validateRequest: InterveneCompanySagaRequestSchema.validate,
        validateResponse: SagaInterventionResultSchema.validateIncoming,
        decodeResponse: SagaInterventionResult.fromJson,
      );

  /// Moves a company to another shard group with a reason for the move log.
  ///
  /// `POST /v1/companies/{tenantId}/move`
  static const moveCompany =
      RouteDescriptor<MoveCompanyRequest, TenantMoveLaunch>(
        id: 'backoffice-api.company.move',
        method: HttpMethod.post,
        path: '/v1/companies/{tenantId}/move',
        version: 1,
        pathParams: <String>['tenantId'],
        requestLocation: RequestLocation.body,
        successStatus: 200,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'PLATFORM.AUTH.FORBIDDEN',
          'PLATFORM.RESOURCE.NOT_FOUND',
          'PLATFORM.DEPENDENCY.UNAVAILABLE',
          'PLATFORM.CONFLICT.VERSION_MISMATCH',
          'PLATFORM.VALIDATION.INVALID_INPUT',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>['super_admin'],
        encodeRequest: MoveCompanyRequest.encode,
        validateRequest: MoveCompanyRequestSchema.validate,
        validateResponse: TenantMoveLaunchSchema.validateIncoming,
        decodeResponse: TenantMoveLaunch.fromJson,
      );

  /// Closes a suspended company for good with a reason.
  ///
  /// `POST /v1/companies/{tenantId}/delete`
  static const deleteCompany =
      RouteDescriptor<DeleteCompanyRequest, TenantDeletionLaunch>(
        id: 'backoffice-api.company.delete',
        method: HttpMethod.post,
        path: '/v1/companies/{tenantId}/delete',
        version: 1,
        pathParams: <String>['tenantId'],
        requestLocation: RequestLocation.body,
        successStatus: 200,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'PLATFORM.AUTH.FORBIDDEN',
          'PLATFORM.RESOURCE.NOT_FOUND',
          'PLATFORM.DEPENDENCY.UNAVAILABLE',
          'IDENTITY.MFA.STEP_UP_REQUIRED',
          'PLATFORM.CONFLICT.VERSION_MISMATCH',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>['super_admin'],
        mfaMaxAgeMinutes: 10,
        encodeRequest: DeleteCompanyRequest.encode,
        validateRequest: DeleteCompanyRequestSchema.validate,
        validateResponse: TenantDeletionLaunchSchema.validateIncoming,
        decodeResponse: TenantDeletionLaunch.fromJson,
      );

  /// Lists the shard groups a company can move to.
  ///
  /// `GET /v1/companies/{tenantId}/move-targets`
  static const listCompanyMoveTargets =
      RouteDescriptor<ListCompanyMoveTargetsRequest, TenantMoveTargetList>(
        id: 'backoffice-api.company.move-targets.list',
        method: HttpMethod.get,
        path: '/v1/companies/{tenantId}/move-targets',
        version: 1,
        pathParams: <String>['tenantId'],
        requestLocation: RequestLocation.query,
        successStatus: 200,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'PLATFORM.AUTH.FORBIDDEN',
          'PLATFORM.DEPENDENCY.UNAVAILABLE',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>['super_admin'],
        encodeRequest: ListCompanyMoveTargetsRequest.encode,
        validateRequest: ListCompanyMoveTargetsRequestSchema.validate,
        validateResponse: TenantMoveTargetListSchema.validateIncoming,
        decodeResponse: TenantMoveTargetList.fromJson,
      );

  /// Revokes every session of a member of a company as compromised.
  ///
  /// `POST /v1/companies/{tenantId}/members/{userId}/sessions/revoke`
  static const revokeMemberSessions =
      RouteDescriptor<RevokeMemberSessionsRequest, RevokedSessions>(
        id: 'backoffice-api.company.member.sessions.revoke',
        method: HttpMethod.post,
        path: '/v1/companies/{tenantId}/members/{userId}/sessions/revoke',
        version: 1,
        pathParams: <String>['tenantId', 'userId'],
        requestLocation: RequestLocation.body,
        successStatus: 200,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'PLATFORM.AUTH.FORBIDDEN',
          'PLATFORM.RESOURCE.NOT_FOUND',
          'PLATFORM.DEPENDENCY.UNAVAILABLE',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>['super_admin', 'support'],
        encodeRequest: RevokeMemberSessionsRequest.encode,
        validateRequest: RevokeMemberSessionsRequestSchema.validate,
        validateResponse: RevokedSessionsSchema.validateIncoming,
        decodeResponse: RevokedSessions.fromJson,
      );

  /// Lists the scheduled jobs of every service with their latest run.
  ///
  /// `GET /v1/jobs`
  static const listScheduledJobs =
      RouteDescriptor<Empty, ScheduledJobsOverview>(
        id: 'backoffice-api.job.list',
        method: HttpMethod.get,
        path: '/v1/jobs',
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
          'PLATFORM.AUTH.FORBIDDEN',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>[
          'super_admin',
          'support',
          'finance',
          'read_only',
        ],
        encodeRequest: Empty.encode,
        validateRequest: EmptySchema.validate,
        validateResponse: ScheduledJobsOverviewSchema.validateIncoming,
        decodeResponse: ScheduledJobsOverview.fromJson,
      );

  /// Reads the latest runs of a scheduled job of a service.
  ///
  /// `GET /v1/jobs/{service}/{job}/runs`
  static const listScheduledJobRuns =
      RouteDescriptor<ServiceJobRequest, ScheduledJobRuns>(
        id: 'backoffice-api.job.runs.list',
        method: HttpMethod.get,
        path: '/v1/jobs/{service}/{job}/runs',
        version: 1,
        pathParams: <String>['service', 'job'],
        requestLocation: RequestLocation.query,
        successStatus: 200,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'PLATFORM.AUTH.FORBIDDEN',
          'PLATFORM.RESOURCE.NOT_FOUND',
          'PLATFORM.DEPENDENCY.UNAVAILABLE',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>[
          'super_admin',
          'support',
          'finance',
          'read_only',
        ],
        encodeRequest: ServiceJobRequest.encode,
        validateRequest: ServiceJobRequestSchema.validate,
        validateResponse: ScheduledJobRunsSchema.validateIncoming,
        decodeResponse: ScheduledJobRuns.fromJson,
      );

  /// Starts a manual run of a scheduled job of a service.
  ///
  /// `POST /v1/jobs/{service}/{job}/run`
  static const runScheduledJob =
      RouteDescriptor<RunServiceJobRequest, ScheduledJobManualRun>(
        id: 'backoffice-api.job.run',
        method: HttpMethod.post,
        path: '/v1/jobs/{service}/{job}/run',
        version: 1,
        pathParams: <String>['service', 'job'],
        requestLocation: RequestLocation.body,
        successStatus: 200,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'PLATFORM.AUTH.FORBIDDEN',
          'PLATFORM.RESOURCE.NOT_FOUND',
          'PLATFORM.DEPENDENCY.UNAVAILABLE',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>['super_admin'],
        encodeRequest: RunServiceJobRequest.encode,
        validateRequest: RunServiceJobRequestSchema.validate,
        validateResponse: ScheduledJobManualRunSchema.validateIncoming,
        decodeResponse: ScheduledJobManualRun.fromJson,
      );

  /// Lists the latest long jobs of a service.
  ///
  /// `GET /v1/jobs/{service}/long`
  static const listLongJobs =
      RouteDescriptor<ServiceLongJobsRequest, LongJobList>(
        id: 'backoffice-api.job.long.list',
        method: HttpMethod.get,
        path: '/v1/jobs/{service}/long',
        version: 1,
        pathParams: <String>['service'],
        requestLocation: RequestLocation.query,
        successStatus: 200,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'PLATFORM.AUTH.FORBIDDEN',
          'PLATFORM.RESOURCE.NOT_FOUND',
          'PLATFORM.DEPENDENCY.UNAVAILABLE',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>[
          'super_admin',
          'support',
          'finance',
          'read_only',
        ],
        encodeRequest: ServiceLongJobsRequest.encode,
        validateRequest: ServiceLongJobsRequestSchema.validate,
        validateResponse: LongJobListSchema.validateIncoming,
        decodeResponse: LongJobList.fromJson,
      );

  /// Cancels a long job of a service.
  ///
  /// `POST /v1/jobs/{service}/long/{jobId}/cancel`
  static const cancelLongJob =
      RouteDescriptor<CancelServiceLongJobRequest, LongJobCancellation>(
        id: 'backoffice-api.job.long.cancel',
        method: HttpMethod.post,
        path: '/v1/jobs/{service}/long/{jobId}/cancel',
        version: 1,
        pathParams: <String>['service', 'jobId'],
        requestLocation: RequestLocation.body,
        successStatus: 200,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'PLATFORM.AUTH.FORBIDDEN',
          'PLATFORM.RESOURCE.NOT_FOUND',
          'PLATFORM.DEPENDENCY.UNAVAILABLE',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>['super_admin'],
        encodeRequest: CancelServiceLongJobRequest.encode,
        validateRequest: CancelServiceLongJobRequestSchema.validate,
        validateResponse: LongJobCancellationSchema.validateIncoming,
        decodeResponse: LongJobCancellation.fromJson,
      );

  /// Lists the feature flag rules of a service.
  ///
  /// `GET /v1/flags/{service}`
  static const listServiceFlags =
      RouteDescriptor<ServiceFlagsRequest, ServiceFeatureFlags>(
        id: 'backoffice-api.flag.list',
        method: HttpMethod.get,
        path: '/v1/flags/{service}',
        version: 1,
        pathParams: <String>['service'],
        requestLocation: RequestLocation.query,
        successStatus: 200,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'PLATFORM.AUTH.FORBIDDEN',
          'PLATFORM.RESOURCE.NOT_FOUND',
          'PLATFORM.DEPENDENCY.UNAVAILABLE',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>[
          'super_admin',
          'support',
          'finance',
          'read_only',
        ],
        encodeRequest: ServiceFlagsRequest.encode,
        validateRequest: ServiceFlagsRequestSchema.validate,
        validateResponse: ServiceFeatureFlagsSchema.validateIncoming,
        decodeResponse: ServiceFeatureFlags.fromJson,
      );

  /// Stores the rule of a feature flag of a service.
  ///
  /// `PUT /v1/flags/{service}/{flag}`
  static const putServiceFlag =
      RouteDescriptor<PutServiceFlagRequest, FeatureFlagChangeResult>(
        id: 'backoffice-api.flag.put',
        method: HttpMethod.put,
        path: '/v1/flags/{service}/{flag}',
        version: 1,
        pathParams: <String>['service', 'flag'],
        requestLocation: RequestLocation.body,
        successStatus: 200,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'PLATFORM.AUTH.FORBIDDEN',
          'PLATFORM.RESOURCE.NOT_FOUND',
          'PLATFORM.DEPENDENCY.UNAVAILABLE',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>['super_admin'],
        encodeRequest: PutServiceFlagRequest.encode,
        validateRequest: PutServiceFlagRequestSchema.validate,
        validateResponse: FeatureFlagChangeResultSchema.validateIncoming,
        decodeResponse: FeatureFlagChangeResult.fromJson,
      );

  /// Removes the stored rule of a feature flag of a service.
  ///
  /// `POST /v1/flags/{service}/{flag}/remove`
  static const removeServiceFlag =
      RouteDescriptor<RemoveServiceFlagRequest, FeatureFlagChangeResult>(
        id: 'backoffice-api.flag.remove',
        method: HttpMethod.post,
        path: '/v1/flags/{service}/{flag}/remove',
        version: 1,
        pathParams: <String>['service', 'flag'],
        requestLocation: RequestLocation.body,
        successStatus: 200,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'PLATFORM.AUTH.FORBIDDEN',
          'PLATFORM.RESOURCE.NOT_FOUND',
          'PLATFORM.DEPENDENCY.UNAVAILABLE',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>['super_admin'],
        encodeRequest: RemoveServiceFlagRequest.encode,
        validateRequest: RemoveServiceFlagRequestSchema.validate,
        validateResponse: FeatureFlagChangeResultSchema.validateIncoming,
        decodeResponse: FeatureFlagChangeResult.fromJson,
      );

  /// Lists every agreement with its versions.
  ///
  /// `GET /v1/agreements`
  static const listAgreements = RouteDescriptor<Empty, AgreementList>(
    id: 'backoffice-api.agreement.list',
    method: HttpMethod.get,
    path: '/v1/agreements',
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
      'PLATFORM.AUTH.FORBIDDEN',
      'PLATFORM.DEPENDENCY.UNAVAILABLE',
    ],
    requiresAuth: true,
    permissions: <String>[],
    platformRoles: <String>['super_admin', 'support', 'finance', 'read_only'],
    encodeRequest: Empty.encode,
    validateRequest: EmptySchema.validate,
    validateResponse: AgreementListSchema.validateIncoming,
    decodeResponse: AgreementList.fromJson,
  );

  /// Publishes a version of an agreement.
  ///
  /// `POST /v1/agreements/versions`
  static const publishAgreementVersion =
      RouteDescriptor<PublishAgreementVersionInput, AgreementVersionView>(
        id: 'backoffice-api.agreement.publish',
        method: HttpMethod.post,
        path: '/v1/agreements/versions',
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
          'PLATFORM.AUTH.FORBIDDEN',
          'PLATFORM.DEPENDENCY.UNAVAILABLE',
          'PLATFORM.CONFLICT.VERSION_MISMATCH',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>['super_admin'],
        encodeRequest: PublishAgreementVersionInput.encode,
        validateRequest: PublishAgreementVersionInputSchema.validate,
        validateResponse: AgreementVersionViewSchema.validateIncoming,
        decodeResponse: AgreementVersionView.fromJson,
      );

  /// Lists the open reconciliation exceptions of every service that reconciles.
  ///
  /// `GET /v1/reconciliation`
  static const listReconciliationExceptions =
      RouteDescriptor<Empty, ReconciliationOverview>(
        id: 'backoffice-api.reconciliation.list',
        method: HttpMethod.get,
        path: '/v1/reconciliation',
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
          'PLATFORM.AUTH.FORBIDDEN',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>[
          'super_admin',
          'support',
          'finance',
          'read_only',
        ],
        encodeRequest: Empty.encode,
        validateRequest: EmptySchema.validate,
        validateResponse: ReconciliationOverviewSchema.validateIncoming,
        decodeResponse: ReconciliationOverview.fromJson,
      );

  /// Gives an open reconciliation exception of a service to a person.
  ///
  /// `POST /v1/reconciliation/{service}/exceptions/{exceptionId}/assign`
  static const assignReconciliationException =
      RouteDescriptor<
        AssignReconciliationExceptionRequest,
        ReconciliationExceptionChange
      >(
        id: 'backoffice-api.reconciliation.assign',
        method: HttpMethod.post,
        path: '/v1/reconciliation/{service}/exceptions/{exceptionId}/assign',
        version: 1,
        pathParams: <String>['service', 'exceptionId'],
        requestLocation: RequestLocation.body,
        successStatus: 200,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'PLATFORM.AUTH.FORBIDDEN',
          'PLATFORM.RESOURCE.NOT_FOUND',
          'PLATFORM.DEPENDENCY.UNAVAILABLE',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>['super_admin', 'finance'],
        encodeRequest: AssignReconciliationExceptionRequest.encode,
        validateRequest: AssignReconciliationExceptionRequestSchema.validate,
        validateResponse: ReconciliationExceptionChangeSchema.validateIncoming,
        decodeResponse: ReconciliationExceptionChange.fromJson,
      );

  /// Closes an open reconciliation exception of a service with what explains it.
  ///
  /// `POST /v1/reconciliation/{service}/exceptions/{exceptionId}/resolve`
  static const resolveReconciliationException =
      RouteDescriptor<
        ResolveReconciliationExceptionRequest,
        ReconciliationExceptionChange
      >(
        id: 'backoffice-api.reconciliation.resolve',
        method: HttpMethod.post,
        path: '/v1/reconciliation/{service}/exceptions/{exceptionId}/resolve',
        version: 1,
        pathParams: <String>['service', 'exceptionId'],
        requestLocation: RequestLocation.body,
        successStatus: 200,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'PLATFORM.AUTH.FORBIDDEN',
          'PLATFORM.RESOURCE.NOT_FOUND',
          'PLATFORM.DEPENDENCY.UNAVAILABLE',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>['super_admin', 'finance'],
        encodeRequest: ResolveReconciliationExceptionRequest.encode,
        validateRequest: ResolveReconciliationExceptionRequestSchema.validate,
        validateResponse: ReconciliationExceptionChangeSchema.validateIncoming,
        decodeResponse: ReconciliationExceptionChange.fromJson,
      );

  /// Reconciles the settlement report of a window against the invoices the tenant paid in it.
  ///
  /// `POST /v1/reconciliation/billing/payments`
  static const reconcileBillingPayments =
      RouteDescriptor<ReconcilePaymentsInput, ReconcilePaymentsResult>(
        id: 'backoffice-api.reconciliation.billing-payments',
        method: HttpMethod.post,
        path: '/v1/reconciliation/billing/payments',
        version: 1,
        pathParams: <String>[],
        requestLocation: RequestLocation.body,
        successStatus: 200,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'PLATFORM.AUTH.FORBIDDEN',
          'PLATFORM.VALIDATION.INVALID_INPUT',
          'PLATFORM.DEPENDENCY.UNAVAILABLE',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>['super_admin', 'finance'],
        encodeRequest: ReconcilePaymentsInput.encode,
        validateRequest: ReconcilePaymentsInputSchema.validate,
        validateResponse: ReconcilePaymentsResultSchema.validateIncoming,
        decodeResponse: ReconcilePaymentsResult.fromJson,
      );

  /// Lists the unfinished sagas of every company in the region.
  ///
  /// `GET /v1/sagas`
  static const listRegionSagas = RouteDescriptor<Empty, RegionSagas>(
    id: 'backoffice-api.saga.list',
    method: HttpMethod.get,
    path: '/v1/sagas',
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
      'PLATFORM.AUTH.FORBIDDEN',
      'PLATFORM.DEPENDENCY.UNAVAILABLE',
    ],
    requiresAuth: true,
    permissions: <String>[],
    platformRoles: <String>['super_admin', 'support', 'finance', 'read_only'],
    encodeRequest: Empty.encode,
    validateRequest: EmptySchema.validate,
    validateResponse: RegionSagasSchema.validateIncoming,
    decodeResponse: RegionSagas.fromJson,
  );

  /// Reads a saga with its trace and its steps.
  ///
  /// `GET /v1/sagas/{sagaId}`
  static const getRegionSaga = RouteDescriptor<GetSagaRequest, SagaDetail>(
    id: 'backoffice-api.saga.get',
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
      'PLATFORM.AUTH.FORBIDDEN',
      'PLATFORM.DEPENDENCY.UNAVAILABLE',
      'PLATFORM.RESOURCE.NOT_FOUND',
    ],
    requiresAuth: true,
    permissions: <String>[],
    platformRoles: <String>['super_admin', 'support', 'finance', 'read_only'],
    encodeRequest: GetSagaRequest.encode,
    validateRequest: GetSagaRequestSchema.validate,
    validateResponse: SagaDetailSchema.validateIncoming,
    decodeResponse: SagaDetail.fromJson,
  );

  /// Counts the tenants, the sagas that need a person and the dead-lettered messages of the region.
  ///
  /// `GET /v1/overview`
  static const getOverview = RouteDescriptor<Empty, RegionOverview>(
    id: 'backoffice-api.overview.get',
    method: HttpMethod.get,
    path: '/v1/overview',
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
      'PLATFORM.AUTH.FORBIDDEN',
    ],
    requiresAuth: true,
    permissions: <String>[],
    platformRoles: <String>['super_admin', 'support', 'finance', 'read_only'],
    encodeRequest: Empty.encode,
    validateRequest: EmptySchema.validate,
    validateResponse: RegionOverviewSchema.validateIncoming,
    decodeResponse: RegionOverview.fromJson,
  );

  /// Lists the dead-letter queues with their message counts.
  ///
  /// `GET /v1/dead-letter-queues`
  static const listDeadLetterQueues =
      RouteDescriptor<Empty, DeadLetterQueueList>(
        id: 'backoffice-api.dead-letter.list',
        method: HttpMethod.get,
        path: '/v1/dead-letter-queues',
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
          'PLATFORM.AUTH.FORBIDDEN',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>['super_admin', 'support', 'read_only'],
        encodeRequest: Empty.encode,
        validateRequest: EmptySchema.validate,
        validateResponse: DeadLetterQueueListSchema.validateIncoming,
        decodeResponse: DeadLetterQueueList.fromJson,
      );

  /// Reads the first messages held in a dead-letter queue.
  ///
  /// `GET /v1/dead-letter-queues/{queue}/messages`
  static const listDeadLetteredMessages =
      RouteDescriptor<DeadLetterQueueRequest, DeadLetteredMessages>(
        id: 'backoffice-api.dead-letter.messages.list',
        method: HttpMethod.get,
        path: '/v1/dead-letter-queues/{queue}/messages',
        version: 1,
        pathParams: <String>['queue'],
        requestLocation: RequestLocation.query,
        successStatus: 200,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'PLATFORM.AUTH.FORBIDDEN',
          'PLATFORM.RESOURCE.NOT_FOUND',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>['super_admin', 'support', 'read_only'],
        encodeRequest: DeadLetterQueueRequest.encode,
        validateRequest: DeadLetterQueueRequestSchema.validate,
        validateResponse: DeadLetteredMessagesSchema.validateIncoming,
        decodeResponse: DeadLetteredMessages.fromJson,
      );

  /// Moves the messages of a dead-letter queue back to its source.
  ///
  /// `POST /v1/dead-letter-queues/{queue}/redrive`
  static const redriveDeadLetterQueue =
      RouteDescriptor<RedriveDeadLetterQueueRequest, DeadLetterRedrive>(
        id: 'backoffice-api.dead-letter.redrive',
        method: HttpMethod.post,
        path: '/v1/dead-letter-queues/{queue}/redrive',
        version: 1,
        pathParams: <String>['queue'],
        requestLocation: RequestLocation.body,
        successStatus: 200,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'PLATFORM.AUTH.FORBIDDEN',
          'PLATFORM.RESOURCE.NOT_FOUND',
        ],
        requiresAuth: true,
        permissions: <String>[],
        platformRoles: <String>['super_admin', 'support'],
        encodeRequest: RedriveDeadLetterQueueRequest.encode,
        validateRequest: RedriveDeadLetterQueueRequestSchema.validate,
        validateResponse: DeadLetterRedriveSchema.validateIncoming,
        decodeResponse: DeadLetterRedrive.fromJson,
      );
}

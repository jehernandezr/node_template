import {
  Access,
  defineRoute,
  EmptySchema,
  HttpMethod,
  PlatformErrorCode,
  ReconciliationExceptionChangeSchema,
} from '@contracts/platform';
import {
  ReconcilePaymentsInputSchema,
  ReconcilePaymentsResultSchema,
} from '@contracts/billing';
import { PlatformRole, SessionGuardErrors } from '@contracts/identity';
import { BackofficeApiRoute } from '../enums/identifiers.enum.ts';
import {
  AssignReconciliationExceptionRequestSchema,
  ReconciliationOverviewSchema,
  ResolveReconciliationExceptionRequestSchema,
} from '../schemas/reconciliation.schema.ts';

const WorkingRoles = [PlatformRole.SuperAdmin, PlatformRole.Finance];

const ChangeErrors = [
  ...SessionGuardErrors,
  PlatformErrorCode.AuthForbidden,
  PlatformErrorCode.ResourceNotFound,
  PlatformErrorCode.DependencyUnavailable,
];

/**
 * `GET /v1/reconciliation`: the open reconciliation exceptions of every service that reconciles, oldest first. A
 * service that does not answer is marked unavailable instead of failing the page.
 */
export const ListReconciliationExceptionsRoute = defineRoute({
  id: BackofficeApiRoute.ListReconciliationExceptions,
  method: HttpMethod.Get,
  path: '/v1/reconciliation',
  request: EmptySchema,
  response: ReconciliationOverviewSchema,
  errors: [...SessionGuardErrors, PlatformErrorCode.AuthForbidden],
  access: Access.authenticated({ platformRoles: Object.values(PlatformRole) }),
  description:
    'Lists the open reconciliation exceptions of every service that reconciles.',
});

/**
 * `POST /v1/reconciliation/{service}/exceptions/{exceptionId}/assign`: gives an open exception to a person. The answer
 * is `false` when the exception does not exist or is no longer open. Super admins and finance work exceptions.
 */
export const AssignReconciliationExceptionRoute = defineRoute({
  id: BackofficeApiRoute.AssignReconciliationException,
  method: HttpMethod.Post,
  path: '/v1/reconciliation/{service}/exceptions/{exceptionId}/assign',
  request: AssignReconciliationExceptionRequestSchema,
  response: ReconciliationExceptionChangeSchema,
  errors: ChangeErrors,
  access: Access.authenticated({ platformRoles: WorkingRoles }),
  description:
    'Gives an open reconciliation exception of a service to a person.',
});

/**
 * `POST /v1/reconciliation/{service}/exceptions/{exceptionId}/resolve`: closes an open exception with what explains
 * it, in the name of the operator. The answer is `false` when the exception does not exist or is no longer open.
 */
export const ResolveReconciliationExceptionRoute = defineRoute({
  id: BackofficeApiRoute.ResolveReconciliationException,
  method: HttpMethod.Post,
  path: '/v1/reconciliation/{service}/exceptions/{exceptionId}/resolve',
  request: ResolveReconciliationExceptionRequestSchema,
  response: ReconciliationExceptionChangeSchema,
  errors: ChangeErrors,
  access: Access.authenticated({ platformRoles: WorkingRoles }),
  description:
    'Closes an open reconciliation exception of a service with what explains it.',
});

/**
 * `POST /v1/reconciliation/billing/payments`: reconciles the payment provider's settlement report of a window against
 * the invoices the tenant paid in it. What stays unmatched opens an exception; sending the same report again changes
 * nothing.
 */
export const ReconcileBillingPaymentsRoute = defineRoute({
  id: BackofficeApiRoute.ReconcileBillingPayments,
  method: HttpMethod.Post,
  path: '/v1/reconciliation/billing/payments',
  request: ReconcilePaymentsInputSchema,
  response: ReconcilePaymentsResultSchema,
  errors: [
    ...SessionGuardErrors,
    PlatformErrorCode.AuthForbidden,
    PlatformErrorCode.ValidationInvalidInput,
    PlatformErrorCode.DependencyUnavailable,
  ],
  access: Access.authenticated({ platformRoles: WorkingRoles }),
  description:
    'Reconciles the settlement report of a window against the invoices the tenant paid in it.',
});

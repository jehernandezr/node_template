import { Compensation, defineRpc } from '@contracts/platform';
import {
  AgreementsErrorCode,
  AgreementsRpc,
} from '../enums/identifiers.enum.ts';
import {
  AgreementListSchema,
  AgreementVersionViewSchema,
  CheckPendingInputSchema,
  PendingAgreementsSchema,
  PublishAgreementVersionInputSchema,
} from '../schemas/agreement.schema.ts';
import { EmptySchema } from '@contracts/platform';

/** Appends a version to an agreement, creating the agreement on its first version. The backoffice calls it. */
export const PublishAgreementVersionRpc = defineRpc({
  id: AgreementsRpc.PublishVersion,
  input: PublishAgreementVersionInputSchema,
  output: AgreementVersionViewSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'A published version is immutable evidence: a wrong one is replaced by a later version, never deleted.',
  errors: [
    AgreementsErrorCode.AgreementConflict,
    AgreementsErrorCode.VersionOutOfOrder,
  ],
  timeoutMs: 6_000,
  description:
    'Appends an immutable version to an agreement and creates the agreement on its first version; a repeated call returns the same version.',
});

/** Every agreement with its versions. */
export const ListAgreementsRpc = defineRpc({
  id: AgreementsRpc.ListAgreements,
  input: EmptySchema,
  output: AgreementListSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason: 'It only reads.',
  errors: [],
  timeoutMs: 3_000,
  description: 'Lists every agreement with its versions.',
});

/** The versions a person and their active tenant still have to accept, for a service that guards a route with them. */
export const CheckPendingAgreementsRpc = defineRpc({
  id: AgreementsRpc.CheckPending,
  input: CheckPendingInputSchema,
  output: PendingAgreementsSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason: 'It only reads.',
  errors: [],
  timeoutMs: 3_000,
  description:
    'Lists the current versions the person and the active tenant have not accepted, optionally only of some types.',
});

import { CalendarDateFormat } from './constants/calendar-date.constants.ts';
import { IdentifierFormat } from './constants/identifier.constants.ts';
import { MoneyLimits } from './constants/money.constants.ts';
import { Pagination } from './constants/pagination.constants.ts';
import { TenantDirectoryLimits } from './constants/tenant-directory.constants.ts';
import { TenantMoveLimits } from './constants/tenant-move.constants.ts';
import { ReconciliationLimits } from './constants/reconciliation.constants.ts';
import { ScheduledJobLimits } from './constants/scheduled-jobs.constants.ts';
import { FeatureFlagLimits } from './constants/feature-flags.constants.ts';
import { TenantSagaLimits } from './constants/tenant-sagas.constants.ts';
import { ValidationRules } from './constants/validation.constants.ts';
import { AccessKind } from './enums/access-kind.enum.ts';
import { ErrorAudience } from './enums/error-audience.enum.ts';
import { HttpMethod } from './enums/http-method.enum.ts';
import { MessageKind } from './enums/message-kind.enum.ts';
import { PlatformErrorCode } from './enums/platform-error-code.enum.ts';
import { QueryValueKind } from './enums/query-value-kind.enum.ts';
import { TenantPlacementStatus } from './enums/tenant-placement-status.enum.ts';
import { TenantSagaDirection } from './enums/tenant-saga-direction.enum.ts';
import { TenantSagaStatus } from './enums/tenant-saga-status.enum.ts';
import {
  LongJobState,
  ScheduledJobRunResult,
  ScheduledJobRunStart,
  ScheduledJobScheduleKind,
  ScheduledJobTrigger,
} from './enums/scheduled-job.enum.ts';
import {
  FeatureFlagChange,
  FeatureFlagSource,
} from './enums/feature-flag.enum.ts';
import { platformErrorCatalog } from './errors/platform-error-catalog.ts';
import { defineServiceContract } from './kit/define-service-contract.ts';
import { CalendarDateSchema } from './schemas/calendar-date.schema.ts';
import { EmptySchema } from './schemas/empty.schema.ts';
import { IdSchema } from './schemas/id.schema.ts';
import { TimestampSchema } from './schemas/timestamp.schema.ts';
import {
  CurrencyCodeSchema,
  MoneyAmountSchema,
} from './schemas/money.schema.ts';
import {
  CursorSchema,
  PageLimitSchema,
  PageQuerySchema,
} from './schemas/pagination.schema.ts';
import {
  FieldErrorSchema,
  ProblemDetailsSchema,
} from './schemas/problem-details.schema.ts';
import {
  TenantErasureSchema,
  TenantMoveAckSchema,
  TenantMoveProgressSchema,
  TenantMoveRefSchema,
  TenantMoveReturnSchema,
  TenantMoveTableCheckSchema,
  TenantMoveTableProgressSchema,
  TenantMoveVerificationSchema,
} from './schemas/tenant-move.schema.ts';
import {
  TenantDirectoryAckSchema,
  TenantDirectoryDescriptionSchema,
  TenantDirectoryEntrySchema,
  TenantDirectoryPlacementSchema,
  TenantDirectoryRefSchema,
  TenantShardPlacementSchema,
} from './schemas/tenant-directory.schema.ts';
import {
  TenantSagaSchema,
  TenantSagasSchema,
} from './schemas/tenant-sagas.schema.ts';
import { UserRefSchema } from './schemas/user-ref.schema.ts';
import {
  DeadLetteredMessageSchema,
  DeadLetteredMessagesSchema,
  DeadLetterQueueListSchema,
  DeadLetterQueueSummarySchema,
  DeadLetterRedriveSchema,
} from './schemas/dead-letters.schema.ts';
import {
  LongJobCancellationSchema,
  LongJobListSchema,
  LongJobRefSchema,
  LongJobSchema,
  ScheduledJobListSchema,
  ScheduledJobManualRunSchema,
  ScheduledJobRefSchema,
  ScheduledJobRunSchema,
  ScheduledJobRunsSchema,
  ScheduledJobSchema,
} from './schemas/scheduled-jobs.schema.ts';
import {
  ReconciliationExceptionAssignmentSchema,
  ReconciliationExceptionChangeSchema,
  ReconciliationExceptionListSchema,
  ReconciliationExceptionResolutionSchema,
  ReconciliationExceptionSchema,
} from './schemas/reconciliation.schema.ts';
import {
  ReconciliationExceptionState,
  ReconciliationSide,
} from './enums/reconciliation.enum.ts';
import {
  FeatureFlagChangeResultSchema,
  FeatureFlagListSchema,
  FeatureFlagRefSchema,
  FeatureFlagRuleSchema,
  FeatureFlagSettingSchema,
} from './schemas/feature-flags.schema.ts';

/** Cross-cutting pieces used by every contract and client. */
export const platformContract = defineServiceContract({
  service: 'platform',
  description:
    'Contract kit and cross-cutting pieces: identifiers, pagination, amounts, dates, user references, tenant directory and move, scheduled jobs, reconciliation exceptions, feature flags, and errors.',
  enums: {
    PlatformErrorCode,
    ErrorAudience,
    HttpMethod,
    AccessKind,
    MessageKind,
    QueryValueKind,
    TenantPlacementStatus,
    TenantSagaStatus,
    TenantSagaDirection,
    ScheduledJobScheduleKind,
    ScheduledJobTrigger,
    ScheduledJobRunResult,
    ScheduledJobRunStart,
    LongJobState,
    ReconciliationSide,
    ReconciliationExceptionState,
    FeatureFlagSource,
    FeatureFlagChange,
  },
  constants: {
    Pagination,
    MoneyLimits,
    IdentifierFormat,
    ValidationRules,
    CalendarDateFormat,
    TenantMoveLimits,
    TenantDirectoryLimits,
    TenantSagaLimits,
    ScheduledJobLimits,
    ReconciliationLimits,
    FeatureFlagLimits,
  },
  schemas: {
    Id: IdSchema,
    Timestamp: TimestampSchema,
    Cursor: CursorSchema,
    PageLimit: PageLimitSchema,
    PageQuery: PageQuerySchema,
    CurrencyCode: CurrencyCodeSchema,
    MoneyAmount: MoneyAmountSchema,
    FieldError: FieldErrorSchema,
    ProblemDetails: ProblemDetailsSchema,
    Empty: EmptySchema,
    CalendarDate: CalendarDateSchema,
    UserRef: UserRefSchema,
    TenantMoveRef: TenantMoveRefSchema,
    TenantMoveReturn: TenantMoveReturnSchema,
    TenantMoveTableProgress: TenantMoveTableProgressSchema,
    TenantMoveProgress: TenantMoveProgressSchema,
    TenantMoveTableCheck: TenantMoveTableCheckSchema,
    TenantMoveVerification: TenantMoveVerificationSchema,
    TenantMoveAck: TenantMoveAckSchema,
    TenantErasure: TenantErasureSchema,
    TenantDirectoryEntry: TenantDirectoryEntrySchema,
    TenantDirectoryRef: TenantDirectoryRefSchema,
    TenantDirectoryAck: TenantDirectoryAckSchema,
    TenantShardPlacement: TenantShardPlacementSchema,
    TenantDirectoryPlacement: TenantDirectoryPlacementSchema,
    TenantDirectoryDescription: TenantDirectoryDescriptionSchema,
    TenantSaga: TenantSagaSchema,
    TenantSagas: TenantSagasSchema,
    DeadLetterQueueSummary: DeadLetterQueueSummarySchema,
    DeadLetterQueueList: DeadLetterQueueListSchema,
    DeadLetteredMessage: DeadLetteredMessageSchema,
    DeadLetteredMessages: DeadLetteredMessagesSchema,
    DeadLetterRedrive: DeadLetterRedriveSchema,
    ScheduledJobRun: ScheduledJobRunSchema,
    ScheduledJob: ScheduledJobSchema,
    ScheduledJobList: ScheduledJobListSchema,
    ScheduledJobRef: ScheduledJobRefSchema,
    ScheduledJobRuns: ScheduledJobRunsSchema,
    ScheduledJobManualRun: ScheduledJobManualRunSchema,
    LongJob: LongJobSchema,
    LongJobList: LongJobListSchema,
    LongJobRef: LongJobRefSchema,
    LongJobCancellation: LongJobCancellationSchema,
    ReconciliationException: ReconciliationExceptionSchema,
    ReconciliationExceptionList: ReconciliationExceptionListSchema,
    ReconciliationExceptionAssignment: ReconciliationExceptionAssignmentSchema,
    ReconciliationExceptionResolution: ReconciliationExceptionResolutionSchema,
    ReconciliationExceptionChange: ReconciliationExceptionChangeSchema,
    FeatureFlagRule: FeatureFlagRuleSchema,
    FeatureFlagSetting: FeatureFlagSettingSchema,
    FeatureFlagList: FeatureFlagListSchema,
    FeatureFlagRef: FeatureFlagRefSchema,
    FeatureFlagChangeResult: FeatureFlagChangeResultSchema,
  },
  errors: { PlatformErrorCode: platformErrorCatalog },
});

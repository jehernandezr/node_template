import { Injectable } from '@nestjs/common';
import {
  backofficeApiContract,
  BackofficeApiScheduledJobRpcs,
  type ServiceScheduledJobs,
} from '@contracts/backoffice-api';
import {
  agreementsContract,
  AgreementsScheduledJobRpcs,
} from '@contracts/agreements';
import { billingContract, BillingScheduledJobRpcs } from '@contracts/billing';
import { filesContract, FilesScheduledJobRpcs } from '@contracts/files';
import {
  identityContract,
  IdentityScheduledJobRpcs,
} from '@contracts/identity';
import {
  notificationsContract,
  NotificationsScheduledJobRpcs,
} from '@contracts/notifications';
import type {
  LongJobCancellation,
  LongJobList,
  ScheduledJobManualRun,
  ScheduledJobRpcs,
  ScheduledJobRuns,
} from '@contracts/platform';
import { reportsContract, ReportsScheduledJobRpcs } from '@contracts/reports';
import { sagasContract, SagasScheduledJobRpcs } from '@contracts/sagas';
import { tasksContract, TasksScheduledJobRpcs } from '@contracts/tasks';
import { InternalClient, PeerUnavailableError } from '@platform/internal-api';
import { IdGenerator } from '@platform/kernel';
import { RpcOutcomeKind } from '@platform/primitives';
import { UnknownServiceError } from '../../../shared/errors/unknown-service.error.ts';
import { ServiceJobs } from '../ports/service-jobs.ts';

/**
 * `ServiceJobs` over the `<service>.jobs.*` calls every service answers from its runtime; those of backoffice-api go
 * through its own process router.
 */
@Injectable()
export class InternalServiceJobs extends ServiceJobs {
  private static readonly SERVICES: ReadonlyMap<string, ScheduledJobRpcs> =
    new Map([
      [identityContract.service, IdentityScheduledJobRpcs],
      [billingContract.service, BillingScheduledJobRpcs],
      [notificationsContract.service, NotificationsScheduledJobRpcs],
      [reportsContract.service, ReportsScheduledJobRpcs],
      [tasksContract.service, TasksScheduledJobRpcs],
      [sagasContract.service, SagasScheduledJobRpcs],
      [filesContract.service, FilesScheduledJobRpcs],
      [agreementsContract.service, AgreementsScheduledJobRpcs],
      [backofficeApiContract.service, BackofficeApiScheduledJobRpcs],
    ]);

  constructor(
    private readonly client: InternalClient,
    private readonly ids: IdGenerator,
  ) {
    super();
  }

  /** {@inheritDoc ServiceJobs.jobs} */
  override jobs(): Promise<ServiceScheduledJobs[]> {
    return Promise.all(
      [...InternalServiceJobs.SERVICES].map(async ([service, rpcs]) => {
        const outcome = await this.client.call(
          rpcs.scheduledJobsList,
          {},
          this.options(),
        );
        return outcome.kind === RpcOutcomeKind.Success
          ? { service, available: true, jobs: outcome.value.jobs }
          : { service, available: false, jobs: [] };
      }),
    );
  }

  /** {@inheritDoc ServiceJobs.runs} */
  override async runs(service: string, job: string): Promise<ScheduledJobRuns> {
    const rpc = this.rpcsOf(service).scheduledJobRuns;
    const outcome = await this.client.call(rpc, { job }, this.options());
    if (outcome.kind !== RpcOutcomeKind.Success) {
      throw new PeerUnavailableError(rpc.id, outcome.kind);
    }
    return outcome.value;
  }

  /** {@inheritDoc ServiceJobs.run} */
  override async run(
    service: string,
    job: string,
  ): Promise<ScheduledJobManualRun> {
    const rpc = this.rpcsOf(service).scheduledJobRun;
    const outcome = await this.client.call(rpc, { job }, this.options());
    if (outcome.kind !== RpcOutcomeKind.Success) {
      throw new PeerUnavailableError(rpc.id, outcome.kind);
    }
    return outcome.value;
  }

  /** {@inheritDoc ServiceJobs.longJobs} */
  override async longJobs(service: string): Promise<LongJobList> {
    const rpc = this.rpcsOf(service).longJobsList;
    const outcome = await this.client.call(rpc, {}, this.options());
    if (outcome.kind !== RpcOutcomeKind.Success) {
      throw new PeerUnavailableError(rpc.id, outcome.kind);
    }
    return outcome.value;
  }

  /** {@inheritDoc ServiceJobs.cancelLongJob} */
  override async cancelLongJob(
    service: string,
    jobId: string,
  ): Promise<LongJobCancellation> {
    const rpc = this.rpcsOf(service).longJobCancel;
    const outcome = await this.client.call(rpc, { jobId }, this.options());
    if (outcome.kind !== RpcOutcomeKind.Success) {
      throw new PeerUnavailableError(rpc.id, outcome.kind);
    }
    return outcome.value;
  }

  private options(): { idempotencyKey: string } {
    return { idempotencyKey: this.ids.next().toString() };
  }

  private rpcsOf(service: string): ScheduledJobRpcs {
    const rpcs = InternalServiceJobs.SERVICES.get(service);
    if (rpcs === undefined) {
      throw new UnknownServiceError(service);
    }
    return rpcs;
  }
}

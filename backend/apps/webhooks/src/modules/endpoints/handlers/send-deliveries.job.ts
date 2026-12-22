import { Injectable } from '@nestjs/common';
import {
  DurationMs,
  JobScheduleKind,
  ScheduledJob,
  type JobSchedule,
} from '@platform/kernel';
import { WebhooksJob } from '../../../shared/enums/webhooks-job.enum.ts';
import { SendDueDeliveriesUseCase } from '../application/send-due-deliveries.use-case.ts';

/** Sends the due deliveries every few seconds, on one replica at a time, so no delivery goes out twice at once. */
@Injectable()
export class SendDeliveriesJob extends ScheduledJob {
  readonly name = WebhooksJob.SendDeliveries;
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: 5 * DurationMs.Second,
  };
  override readonly exclusive = true;

  constructor(private readonly send: SendDueDeliveriesUseCase) {
    super();
  }

  override async run(): Promise<void> {
    await this.send.execute();
  }
}

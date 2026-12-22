import { Injectable } from '@nestjs/common';
import {
  AgreementAcceptedEvent,
  type AgreementAcceptedPayload,
} from '@contracts/agreements';
import { Subscribe } from '@platform/messaging/nest';
import { ArchiveEvidenceUseCase } from '../application/archive-evidence.use-case.ts';

/** `agreements-evidence` queue: agreements' own acceptances, whose evidence PDF it stores in files. */
@Injectable()
export class EvidenceConsumer {
  constructor(private readonly evidence: ArchiveEvidenceUseCase) {}

  /**
   * Archives the evidence of a new acceptance; a failure leaves the message to be delivered again.
   * @param data The acceptance.
   */
  @Subscribe(AgreementAcceptedEvent)
  async onAccepted(data: AgreementAcceptedPayload): Promise<void> {
    await this.evidence.execute(data);
  }
}

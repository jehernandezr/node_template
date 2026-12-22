import { Injectable } from '@nestjs/common';
import type {
  AgreementList,
  AgreementVersionView,
  PublishAgreementVersionInput,
} from '@contracts/agreements';
import { LoggerPort } from '@platform/observability';
import { AgreementsCatalog } from '../ports/agreements-catalog.ts';

/** Reads the agreements and publishes a version on behalf of an operator, who goes to the log. */
@Injectable()
export class AgreementsUseCase {
  constructor(
    private readonly catalog: AgreementsCatalog,
    private readonly logger: LoggerPort,
  ) {}

  /**
   * Every agreement with its versions.
   * @returns The agreements.
   * @throws PeerUnavailableError if agreements does not answer.
   */
  list(): Promise<AgreementList> {
    return this.catalog.list();
  }

  /**
   * Publishes a version and logs who published which version of which agreement.
   * @param input The agreement and its new version.
   * @param operatorId Operator who publishes.
   * @returns The published version.
   * @throws AgreementPublishRefusedError if agreements refuses the version.
   * @throws PeerUnavailableError if agreements does not answer.
   */
  async publish(
    input: PublishAgreementVersionInput,
    operatorId: string,
  ): Promise<AgreementVersionView> {
    const published = await this.catalog.publish(input);
    this.logger.info('An operator published an agreement version', {
      key: input.agreement.key,
      versionId: published.versionId,
      version: published.version,
      change: input.version.change,
      operatorId,
    });
    return published;
  }
}

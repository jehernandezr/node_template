import {
  type AgreementList,
  type AgreementVersionView,
  type PublishAgreementVersionInput,
} from '@contracts/agreements';
import {
  ListAgreementsRoute,
  PublishAgreementVersionRoute,
} from '@contracts/backoffice-api';
import { ActingUser, type Actor } from '@platform/auth';
import { CurrentActor, Endpoint, Input, Resource } from '@platform/http/nest';
import { BackofficeApiResource } from '../../../shared/enums/backoffice-api-resource.enum.ts';
import { AgreementsUseCase } from '../application/agreements.use-case.ts';

/** HTTP routes of the agreements: the catalog, and publishing a version. */
@Resource(BackofficeApiResource.Agreements)
export class AgreementsController {
  constructor(private readonly agreements: AgreementsUseCase) {}

  /**
   * Lists every agreement with its versions.
   * @returns The agreements.
   */
  @Endpoint(ListAgreementsRoute)
  listAgreements(): Promise<AgreementList> {
    return this.agreements.list();
  }

  /**
   * Publishes a version of an agreement on behalf of the operator.
   * @param input The agreement and its new version.
   * @param actor Operator, authenticated with a backoffice token.
   * @returns The published version.
   */
  @Endpoint(PublishAgreementVersionRoute)
  publishAgreementVersion(
    @Input() input: PublishAgreementVersionInput,
    @CurrentActor() actor: Actor | null,
  ): Promise<AgreementVersionView> {
    return this.agreements.publish(input, ActingUser.of(actor).userId);
  }
}

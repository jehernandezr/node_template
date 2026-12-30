import {
  AcceptAgreementRoute,
  AcceptTenantAgreementRoute,
  IssueAcceptanceCodeRoute,
  AgreementSubject,
  ListAcceptancesRoute,
  ListPendingAgreementsRoute,
  RevokeAgreementRoute,
  RevokeTenantAgreementRoute,
  type AcceptAgreementRequest,
  type AcceptanceCodeView,
  type IssueAcceptanceCodeRequest,
  type AcceptanceList,
  type AcceptanceView,
  type PendingAgreements,
  type RevokeAgreementRequest,
} from '@contracts/agreements';
import { ActorGuards, AuthenticationError, type Actor } from '@platform/auth';
import { HttpExchange } from '@platform/http';
import {
  CurrentActor,
  Endpoint,
  Exchange,
  Input,
  Resource,
} from '@platform/http/nest';
import { RequestContextStore } from '@platform/observability';
import { AcceptAgreementUseCase } from '../application/accept-agreement.use-case.ts';
import { IssueAcceptanceCodeUseCase } from '../application/issue-acceptance-code.use-case.ts';
import { ListAcceptancesUseCase } from '../application/list-acceptances.use-case.ts';
import { PendingAgreementsUseCase } from '../application/pending-agreements.use-case.ts';
import { RevokeAgreementUseCase } from '../application/revoke-agreement.use-case.ts';
import type { AgreementSubjectContext } from '../domain/agreement-subject-context.ts';

/** agreements HTTP resources, for the route tag. */
export enum AgreementsResource {
  Agreements = 'agreements',
}

/** The agreements routes of the contract: what a person still has to accept, acceptances and withdrawals. */
@Resource(AgreementsResource.Agreements)
export class AgreementsController {
  constructor(
    private readonly pending: PendingAgreementsUseCase,
    private readonly acceptances: ListAcceptancesUseCase,
    private readonly acceptAgreement: AcceptAgreementUseCase,
    private readonly revokeAgreement: RevokeAgreementUseCase,
    private readonly issueCode: IssueAcceptanceCodeUseCase,
    private readonly context: RequestContextStore,
  ) {}

  /**
   * The versions the person and the active tenant still have to accept.
   * @param actor Signed-in person.
   * @returns The pending versions, blocking first.
   */
  @Endpoint(ListPendingAgreementsRoute)
  listPending(@CurrentActor() actor: Actor | null): Promise<PendingAgreements> {
    return this.pending.execute(AgreementsController.subjectOf(actor));
  }

  /**
   * The acceptances of the person and of the active tenant.
   * @param actor Signed-in person.
   * @returns The acceptances, newest first.
   */
  @Endpoint(ListAcceptancesRoute)
  listAcceptances(
    @CurrentActor() actor: Actor | null,
  ): Promise<AcceptanceList> {
    return this.acceptances.execute(AgreementsController.subjectOf(actor));
  }

  /**
   * The person accepts a version for themselves.
   * @param input Version and the hash of the document shown.
   * @param actor Signed-in person.
   * @param exchange Request, whose client is kept as evidence.
   * @returns The acceptance.
   */
  @Endpoint(AcceptAgreementRoute)
  accept(
    @Input() input: AcceptAgreementRequest,
    @CurrentActor() actor: Actor | null,
    @Exchange() exchange: HttpExchange,
  ): Promise<AcceptanceView> {
    return this.acceptAs(AgreementSubject.User, input, actor, exchange);
  }

  /**
   * A member who may sign for the active tenant accepts a version for it.
   * @param input Version and the hash of the document shown.
   * @param actor Signed-in member.
   * @param exchange Request, whose client is kept as evidence.
   * @returns The acceptance.
   */
  @Endpoint(AcceptTenantAgreementRoute)
  acceptForTenant(
    @Input() input: AcceptAgreementRequest,
    @CurrentActor() actor: Actor | null,
    @Exchange() exchange: HttpExchange,
  ): Promise<AcceptanceView> {
    return this.acceptAs(AgreementSubject.Tenant, input, actor, exchange);
  }

  /**
   * The person withdraws a consent of their own.
   * @param input Agreement.
   * @param actor Signed-in person.
   * @returns The withdrawn acceptance.
   */
  @Endpoint(RevokeAgreementRoute)
  revoke(
    @Input() input: RevokeAgreementRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<AcceptanceView> {
    return this.revokeAgreement.execute({
      subject: AgreementSubject.User,
      context: AgreementsController.subjectOf(actor),
      agreementId: input.agreementId,
    });
  }

  /**
   * A member who may sign for the active tenant withdraws one of its consents.
   * @param input Agreement.
   * @param actor Signed-in member.
   * @returns The withdrawn acceptance.
   */
  @Endpoint(RevokeTenantAgreementRoute)
  revokeForTenant(
    @Input() input: RevokeAgreementRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<AcceptanceView> {
    return this.revokeAgreement.execute({
      subject: AgreementSubject.Tenant,
      context: AgreementsController.subjectOf(actor),
      agreementId: input.agreementId,
    });
  }

  /**
   * Emails the person a code to accept a version that needs one.
   * @param input Version to accept.
   * @param actor Signed-in person.
   * @returns The id of the code and when it expires.
   */
  @Endpoint(IssueAcceptanceCodeRoute)
  issueAcceptanceCode(
    @Input() input: IssueAcceptanceCodeRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<AcceptanceCodeView> {
    return this.issueCode.execute(
      AgreementsController.subjectOf(actor),
      input.versionId,
    );
  }

  private acceptAs(
    subject: AgreementSubject,
    input: AcceptAgreementRequest,
    actor: Actor | null,
    exchange: HttpExchange,
  ): Promise<AcceptanceView> {
    const context = AgreementsController.subjectOf(actor);
    return this.acceptAgreement.execute({
      subject,
      context,
      versionId: input.versionId,
      sha256: input.sha256,
      code: input.code ?? null,
      device: input.device ?? null,
      evidence: {
        ip: exchange.client.ip,
        userAgent: exchange.client.userAgent ?? '',
        deviceId:
          actor !== null && ActorGuards.isUser(actor)
            ? (actor.deviceId ?? null)
            : null,
        traceId: this.context.current()?.traceId ?? null,
        signature: null,
      },
    });
  }

  /** @throws AuthenticationError `PLATFORM.AUTH.UNAUTHENTICATED` unless a person is signed in: a key accepts nothing. */
  private static subjectOf(actor: Actor | null): AgreementSubjectContext {
    if (actor === null || !ActorGuards.isUser(actor)) {
      throw AuthenticationError.unauthenticated(
        'a signed-in person is required',
      );
    }
    return {
      tenantId: actor.tenantId,
      userId: actor.userId,
      homeTenantId: actor.homeTenantId,
      roles: actor.roles,
      region: actor.region,
    };
  }
}

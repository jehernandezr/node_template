import {
  ListServiceFlagsRoute,
  PutServiceFlagRoute,
  RemoveServiceFlagRoute,
  type PutServiceFlagRequest,
  type RemoveServiceFlagRequest,
  type ServiceFeatureFlags,
  type ServiceFlagsRequest,
} from '@contracts/backoffice-api';
import type { FeatureFlagChangeResult } from '@contracts/platform';
import { ActingUser, type Actor } from '@platform/auth';
import { CurrentActor, Endpoint, Input, Resource } from '@platform/http/nest';
import { BackofficeApiResource } from '../../../shared/enums/backoffice-api-resource.enum.ts';
import { FeatureFlagsUseCase } from '../application/feature-flags.use-case.ts';

/** HTTP routes of the feature flags of each service: the rules, and storing or removing one. */
@Resource(BackofficeApiResource.Flags)
export class FeatureFlagsController {
  constructor(private readonly flags: FeatureFlagsUseCase) {}

  /**
   * Lists the rules of a service.
   * @param input Service.
   * @returns Its rules and whether an operator can change them.
   */
  @Endpoint(ListServiceFlagsRoute)
  listServiceFlags(
    @Input() input: ServiceFlagsRequest,
  ): Promise<ServiceFeatureFlags> {
    return this.flags.flags(input.service);
  }

  /**
   * Stores the rule of a flag on behalf of the operator.
   * @param input Service, rule and reason.
   * @param actor Operator, authenticated with a backoffice token.
   * @returns What the service did.
   */
  @Endpoint(PutServiceFlagRoute)
  putServiceFlag(
    @Input() input: PutServiceFlagRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<FeatureFlagChangeResult> {
    return this.flags.put({
      ...input,
      operatorId: ActingUser.of(actor).userId,
    });
  }

  /**
   * Removes the stored rule of a flag on behalf of the operator.
   * @param input Service, flag and reason.
   * @param actor Operator, authenticated with a backoffice token.
   * @returns What the service did.
   */
  @Endpoint(RemoveServiceFlagRoute)
  removeServiceFlag(
    @Input() input: RemoveServiceFlagRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<FeatureFlagChangeResult> {
    return this.flags.remove({
      service: input.service,
      flag: input.flag,
      reason: input.reason,
      operatorId: ActingUser.of(actor).userId,
    });
  }
}

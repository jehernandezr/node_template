import { Injectable } from '@nestjs/common';
import type {
  PutServiceFlagRequest,
  ServiceFeatureFlags,
} from '@contracts/backoffice-api';
import type { FeatureFlagChangeResult } from '@contracts/platform';
import { LoggerPort } from '@platform/observability';
import { ServiceFlags } from '../ports/service-flags.ts';

/** A change of a flag an operator asks for. */
interface OperatorChange {
  readonly operatorId: string;
}

/** The rule an operator stores, with the reason. */
export type FlagPut = PutServiceFlagRequest & OperatorChange;

/** The stored rule an operator removes, with the reason. */
export interface FlagRemoval extends OperatorChange {
  readonly service: string;
  readonly flag: string;
  readonly reason: string;
}

/** Reads the feature flag rules of a service and stores or removes one on behalf of an operator. */
@Injectable()
export class FeatureFlagsUseCase {
  constructor(
    private readonly services: ServiceFlags,
    private readonly logger: LoggerPort,
  ) {}

  /**
   * The rules of a service.
   * @param service Service name.
   * @returns Its rules and whether an operator can change them.
   * @throws UnknownServiceError if the backoffice does not reach the service.
   * @throws PeerUnavailableError if the service does not answer.
   */
  flags(service: string): Promise<ServiceFeatureFlags> {
    return this.services.flags(service);
  }

  /**
   * Stores the rule of a flag and logs the operator, the reason and the rule.
   * @param request Service, rule, operator and reason.
   * @returns What the service did.
   * @throws UnknownServiceError if the backoffice does not reach the service.
   * @throws PeerUnavailableError if the service does not answer.
   */
  async put(request: FlagPut): Promise<FeatureFlagChangeResult> {
    const { service, reason, operatorId, ...rule } = request;
    const result = await this.services.put(service, rule);
    this.logger.info('An operator changed a feature flag', {
      service,
      flag: rule.flag,
      enabled: rule.enabled,
      rolloutPercent: rule.rolloutPercent,
      variant: rule.variant,
      targets:
        rule.users.length +
        rule.tenants.length +
        rule.plans.length +
        rule.groups.length,
      operatorId,
      reason,
      change: result.change,
    });
    return result;
  }

  /**
   * Removes the stored rule of a flag and logs the operator and the reason.
   * @param request Service, flag, operator and reason.
   * @returns What the service did.
   * @throws UnknownServiceError if the backoffice does not reach the service.
   * @throws PeerUnavailableError if the service does not answer.
   */
  async remove(request: FlagRemoval): Promise<FeatureFlagChangeResult> {
    const result = await this.services.remove(request.service, request.flag);
    this.logger.info('An operator removed a feature flag rule', {
      service: request.service,
      flag: request.flag,
      operatorId: request.operatorId,
      reason: request.reason,
      change: result.change,
    });
    return result;
  }
}

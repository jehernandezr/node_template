import {
  CreateEndpointRoute,
  DeleteEndpointRoute,
  EnableEndpointRoute,
  ListDeliveriesRoute,
  ListEndpointsRoute,
  ReplayDeliveryRoute,
  RotateEndpointSecretRoute,
  type CreateEndpointRequest,
  type DeliveryList,
  type DeliveryView,
  type EndpointDeliveryRequest,
  type EndpointList,
  type EndpointRequest,
  type EndpointSecretView,
  type EndpointView,
} from '@contracts/webhooks';
import { ActingMember, type Actor } from '@platform/auth';
import { CurrentActor, Endpoint, Input, Resource } from '@platform/http/nest';
import { ManageEndpointsUseCase } from '../application/manage-endpoints.use-case.ts';

/** webhooks HTTP resources, for the route tag. */
export enum WebhooksResource {
  Endpoints = 'endpoints',
}

/** The endpoint routes of the contract, on the endpoints of the actor's tenant. */
@Resource(WebhooksResource.Endpoints)
export class EndpointsController {
  constructor(private readonly endpoints: ManageEndpointsUseCase) {}

  /**
   * The endpoints of the actor's tenant.
   * @param actor Signed-in member or key.
   * @returns The endpoints, without their secrets.
   */
  @Endpoint(ListEndpointsRoute)
  list(@CurrentActor() actor: Actor | null): Promise<EndpointList> {
    return this.endpoints.list(ActingMember.of(actor).tenantId);
  }

  /**
   * Registers an endpoint in the actor's tenant.
   * @param input Address, events and description.
   * @param actor Signed-in member or key.
   * @returns The endpoint and its secret, shown only now.
   */
  @Endpoint(CreateEndpointRoute)
  create(
    @Input() input: CreateEndpointRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<EndpointSecretView> {
    return this.endpoints.create(ActingMember.of(actor).tenantId, input);
  }

  /**
   * Removes an endpoint of the actor's tenant.
   * @param input Endpoint.
   * @param actor Signed-in member or key.
   */
  @Endpoint(DeleteEndpointRoute)
  remove(
    @Input() input: EndpointRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<void> {
    return this.endpoints.remove(
      ActingMember.of(actor).tenantId,
      input.endpointId,
    );
  }

  /**
   * Issues a new signing secret for an endpoint of the actor's tenant.
   * @param input Endpoint.
   * @param actor Signed-in member or key.
   * @returns The endpoint and its new secret, shown only now.
   */
  @Endpoint(RotateEndpointSecretRoute)
  rotateSecret(
    @Input() input: EndpointRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<EndpointSecretView> {
    return this.endpoints.rotateSecret(
      ActingMember.of(actor).tenantId,
      input.endpointId,
    );
  }

  /**
   * Enables an endpoint of the actor's tenant again.
   * @param input Endpoint.
   * @param actor Signed-in member or key.
   * @returns The endpoint.
   */
  @Endpoint(EnableEndpointRoute)
  enable(
    @Input() input: EndpointRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<EndpointView> {
    return this.endpoints.enable(
      ActingMember.of(actor).tenantId,
      input.endpointId,
    );
  }

  /**
   * The latest deliveries of an endpoint of the actor's tenant.
   * @param input Endpoint.
   * @param actor Signed-in member or key.
   * @returns The deliveries, newest first.
   */
  @Endpoint(ListDeliveriesRoute)
  deliveries(
    @Input() input: EndpointRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<DeliveryList> {
    return this.endpoints.deliveriesOf(
      ActingMember.of(actor).tenantId,
      input.endpointId,
    );
  }

  /**
   * Sends a failed delivery of an endpoint of the actor's tenant again.
   * @param input Endpoint and delivery.
   * @param actor Signed-in member or key.
   * @returns The delivery, pending again.
   */
  @Endpoint(ReplayDeliveryRoute)
  replay(
    @Input() input: EndpointDeliveryRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<DeliveryView> {
    return this.endpoints.replay(
      ActingMember.of(actor).tenantId,
      input.endpointId,
      input.deliveryId,
    );
  }
}

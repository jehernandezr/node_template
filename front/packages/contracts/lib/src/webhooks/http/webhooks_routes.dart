// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import '../../core/core.dart';
import '../../platform/enums/platform_enums.dart';
import '../../platform/schemas/platform_schemas.dart';
import '../../platform/types/platform_types.dart';
import '../../webhooks/schemas/webhooks_schemas.dart';
import '../../webhooks/types/webhooks_types.dart';

/// Public HTTP routes of the `webhooks` contract.
abstract final class WebhooksRoutes {
  /// Lists the endpoints of the tenant, without their secrets.
  ///
  /// `GET /v1/webhooks/endpoints`
  static const listEndpoints = RouteDescriptor<Empty, EndpointList>(
    id: 'webhooks.endpoints.list',
    method: HttpMethod.get,
    path: '/v1/webhooks/endpoints',
    version: 1,
    pathParams: <String>[],
    requestLocation: RequestLocation.query,
    successStatus: 200,
    errors: <String>[
      'IDENTITY.SESSION.REVOKED',
      'IDENTITY.SESSION.EXPIRED',
      'IDENTITY.TOKEN.REVOKED',
      'IDENTITY.USER.SUSPENDED',
      'IDENTITY.TENANT.SUSPENDED',
      'IDENTITY.TOKEN.STALE_PERMISSIONS',
      'PLATFORM.ACCESS.FEATURE_NOT_INCLUDED',
    ],
    requiresAuth: true,
    permissions: <String>['webhooks:manage'],
    platformRoles: <String>[],
    features: <String>['webhooks'],
    encodeRequest: Empty.encode,
    validateRequest: EmptySchema.validate,
    validateResponse: EndpointListSchema.validateIncoming,
    decodeResponse: EndpointList.fromJson,
  );

  /// Registers an HTTPS endpoint of the public internet for some events and returns its signing secret, shown only now.
  ///
  /// `POST /v1/webhooks/endpoints`
  static const createEndpoint =
      RouteDescriptor<CreateEndpointRequest, EndpointSecretView>(
        id: 'webhooks.endpoint.create',
        method: HttpMethod.post,
        path: '/v1/webhooks/endpoints',
        version: 1,
        pathParams: <String>[],
        requestLocation: RequestLocation.body,
        successStatus: 201,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'PLATFORM.ACCESS.FEATURE_NOT_INCLUDED',
          'WEBHOOKS.ENDPOINT.URL_NOT_ALLOWED',
          'WEBHOOKS.ENDPOINT.LIMIT_REACHED',
        ],
        requiresAuth: true,
        permissions: <String>['webhooks:manage'],
        platformRoles: <String>[],
        features: <String>['webhooks'],
        encodeRequest: CreateEndpointRequest.encode,
        validateRequest: CreateEndpointRequestSchema.validate,
        validateResponse: EndpointSecretViewSchema.validateIncoming,
        decodeResponse: EndpointSecretView.fromJson,
      );

  /// Removes an endpoint; it receives nothing more.
  ///
  /// `DELETE /v1/webhooks/endpoints/{endpointId}`
  static const deleteEndpoint = RouteDescriptor<EndpointRequest, void>(
    id: 'webhooks.endpoint.delete',
    method: HttpMethod.delete,
    path: '/v1/webhooks/endpoints/{endpointId}',
    version: 1,
    pathParams: <String>['endpointId'],
    requestLocation: RequestLocation.query,
    successStatus: 204,
    errors: <String>[
      'IDENTITY.SESSION.REVOKED',
      'IDENTITY.SESSION.EXPIRED',
      'IDENTITY.TOKEN.REVOKED',
      'IDENTITY.USER.SUSPENDED',
      'IDENTITY.TENANT.SUSPENDED',
      'IDENTITY.TOKEN.STALE_PERMISSIONS',
      'PLATFORM.ACCESS.FEATURE_NOT_INCLUDED',
      'WEBHOOKS.ENDPOINT.NOT_FOUND',
    ],
    requiresAuth: true,
    permissions: <String>['webhooks:manage'],
    platformRoles: <String>[],
    features: <String>['webhooks'],
    encodeRequest: EndpointRequest.encode,
    validateRequest: EndpointRequestSchema.validate,
  );

  /// Issues a new signing secret, shown only now; deliveries carry a signature with the previous one too for a day.
  ///
  /// `POST /v1/webhooks/endpoints/{endpointId}/secret`
  static const rotateSecret =
      RouteDescriptor<EndpointRequest, EndpointSecretView>(
        id: 'webhooks.endpoint.secret.rotate',
        method: HttpMethod.post,
        path: '/v1/webhooks/endpoints/{endpointId}/secret',
        version: 1,
        pathParams: <String>['endpointId'],
        requestLocation: RequestLocation.body,
        successStatus: 200,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'PLATFORM.ACCESS.FEATURE_NOT_INCLUDED',
          'WEBHOOKS.ENDPOINT.NOT_FOUND',
        ],
        requiresAuth: true,
        permissions: <String>['webhooks:manage'],
        platformRoles: <String>[],
        features: <String>['webhooks'],
        encodeRequest: EndpointRequest.encode,
        validateRequest: EndpointRequestSchema.validate,
        validateResponse: EndpointSecretViewSchema.validateIncoming,
        decodeResponse: EndpointSecretView.fromJson,
      );

  /// Enables an endpoint that was disabled after repeated failed deliveries.
  ///
  /// `POST /v1/webhooks/endpoints/{endpointId}/enable`
  static const enableEndpoint = RouteDescriptor<EndpointRequest, EndpointView>(
    id: 'webhooks.endpoint.enable',
    method: HttpMethod.post,
    path: '/v1/webhooks/endpoints/{endpointId}/enable',
    version: 1,
    pathParams: <String>['endpointId'],
    requestLocation: RequestLocation.body,
    successStatus: 200,
    errors: <String>[
      'IDENTITY.SESSION.REVOKED',
      'IDENTITY.SESSION.EXPIRED',
      'IDENTITY.TOKEN.REVOKED',
      'IDENTITY.USER.SUSPENDED',
      'IDENTITY.TENANT.SUSPENDED',
      'IDENTITY.TOKEN.STALE_PERMISSIONS',
      'PLATFORM.ACCESS.FEATURE_NOT_INCLUDED',
      'WEBHOOKS.ENDPOINT.NOT_FOUND',
    ],
    requiresAuth: true,
    permissions: <String>['webhooks:manage'],
    platformRoles: <String>[],
    features: <String>['webhooks'],
    encodeRequest: EndpointRequest.encode,
    validateRequest: EndpointRequestSchema.validate,
    validateResponse: EndpointViewSchema.validateIncoming,
    decodeResponse: EndpointView.fromJson,
  );

  /// Lists the latest deliveries of an endpoint, newest first, with their attempts and the last answer.
  ///
  /// `GET /v1/webhooks/endpoints/{endpointId}/deliveries`
  static const listDeliveries = RouteDescriptor<EndpointRequest, DeliveryList>(
    id: 'webhooks.endpoint.deliveries.list',
    method: HttpMethod.get,
    path: '/v1/webhooks/endpoints/{endpointId}/deliveries',
    version: 1,
    pathParams: <String>['endpointId'],
    requestLocation: RequestLocation.query,
    successStatus: 200,
    errors: <String>[
      'IDENTITY.SESSION.REVOKED',
      'IDENTITY.SESSION.EXPIRED',
      'IDENTITY.TOKEN.REVOKED',
      'IDENTITY.USER.SUSPENDED',
      'IDENTITY.TENANT.SUSPENDED',
      'IDENTITY.TOKEN.STALE_PERMISSIONS',
      'PLATFORM.ACCESS.FEATURE_NOT_INCLUDED',
      'WEBHOOKS.ENDPOINT.NOT_FOUND',
    ],
    requiresAuth: true,
    permissions: <String>['webhooks:manage'],
    platformRoles: <String>[],
    features: <String>['webhooks'],
    encodeRequest: EndpointRequest.encode,
    validateRequest: EndpointRequestSchema.validate,
    validateResponse: DeliveryListSchema.validateIncoming,
    decodeResponse: DeliveryList.fromJson,
  );

  /// Sends a failed delivery again from its first attempt, with the same `webhook-id` and body, so the endpoint can tell it apart from a new event.
  ///
  /// `POST /v1/webhooks/endpoints/{endpointId}/deliveries/{deliveryId}/replay`
  static const replayDelivery =
      RouteDescriptor<EndpointDeliveryRequest, DeliveryView>(
        id: 'webhooks.endpoint.delivery.replay',
        method: HttpMethod.post,
        path: '/v1/webhooks/endpoints/{endpointId}/deliveries/{deliveryId}/replay',
        version: 1,
        pathParams: <String>['endpointId', 'deliveryId'],
        requestLocation: RequestLocation.body,
        successStatus: 200,
        errors: <String>[
          'IDENTITY.SESSION.REVOKED',
          'IDENTITY.SESSION.EXPIRED',
          'IDENTITY.TOKEN.REVOKED',
          'IDENTITY.USER.SUSPENDED',
          'IDENTITY.TENANT.SUSPENDED',
          'IDENTITY.TOKEN.STALE_PERMISSIONS',
          'PLATFORM.ACCESS.FEATURE_NOT_INCLUDED',
          'WEBHOOKS.ENDPOINT.NOT_FOUND',
          'WEBHOOKS.ENDPOINT.DISABLED',
          'WEBHOOKS.DELIVERY.NOT_FOUND',
          'WEBHOOKS.DELIVERY.NOT_FAILED',
        ],
        requiresAuth: true,
        permissions: <String>['webhooks:manage'],
        platformRoles: <String>[],
        features: <String>['webhooks'],
        encodeRequest: EndpointDeliveryRequest.encode,
        validateRequest: EndpointDeliveryRequestSchema.validate,
        validateResponse: DeliveryViewSchema.validateIncoming,
        decodeResponse: DeliveryView.fromJson,
      );
}

// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import 'package:meta/meta.dart';

import '../../core/core.dart';
import '../../webhooks/enums/webhooks_enums.dart';

/// An endpoint of the tenant.
@immutable
final class EndpointView {
  const EndpointView({
    required this.endpointId,
    required this.url,
    required this.eventTypes,
    required this.description,
    required this.status,
    required this.createdAt,
    required this.secretRotatedAt,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory EndpointView.fromJson(Map<String, dynamic> json) {
    try {
      return EndpointView(
        endpointId: json['endpointId'] as String,
        url: json['url'] as String,
        eventTypes: [
          for (final e0 in json['eventTypes'] as List<dynamic>)
            ?WebhookEventType.tryParse(e0 as String),
        ],
        description: json['description'] as String?,
        status: decodeEnum(
          json['status'],
          EndpointStatus.tryParse,
          'EndpointStatus',
        ),
        createdAt: DateTime.parse(json['createdAt'] as String),
        secretRotatedAt: DateTime.parse(json['secretRotatedAt'] as String),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid EndpointView: $error', json);
    }
  }

  final String endpointId;

  /// HTTPS address the deliveries are posted to.
  final String url;

  /// Events the endpoint receives.
  final List<WebhookEventType> eventTypes;

  final String? description;

  final EndpointStatus status;

  final DateTime createdAt;

  /// When its current signing secret was issued.
  final DateTime secretRotatedAt;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'endpointId': endpointId,
    'url': url,
    'eventTypes': [for (final e0 in eventTypes) e0.wireCode],
    'description': description,
    'status': status.wireCode,
    'createdAt': createdAt.toUtc().toIso8601String(),
    'secretRotatedAt': secretRotatedAt.toUtc().toIso8601String(),
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(EndpointView value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is EndpointView &&
          contractEquals(endpointId, other.endpointId) &&
          contractEquals(url, other.url) &&
          contractEquals(eventTypes, other.eventTypes) &&
          contractEquals(description, other.description) &&
          contractEquals(status, other.status) &&
          contractEquals(createdAt, other.createdAt) &&
          contractEquals(secretRotatedAt, other.secretRotatedAt);

  @override
  int get hashCode => contractHash([
    endpointId,
    url,
    eventTypes,
    description,
    status,
    createdAt,
    secretRotatedAt,
  ]);
}

/// The endpoints of the tenant.
@immutable
final class EndpointList {
  const EndpointList({required this.endpoints});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory EndpointList.fromJson(Map<String, dynamic> json) {
    try {
      return EndpointList(
        endpoints: [
          for (final e0 in json['endpoints'] as List<dynamic>)
            EndpointView.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid EndpointList: $error', json);
    }
  }

  final List<EndpointView> endpoints;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'endpoints': [for (final e0 in endpoints) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(EndpointList value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is EndpointList && contractEquals(endpoints, other.endpoints);

  @override
  int get hashCode => contractHash([endpoints]);
}

/// An endpoint with its new signing secret.
@immutable
final class EndpointSecretView {
  const EndpointSecretView({required this.endpoint, required this.secret});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory EndpointSecretView.fromJson(Map<String, dynamic> json) {
    try {
      return EndpointSecretView(
        endpoint: EndpointView.fromJson(
          json['endpoint'] as Map<String, dynamic>,
        ),
        secret: json['secret'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid EndpointSecretView: $error', json);
    }
  }

  final EndpointView endpoint;

  /// Signing secret in the `whsec_<base64>` form of Standard Webhooks; it is shown only once.
  final String secret;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'endpoint': endpoint.toJson(),
    'secret': secret,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(EndpointSecretView value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is EndpointSecretView &&
          contractEquals(endpoint, other.endpoint) &&
          contractEquals(secret, other.secret);

  @override
  int get hashCode => contractHash([endpoint, secret]);
}

/// A new endpoint.
@immutable
final class CreateEndpointRequest {
  const CreateEndpointRequest({
    required this.url,
    required this.eventTypes,
    required this.description,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory CreateEndpointRequest.fromJson(Map<String, dynamic> json) {
    try {
      return CreateEndpointRequest(
        url: json['url'] as String,
        eventTypes: [
          for (final e0 in json['eventTypes'] as List<dynamic>)
            ?WebhookEventType.tryParse(e0 as String),
        ],
        description: json['description'] as String?,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid CreateEndpointRequest: $error', json);
    }
  }

  /// HTTPS address on the public internet.
  final String url;

  final List<WebhookEventType> eventTypes;

  final String? description;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'url': url,
    'eventTypes': [for (final e0 in eventTypes) e0.wireCode],
    'description': description,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(CreateEndpointRequest value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CreateEndpointRequest &&
          contractEquals(url, other.url) &&
          contractEquals(eventTypes, other.eventTypes) &&
          contractEquals(description, other.description);

  @override
  int get hashCode => contractHash([url, eventTypes, description]);
}

/// One endpoint of the tenant.
@immutable
final class EndpointRequest {
  const EndpointRequest({required this.endpointId});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory EndpointRequest.fromJson(Map<String, dynamic> json) {
    try {
      return EndpointRequest(endpointId: json['endpointId'] as String);
    } on TypeError catch (error) {
      throw FormatException('Invalid EndpointRequest: $error', json);
    }
  }

  final String endpointId;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'endpointId': endpointId};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(EndpointRequest value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is EndpointRequest && contractEquals(endpointId, other.endpointId);

  @override
  int get hashCode => contractHash([endpointId]);
}

/// One event sent to one endpoint.
@immutable
final class DeliveryView {
  const DeliveryView({
    required this.deliveryId,
    required this.eventType,
    required this.status,
    required this.attempts,
    required this.createdAt,
    required this.lastAttemptAt,
    required this.nextAttemptAt,
    required this.lastResponseStatus,
    required this.lastError,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory DeliveryView.fromJson(Map<String, dynamic> json) {
    try {
      return DeliveryView(
        deliveryId: json['deliveryId'] as String,
        eventType: decodeEnum(
          json['eventType'],
          WebhookEventType.tryParse,
          'WebhookEventType',
        ),
        status: decodeEnum(
          json['status'],
          DeliveryStatus.tryParse,
          'DeliveryStatus',
        ),
        attempts: (json['attempts'] as num).toInt(),
        createdAt: DateTime.parse(json['createdAt'] as String),
        lastAttemptAt: json['lastAttemptAt'] == null
            ? null
            : DateTime.parse(json['lastAttemptAt'] as String),
        nextAttemptAt: json['nextAttemptAt'] == null
            ? null
            : DateTime.parse(json['nextAttemptAt'] as String),
        lastResponseStatus: json['lastResponseStatus'] == null
            ? null
            : (json['lastResponseStatus'] as num).toInt(),
        lastError: json['lastError'] as String?,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid DeliveryView: $error', json);
    }
  }

  /// Also the `webhook-id` header the endpoint receives.
  final String deliveryId;

  final WebhookEventType eventType;

  final DeliveryStatus status;

  /// Attempts made so far.
  final int attempts;

  final DateTime createdAt;

  final DateTime? lastAttemptAt;

  /// When it is retried; `null` once it is no longer pending.
  final DateTime? nextAttemptAt;

  /// HTTP status of the last attempt; `null` when the endpoint did not answer.
  final int? lastResponseStatus;

  /// Why the last attempt failed, when it did.
  final String? lastError;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'deliveryId': deliveryId,
    'eventType': eventType.wireCode,
    'status': status.wireCode,
    'attempts': attempts,
    'createdAt': createdAt.toUtc().toIso8601String(),
    'lastAttemptAt': switch (lastAttemptAt) {
      final value? => value.toUtc().toIso8601String(),
      null => null,
    },
    'nextAttemptAt': switch (nextAttemptAt) {
      final value? => value.toUtc().toIso8601String(),
      null => null,
    },
    'lastResponseStatus': lastResponseStatus,
    'lastError': lastError,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(DeliveryView value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is DeliveryView &&
          contractEquals(deliveryId, other.deliveryId) &&
          contractEquals(eventType, other.eventType) &&
          contractEquals(status, other.status) &&
          contractEquals(attempts, other.attempts) &&
          contractEquals(createdAt, other.createdAt) &&
          contractEquals(lastAttemptAt, other.lastAttemptAt) &&
          contractEquals(nextAttemptAt, other.nextAttemptAt) &&
          contractEquals(lastResponseStatus, other.lastResponseStatus) &&
          contractEquals(lastError, other.lastError);

  @override
  int get hashCode => contractHash([
    deliveryId,
    eventType,
    status,
    attempts,
    createdAt,
    lastAttemptAt,
    nextAttemptAt,
    lastResponseStatus,
    lastError,
  ]);
}

/// The latest deliveries of an endpoint, newest first.
@immutable
final class DeliveryList {
  const DeliveryList({required this.deliveries});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory DeliveryList.fromJson(Map<String, dynamic> json) {
    try {
      return DeliveryList(
        deliveries: [
          for (final e0 in json['deliveries'] as List<dynamic>)
            DeliveryView.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid DeliveryList: $error', json);
    }
  }

  final List<DeliveryView> deliveries;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'deliveries': [for (final e0 in deliveries) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(DeliveryList value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is DeliveryList && contractEquals(deliveries, other.deliveries);

  @override
  int get hashCode => contractHash([deliveries]);
}

/// One delivery of one endpoint of the tenant.
@immutable
final class EndpointDeliveryRequest {
  const EndpointDeliveryRequest({
    required this.endpointId,
    required this.deliveryId,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory EndpointDeliveryRequest.fromJson(Map<String, dynamic> json) {
    try {
      return EndpointDeliveryRequest(
        endpointId: json['endpointId'] as String,
        deliveryId: json['deliveryId'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid EndpointDeliveryRequest: $error', json);
    }
  }

  final String endpointId;

  final String deliveryId;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'endpointId': endpointId,
    'deliveryId': deliveryId,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(EndpointDeliveryRequest value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is EndpointDeliveryRequest &&
          contractEquals(endpointId, other.endpointId) &&
          contractEquals(deliveryId, other.deliveryId);

  @override
  int get hashCode => contractHash([endpointId, deliveryId]);
}

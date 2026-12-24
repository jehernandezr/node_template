// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import '../../core/core.dart';
import '../../platform/enums/platform_enums.dart';
import '../../webhooks/types/webhooks_types.dart';

final _pattern0 = RegExp(
  '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\$',
);
final _pattern1 = RegExp(
  '^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(?:\\.\\d+)?(?:Z))\$',
);

/// Validator for [EndpointView] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class EndpointViewSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('endpointId')) {
      final value0 = json['endpointId'];
      if (value0 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'endpointId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value0)) {
          addFieldError(
            errors,
            joinPath(path, 'endpointId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'endpointId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('url')) {
      final value1 = json['url'];
      if (value1 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'url'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value1.length > 2048) {
          addFieldError(
            errors,
            joinPath(path, 'url'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'url'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('eventTypes')) {
      final value2 = json['eventTypes'];
      if (value2 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'eventTypes'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i3 = 0; i3 < value2.length; i3++) {
          final item4 = value2[i3];
          if (item4 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{
                    'task.created',
                    'task.updated',
                    'task.deleted',
                    'file.ready',
                    'file.deleted',
                  }.contains(item4))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'eventTypes'), '$i3'),
              PlatformErrorCode.validationInvalidEnum.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'eventTypes'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('description')) {
      final value5 = json['description'];
      if (value5 != null) {
        if (value5 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'description'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value5.length > 256) {
            addFieldError(
              errors,
              joinPath(path, 'description'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'description'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('status')) {
      final value6 = json['status'];
      if (value6 is! String ||
          !const <String>{'active', 'disabled'}.contains(value6)) {
        addFieldError(
          errors,
          joinPath(path, 'status'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'status'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('createdAt')) {
      final value7 = json['createdAt'];
      if (value7 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'createdAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value7)) {
          addFieldError(
            errors,
            joinPath(path, 'createdAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'createdAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('secretRotatedAt')) {
      final value8 = json['secretRotatedAt'];
      if (value8 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'secretRotatedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value8)) {
          addFieldError(
            errors,
            joinPath(path, 'secretRotatedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'secretRotatedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'endpointId',
        'url',
        'eventTypes',
        'description',
        'status',
        'createdAt',
        'secretRotatedAt',
      }.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [EndpointView] against its contract.
extension EndpointViewValidation on EndpointView {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => EndpointViewSchema.validate(toJson());
}

/// Validator for [EndpointList] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class EndpointListSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('endpoints')) {
      final value9 = json['endpoints'];
      if (value9 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'endpoints'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value9.length > 20) {
          addFieldError(
            errors,
            joinPath(path, 'endpoints'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i10 = 0; i10 < value9.length; i10++) {
          final item11 = value9[i10];
          EndpointViewSchema.check(
            item11,
            joinPath(joinPath(path, 'endpoints'), '$i10'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'endpoints'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'endpoints'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [EndpointList] against its contract.
extension EndpointListValidation on EndpointList {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => EndpointListSchema.validate(toJson());
}

/// Validator for [EndpointSecretView] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class EndpointSecretViewSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('endpoint')) {
      final value12 = json['endpoint'];
      EndpointViewSchema.check(
        value12,
        joinPath(path, 'endpoint'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    } else {
      addFieldError(
        errors,
        joinPath(path, 'endpoint'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('secret')) {
      final value13 = json['secret'];
      if (value13 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'secret'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {}
    } else {
      addFieldError(
        errors,
        joinPath(path, 'secret'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'endpoint', 'secret'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [EndpointSecretView] against its contract.
extension EndpointSecretViewValidation on EndpointSecretView {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => EndpointSecretViewSchema.validate(toJson());
}

/// Validator for [CreateEndpointRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CreateEndpointRequestSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('url')) {
      final value14 = json['url'];
      if (value14 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'url'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value14.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'url'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value14.length > 2048) {
          addFieldError(
            errors,
            joinPath(path, 'url'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'url'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('eventTypes')) {
      final value15 = json['eventTypes'];
      if (value15 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'eventTypes'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value15.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'eventTypes'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value15.length > 5) {
          addFieldError(
            errors,
            joinPath(path, 'eventTypes'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i16 = 0; i16 < value15.length; i16++) {
          final item17 = value15[i16];
          if (item17 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{
                    'task.created',
                    'task.updated',
                    'task.deleted',
                    'file.ready',
                    'file.deleted',
                  }.contains(item17))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'eventTypes'), '$i16'),
              PlatformErrorCode.validationInvalidEnum.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'eventTypes'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('description')) {
      final value18 = json['description'];
      if (value18 != null) {
        if (value18 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'description'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value18.length > 256) {
            addFieldError(
              errors,
              joinPath(path, 'description'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'description'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'url', 'eventTypes', 'description'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CreateEndpointRequest] against its contract.
extension CreateEndpointRequestValidation on CreateEndpointRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CreateEndpointRequestSchema.validate(toJson());
}

/// Validator for [EndpointRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class EndpointRequestSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('endpointId')) {
      final value19 = json['endpointId'];
      if (value19 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'endpointId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value19)) {
          addFieldError(
            errors,
            joinPath(path, 'endpointId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'endpointId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'endpointId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [EndpointRequest] against its contract.
extension EndpointRequestValidation on EndpointRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => EndpointRequestSchema.validate(toJson());
}

/// Validator for [DeliveryView] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DeliveryViewSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('deliveryId')) {
      final value20 = json['deliveryId'];
      if (value20 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'deliveryId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value20)) {
          addFieldError(
            errors,
            joinPath(path, 'deliveryId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'deliveryId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('eventType')) {
      final value21 = json['eventType'];
      if (value21 is! String ||
          !const <String>{
            'task.created',
            'task.updated',
            'task.deleted',
            'file.ready',
            'file.deleted',
          }.contains(value21)) {
        addFieldError(
          errors,
          joinPath(path, 'eventType'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'eventType'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('status')) {
      final value22 = json['status'];
      if (value22 is! String ||
          !const <String>{'pending', 'delivered', 'failed'}.contains(value22)) {
        addFieldError(
          errors,
          joinPath(path, 'status'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'status'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('attempts')) {
      final value23 = json['attempts'];
      if (value23 is! num ||
          !value23.isFinite ||
          value23 != value23.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'attempts'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value23 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'attempts'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value23 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'attempts'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'attempts'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('createdAt')) {
      final value24 = json['createdAt'];
      if (value24 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'createdAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value24)) {
          addFieldError(
            errors,
            joinPath(path, 'createdAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'createdAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('lastAttemptAt')) {
      final value25 = json['lastAttemptAt'];
      if (value25 != null) {
        if (value25 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'lastAttemptAt'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (!_pattern1.hasMatch(value25)) {
            addFieldError(
              errors,
              joinPath(path, 'lastAttemptAt'),
              PlatformErrorCode.validationInvalidFormat.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'lastAttemptAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('nextAttemptAt')) {
      final value26 = json['nextAttemptAt'];
      if (value26 != null) {
        if (value26 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'nextAttemptAt'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (!_pattern1.hasMatch(value26)) {
            addFieldError(
              errors,
              joinPath(path, 'nextAttemptAt'),
              PlatformErrorCode.validationInvalidFormat.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'nextAttemptAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('lastResponseStatus')) {
      final value27 = json['lastResponseStatus'];
      if (value27 != null) {
        if (value27 is! num ||
            !value27.isFinite ||
            value27 != value27.roundToDouble()) {
          addFieldError(
            errors,
            joinPath(path, 'lastResponseStatus'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value27 < -9007199254740991) {
            addFieldError(
              errors,
              joinPath(path, 'lastResponseStatus'),
              PlatformErrorCode.validationTooSmall.code,
            );
          }
          if (value27 > 9007199254740991) {
            addFieldError(
              errors,
              joinPath(path, 'lastResponseStatus'),
              PlatformErrorCode.validationTooLarge.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'lastResponseStatus'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('lastError')) {
      final value28 = json['lastError'];
      if (value28 != null) {
        if (value28 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'lastError'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value28.length > 256) {
            addFieldError(
              errors,
              joinPath(path, 'lastError'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'lastError'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'deliveryId',
        'eventType',
        'status',
        'attempts',
        'createdAt',
        'lastAttemptAt',
        'nextAttemptAt',
        'lastResponseStatus',
        'lastError',
      }.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [DeliveryView] against its contract.
extension DeliveryViewValidation on DeliveryView {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => DeliveryViewSchema.validate(toJson());
}

/// Validator for [DeliveryList] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DeliveryListSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('deliveries')) {
      final value29 = json['deliveries'];
      if (value29 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'deliveries'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value29.length > 50) {
          addFieldError(
            errors,
            joinPath(path, 'deliveries'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i30 = 0; i30 < value29.length; i30++) {
          final item31 = value29[i30];
          DeliveryViewSchema.check(
            item31,
            joinPath(joinPath(path, 'deliveries'), '$i30'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'deliveries'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'deliveries'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [DeliveryList] against its contract.
extension DeliveryListValidation on DeliveryList {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => DeliveryListSchema.validate(toJson());
}

/// Validator for [EndpointDeliveryRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class EndpointDeliveryRequestSchema {
  /// Errors in [json], or an empty list if it matches the contract.
  static List<FieldError> validate(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors);
    return errors;
  }

  /// Errors in [json] received from the server (response or message).
  ///
  /// Like [validate], but accepts enum values this client does not
  /// know inside a list (for example a new permission):
  /// `fromJson` drops them instead of failing.
  static List<FieldError> validateIncoming(Object? json, {String path = ''}) {
    final errors = <FieldError>[];
    check(json, path, errors, acceptUnknownEnums: true);
    return errors;
  }

  /// Adds the errors in [json] under [path] to [errors].
  ///
  /// With [acceptUnknownEnums], an unknown enum value inside
  /// a list is not an error.
  static void check(
    Object? json,
    String path,
    List<FieldError> errors, {
    bool acceptUnknownEnums = false,
  }) {
    if (json is! Map<String, Object?>) {
      addFieldError(errors, path, PlatformErrorCode.validationInvalidType.code);
      return;
    }
    if (json.containsKey('endpointId')) {
      final value32 = json['endpointId'];
      if (value32 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'endpointId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value32)) {
          addFieldError(
            errors,
            joinPath(path, 'endpointId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'endpointId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('deliveryId')) {
      final value33 = json['deliveryId'];
      if (value33 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'deliveryId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value33)) {
          addFieldError(
            errors,
            joinPath(path, 'deliveryId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'deliveryId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'endpointId', 'deliveryId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [EndpointDeliveryRequest] against its contract.
extension EndpointDeliveryRequestValidation on EndpointDeliveryRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      EndpointDeliveryRequestSchema.validate(toJson());
}

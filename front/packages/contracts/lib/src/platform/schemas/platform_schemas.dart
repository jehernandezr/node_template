// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import '../../core/core.dart';
import '../../platform/enums/platform_enums.dart';
import '../../platform/types/platform_types.dart';

final _pattern0 = RegExp('^[A-Za-z0-9_-]+\$');
final _pattern1 = RegExp('^[A-Z]{3}\$');
final _pattern2 = RegExp(
  '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\$',
);
final _pattern3 = RegExp(
  '^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(?:\\.\\d+)?(?:Z))\$',
);

/// Validator for [PageQuery] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class PageQuerySchema {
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
    if (json.containsKey('limit')) {
      final value0 = json['limit'];
      if (value0 is! num ||
          !value0.isFinite ||
          value0 != value0.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'limit'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value0 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'limit'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value0 > 100) {
          addFieldError(
            errors,
            joinPath(path, 'limit'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    }
    if (json.containsKey('after')) {
      final value1 = json['after'];
      if (value1 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'after'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value1.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'after'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value1.length > 512) {
          addFieldError(
            errors,
            joinPath(path, 'after'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern0.hasMatch(value1)) {
          addFieldError(
            errors,
            joinPath(path, 'after'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{'limit', 'after'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [PageQuery] against its contract.
extension PageQueryValidation on PageQuery {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => PageQuerySchema.validate(toJson());
}

/// Validator for [MoneyAmount] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class MoneyAmountSchema {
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
    if (json.containsKey('amountMinor')) {
      final value2 = json['amountMinor'];
      if (value2 is! num ||
          !value2.isFinite ||
          value2 != value2.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'amountMinor'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value2 < -9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'amountMinor'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value2 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'amountMinor'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'amountMinor'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('currency')) {
      final value3 = json['currency'];
      if (value3 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'currency'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value3)) {
          addFieldError(
            errors,
            joinPath(path, 'currency'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'currency'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [MoneyAmount] against its contract.
extension MoneyAmountValidation on MoneyAmount {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => MoneyAmountSchema.validate(toJson());
}

/// Validator for [FieldError] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class FieldErrorSchema {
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
    if (json.containsKey('field')) {
      final value4 = json['field'];
      if (value4 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'field'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value4.length > 512) {
          addFieldError(
            errors,
            joinPath(path, 'field'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    if (json.containsKey('code')) {
      final value5 = json['code'];
      if (value5 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'code'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value5.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'code'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value5.length > 128) {
          addFieldError(
            errors,
            joinPath(path, 'code'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'code'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('message')) {
      final value6 = json['message'];
      if (value6 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'message'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value6.length > 1024) {
          addFieldError(
            errors,
            joinPath(path, 'message'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
  }
}

/// Validator for [ProblemDetails] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ProblemDetailsSchema {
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
    if (json.containsKey('type')) {
      final value7 = json['type'];
      if (value7 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'type'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value7.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'type'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'type'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('title')) {
      final value8 = json['title'];
      if (value8 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'title'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {}
    } else {
      addFieldError(
        errors,
        joinPath(path, 'title'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('status')) {
      final value9 = json['status'];
      if (value9 is! num ||
          !value9.isFinite ||
          value9 != value9.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'status'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value9 < 400) {
          addFieldError(
            errors,
            joinPath(path, 'status'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value9 > 599) {
          addFieldError(
            errors,
            joinPath(path, 'status'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'status'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('detail')) {
      final value10 = json['detail'];
      if (value10 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'detail'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {}
    }
    if (json.containsKey('instance')) {
      final value11 = json['instance'];
      if (value11 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'instance'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {}
    }
    if (json.containsKey('code')) {
      final value12 = json['code'];
      if (value12 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'code'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value12.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'code'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value12.length > 128) {
          addFieldError(
            errors,
            joinPath(path, 'code'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'code'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('traceId')) {
      final value13 = json['traceId'];
      if (value13 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'traceId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {}
    }
    if (json.containsKey('errors')) {
      final value14 = json['errors'];
      if (value14 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'errors'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i15 = 0; i15 < value14.length; i15++) {
          final item16 = value14[i15];
          FieldErrorSchema.check(
            item16,
            joinPath(joinPath(path, 'errors'), '$i15'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    }
    if (json.containsKey('details')) {
      final value17 = json['details'];
      ProblemDetailsDetailsSchema.check(
        value17,
        joinPath(path, 'details'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    }
  }
}

/// Validator for [Empty] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class EmptySchema {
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
    for (final key in json.keys) {
      if (!const <String>{}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [Empty] against its contract.
extension EmptyValidation on Empty {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => EmptySchema.validate(toJson());
}

/// Validator for [UserRef] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class UserRefSchema {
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
    if (json.containsKey('userId')) {
      final value18 = json['userId'];
      if (value18 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value18)) {
          addFieldError(
            errors,
            joinPath(path, 'userId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'userId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('homeTenantId')) {
      final value19 = json['homeTenantId'];
      if (value19 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'homeTenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value19)) {
          addFieldError(
            errors,
            joinPath(path, 'homeTenantId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'homeTenantId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [UserRef] against its contract.
extension UserRefValidation on UserRef {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => UserRefSchema.validate(toJson());
}

/// Validator for [TenantMoveRef] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantMoveRefSchema {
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
    if (json.containsKey('moveId')) {
      final value20 = json['moveId'];
      if (value20 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'moveId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value20)) {
          addFieldError(
            errors,
            joinPath(path, 'moveId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'moveId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('tenantId')) {
      final value21 = json['tenantId'];
      if (value21 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value21)) {
          addFieldError(
            errors,
            joinPath(path, 'tenantId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenantId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('targetGroup')) {
      final value22 = json['targetGroup'];
      if (value22 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'targetGroup'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value22.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'targetGroup'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value22.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'targetGroup'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'targetGroup'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('targetRegion')) {
      final value23 = json['targetRegion'];
      if (value23 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'targetRegion'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value23.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'targetRegion'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value23.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'targetRegion'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'targetRegion'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'moveId',
        'tenantId',
        'targetGroup',
        'targetRegion',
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

/// Validation of [TenantMoveRef] against its contract.
extension TenantMoveRefValidation on TenantMoveRef {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TenantMoveRefSchema.validate(toJson());
}

/// Validator for [TenantMoveReturn] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantMoveReturnSchema {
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
    if (json.containsKey('moveId')) {
      final value24 = json['moveId'];
      if (value24 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'moveId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value24)) {
          addFieldError(
            errors,
            joinPath(path, 'moveId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'moveId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('tenantId')) {
      final value25 = json['tenantId'];
      if (value25 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value25)) {
          addFieldError(
            errors,
            joinPath(path, 'tenantId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenantId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('targetGroup')) {
      final value26 = json['targetGroup'];
      if (value26 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'targetGroup'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value26.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'targetGroup'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value26.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'targetGroup'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'targetGroup'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('targetRegion')) {
      final value27 = json['targetRegion'];
      if (value27 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'targetRegion'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value27.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'targetRegion'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value27.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'targetRegion'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'targetRegion'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('sourceGroup')) {
      final value28 = json['sourceGroup'];
      if (value28 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sourceGroup'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value28.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'sourceGroup'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value28.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'sourceGroup'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'sourceGroup'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('sourceRegion')) {
      final value29 = json['sourceRegion'];
      if (value29 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sourceRegion'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value29.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'sourceRegion'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value29.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'sourceRegion'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'sourceRegion'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'moveId',
        'tenantId',
        'targetGroup',
        'targetRegion',
        'sourceGroup',
        'sourceRegion',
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

/// Validation of [TenantMoveReturn] against its contract.
extension TenantMoveReturnValidation on TenantMoveReturn {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TenantMoveReturnSchema.validate(toJson());
}

/// Validator for [TenantMoveTableProgress] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantMoveTableProgressSchema {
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
    if (json.containsKey('table')) {
      final value30 = json['table'];
      if (value30 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'table'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value30.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'table'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value30.length > 63) {
          addFieldError(
            errors,
            joinPath(path, 'table'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'table'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('copiedRows')) {
      final value31 = json['copiedRows'];
      if (value31 is! num ||
          !value31.isFinite ||
          value31 != value31.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'copiedRows'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value31 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'copiedRows'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value31 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'copiedRows'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'copiedRows'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('pendingRows')) {
      final value32 = json['pendingRows'];
      if (value32 is! num ||
          !value32.isFinite ||
          value32 != value32.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'pendingRows'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value32 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'pendingRows'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value32 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'pendingRows'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'pendingRows'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [TenantMoveTableProgress] against its contract.
extension TenantMoveTableProgressValidation on TenantMoveTableProgress {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      TenantMoveTableProgressSchema.validate(toJson());
}

/// Validator for [TenantMoveProgress] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantMoveProgressSchema {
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
    if (json.containsKey('tables')) {
      final value33 = json['tables'];
      if (value33 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'tables'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value33.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'tables'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i34 = 0; i34 < value33.length; i34++) {
          final item35 = value33[i34];
          TenantMoveTableProgressSchema.check(
            item35,
            joinPath(joinPath(path, 'tables'), '$i34'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tables'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('caughtUp')) {
      final value36 = json['caughtUp'];
      if (value36 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'caughtUp'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'caughtUp'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [TenantMoveProgress] against its contract.
extension TenantMoveProgressValidation on TenantMoveProgress {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TenantMoveProgressSchema.validate(toJson());
}

/// Validator for [TenantMoveTableCheck] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantMoveTableCheckSchema {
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
    if (json.containsKey('table')) {
      final value37 = json['table'];
      if (value37 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'table'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value37.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'table'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value37.length > 63) {
          addFieldError(
            errors,
            joinPath(path, 'table'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'table'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('sourceRows')) {
      final value38 = json['sourceRows'];
      if (value38 is! num ||
          !value38.isFinite ||
          value38 != value38.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'sourceRows'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value38 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'sourceRows'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value38 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'sourceRows'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'sourceRows'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('targetRows')) {
      final value39 = json['targetRows'];
      if (value39 is! num ||
          !value39.isFinite ||
          value39 != value39.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'targetRows'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value39 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'targetRows'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value39 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'targetRows'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'targetRows'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('sourceChecksum')) {
      final value40 = json['sourceChecksum'];
      if (value40 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sourceChecksum'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value40.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'sourceChecksum'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value40.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'sourceChecksum'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'sourceChecksum'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('targetChecksum')) {
      final value41 = json['targetChecksum'];
      if (value41 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'targetChecksum'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value41.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'targetChecksum'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value41.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'targetChecksum'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'targetChecksum'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [TenantMoveTableCheck] against its contract.
extension TenantMoveTableCheckValidation on TenantMoveTableCheck {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TenantMoveTableCheckSchema.validate(toJson());
}

/// Validator for [TenantMoveVerification] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantMoveVerificationSchema {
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
    if (json.containsKey('verified')) {
      final value42 = json['verified'];
      if (value42 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'verified'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'verified'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('tables')) {
      final value43 = json['tables'];
      if (value43 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'tables'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value43.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'tables'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i44 = 0; i44 < value43.length; i44++) {
          final item45 = value43[i44];
          TenantMoveTableCheckSchema.check(
            item45,
            joinPath(joinPath(path, 'tables'), '$i44'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tables'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [TenantMoveVerification] against its contract.
extension TenantMoveVerificationValidation on TenantMoveVerification {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      TenantMoveVerificationSchema.validate(toJson());
}

/// Validator for [TenantMoveAck] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantMoveAckSchema {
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
    if (json.containsKey('moveId')) {
      final value46 = json['moveId'];
      if (value46 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'moveId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value46)) {
          addFieldError(
            errors,
            joinPath(path, 'moveId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'moveId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [TenantMoveAck] against its contract.
extension TenantMoveAckValidation on TenantMoveAck {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TenantMoveAckSchema.validate(toJson());
}

/// Validator for [TenantDirectoryEntry] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantDirectoryEntrySchema {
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
    if (json.containsKey('tenantId')) {
      final value47 = json['tenantId'];
      if (value47 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value47)) {
          addFieldError(
            errors,
            joinPath(path, 'tenantId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenantId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('region')) {
      final value48 = json['region'];
      if (value48 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'region'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value48.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'region'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value48.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'region'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'region'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('groups')) {
      final value49 = json['groups'];
      if (value49 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'groups'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value49.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'groups'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value49.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'groups'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i50 = 0; i50 < value49.length; i50++) {
          final item51 = value49[i50];
          if (item51 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'groups'), '$i50'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item51.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groups'), '$i50'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item51.length > 64) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groups'), '$i50'),
                PlatformErrorCode.validationTooLong.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'groups'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('dedicated')) {
      final value52 = json['dedicated'];
      if (value52 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'dedicated'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'dedicated'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'tenantId',
        'region',
        'groups',
        'dedicated',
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

/// Validation of [TenantDirectoryEntry] against its contract.
extension TenantDirectoryEntryValidation on TenantDirectoryEntry {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TenantDirectoryEntrySchema.validate(toJson());
}

/// Validator for [TenantDirectoryRef] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantDirectoryRefSchema {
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
    if (json.containsKey('tenantId')) {
      final value53 = json['tenantId'];
      if (value53 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value53)) {
          addFieldError(
            errors,
            joinPath(path, 'tenantId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenantId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'tenantId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [TenantDirectoryRef] against its contract.
extension TenantDirectoryRefValidation on TenantDirectoryRef {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TenantDirectoryRefSchema.validate(toJson());
}

/// Validator for [TenantDirectoryAck] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantDirectoryAckSchema {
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
    if (json.containsKey('tenantId')) {
      final value54 = json['tenantId'];
      if (value54 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value54)) {
          addFieldError(
            errors,
            joinPath(path, 'tenantId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenantId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [TenantDirectoryAck] against its contract.
extension TenantDirectoryAckValidation on TenantDirectoryAck {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TenantDirectoryAckSchema.validate(toJson());
}

/// Validator for [TenantShardPlacement] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantShardPlacementSchema {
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
    if (json.containsKey('logicalShard')) {
      final value55 = json['logicalShard'];
      if (value55 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'logicalShard'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value55.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'logicalShard'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value55.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'logicalShard'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'logicalShard'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('instance')) {
      final value56 = json['instance'];
      if (value56 != null) {
        if (value56 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'instance'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value56.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'instance'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value56.length > 64) {
            addFieldError(
              errors,
              joinPath(path, 'instance'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'instance'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'logicalShard', 'instance'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [TenantShardPlacement] against its contract.
extension TenantShardPlacementValidation on TenantShardPlacement {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TenantShardPlacementSchema.validate(toJson());
}

/// Validator for [TenantDirectoryPlacement] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantDirectoryPlacementSchema {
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
    if (json.containsKey('region')) {
      final value57 = json['region'];
      if (value57 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'region'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value57.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'region'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value57.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'region'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'region'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('status')) {
      final value58 = json['status'];
      if (value58 is! String ||
          !const <String>{'active', 'migrating'}.contains(value58)) {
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
    if (json.containsKey('dedicated')) {
      final value59 = json['dedicated'];
      if (value59 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'dedicated'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'dedicated'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('version')) {
      final value60 = json['version'];
      if (value60 is! num ||
          !value60.isFinite ||
          value60 != value60.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'version'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value60 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'version'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value60 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'version'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'version'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('shards')) {
      final value61 = json['shards'];
      if (value61 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'shards'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value61.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'shards'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value61.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'shards'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i62 = 0; i62 < value61.length; i62++) {
          final item63 = value61[i62];
          TenantShardPlacementSchema.check(
            item63,
            joinPath(joinPath(path, 'shards'), '$i62'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'shards'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'region',
        'status',
        'dedicated',
        'version',
        'shards',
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

/// Validation of [TenantDirectoryPlacement] against its contract.
extension TenantDirectoryPlacementValidation on TenantDirectoryPlacement {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      TenantDirectoryPlacementSchema.validate(toJson());
}

/// Validator for [TenantDirectoryDescription] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantDirectoryDescriptionSchema {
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
    if (json.containsKey('tenantId')) {
      final value64 = json['tenantId'];
      if (value64 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value64)) {
          addFieldError(
            errors,
            joinPath(path, 'tenantId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenantId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('placement')) {
      final value65 = json['placement'];
      if (value65 != null) {
        TenantDirectoryPlacementSchema.check(
          value65,
          joinPath(path, 'placement'),
          errors,
          acceptUnknownEnums: acceptUnknownEnums,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'placement'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'tenantId', 'placement'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [TenantDirectoryDescription] against its contract.
extension TenantDirectoryDescriptionValidation on TenantDirectoryDescription {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      TenantDirectoryDescriptionSchema.validate(toJson());
}

/// Validator for [TenantSaga] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantSagaSchema {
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
    if (json.containsKey('sagaId')) {
      final value66 = json['sagaId'];
      if (value66 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sagaId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value66)) {
          addFieldError(
            errors,
            joinPath(path, 'sagaId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'sagaId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('type')) {
      final value67 = json['type'];
      if (value67 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'type'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value67.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'type'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value67.length > 120) {
          addFieldError(
            errors,
            joinPath(path, 'type'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'type'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('status')) {
      final value68 = json['status'];
      if (value68 is! String ||
          !const <String>{
            'running',
            'suspended',
            'compensating',
            'completed',
            'compensated',
            'compensation_failed',
            'requires_intervention',
            'resolved',
          }.contains(value68)) {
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
    if (json.containsKey('direction')) {
      final value69 = json['direction'];
      if (value69 is! String ||
          !const <String>{'forward', 'compensate'}.contains(value69)) {
        addFieldError(
          errors,
          joinPath(path, 'direction'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'direction'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('currentStep')) {
      final value70 = json['currentStep'];
      if (value70 is! num ||
          !value70.isFinite ||
          value70 != value70.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'currentStep'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value70 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'currentStep'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value70 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'currentStep'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'currentStep'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('attempts')) {
      final value71 = json['attempts'];
      if (value71 is! num ||
          !value71.isFinite ||
          value71 != value71.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'attempts'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value71 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'attempts'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value71 > 9007199254740991) {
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
    if (json.containsKey('lastErrorCode')) {
      final value72 = json['lastErrorCode'];
      if (value72 != null) {
        if (value72 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'lastErrorCode'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value72.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'lastErrorCode'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value72.length > 120) {
            addFieldError(
              errors,
              joinPath(path, 'lastErrorCode'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'lastErrorCode'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('startedAt')) {
      final value73 = json['startedAt'];
      if (value73 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'startedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value73)) {
          addFieldError(
            errors,
            joinPath(path, 'startedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'startedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('updatedAt')) {
      final value74 = json['updatedAt'];
      if (value74 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'updatedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value74)) {
          addFieldError(
            errors,
            joinPath(path, 'updatedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'updatedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'sagaId',
        'type',
        'status',
        'direction',
        'currentStep',
        'attempts',
        'lastErrorCode',
        'startedAt',
        'updatedAt',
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

/// Validation of [TenantSaga] against its contract.
extension TenantSagaValidation on TenantSaga {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TenantSagaSchema.validate(toJson());
}

/// Validator for [TenantSagas] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantSagasSchema {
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
    if (json.containsKey('tenantId')) {
      final value75 = json['tenantId'];
      if (value75 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value75)) {
          addFieldError(
            errors,
            joinPath(path, 'tenantId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenantId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('sagas')) {
      final value76 = json['sagas'];
      if (value76 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'sagas'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value76.length > 50) {
          addFieldError(
            errors,
            joinPath(path, 'sagas'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i77 = 0; i77 < value76.length; i77++) {
          final item78 = value76[i77];
          TenantSagaSchema.check(
            item78,
            joinPath(joinPath(path, 'sagas'), '$i77'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'sagas'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'tenantId', 'sagas'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [TenantSagas] against its contract.
extension TenantSagasValidation on TenantSagas {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TenantSagasSchema.validate(toJson());
}

/// Validator for [ScheduledJobRun] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ScheduledJobRunSchema {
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
    if (json.containsKey('runId')) {
      final value79 = json['runId'];
      if (value79 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'runId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value79.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'runId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value79.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'runId'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'runId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('job')) {
      final value80 = json['job'];
      if (value80 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'job'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value80.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'job'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value80.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'job'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'job'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('trigger')) {
      final value81 = json['trigger'];
      if (value81 is! String ||
          !const <String>{'schedule', 'manual'}.contains(value81)) {
        addFieldError(
          errors,
          joinPath(path, 'trigger'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'trigger'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('result')) {
      final value82 = json['result'];
      if (value82 is! String ||
          !const <String>{'succeeded', 'failed'}.contains(value82)) {
        addFieldError(
          errors,
          joinPath(path, 'result'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'result'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('startedAt')) {
      final value83 = json['startedAt'];
      if (value83 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'startedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value83)) {
          addFieldError(
            errors,
            joinPath(path, 'startedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'startedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('finishedAt')) {
      final value84 = json['finishedAt'];
      if (value84 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'finishedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value84)) {
          addFieldError(
            errors,
            joinPath(path, 'finishedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'finishedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('failedItems')) {
      final value85 = json['failedItems'];
      if (value85 is! num ||
          !value85.isFinite ||
          value85 != value85.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'failedItems'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value85 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'failedItems'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value85 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'failedItems'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'failedItems'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('error')) {
      final value86 = json['error'];
      if (value86 != null) {
        if (value86 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'error'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value86.length > 1000) {
            addFieldError(
              errors,
              joinPath(path, 'error'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'error'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'runId',
        'job',
        'trigger',
        'result',
        'startedAt',
        'finishedAt',
        'failedItems',
        'error',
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

/// Validation of [ScheduledJobRun] against its contract.
extension ScheduledJobRunValidation on ScheduledJobRun {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ScheduledJobRunSchema.validate(toJson());
}

/// Validator for [ScheduledJob] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ScheduledJobSchema {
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
    if (json.containsKey('name')) {
      final value87 = json['name'];
      if (value87 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value87.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value87.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'name'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('scheduleKind')) {
      final value88 = json['scheduleKind'];
      if (value88 is! String ||
          !const <String>{'interval', 'cron'}.contains(value88)) {
        addFieldError(
          errors,
          joinPath(path, 'scheduleKind'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'scheduleKind'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('everyMs')) {
      final value89 = json['everyMs'];
      if (value89 != null) {
        if (value89 is! num ||
            !value89.isFinite ||
            value89 != value89.roundToDouble()) {
          addFieldError(
            errors,
            joinPath(path, 'everyMs'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value89 <= 0) {
            addFieldError(
              errors,
              joinPath(path, 'everyMs'),
              PlatformErrorCode.validationTooSmall.code,
            );
          }
          if (value89 > 9007199254740991) {
            addFieldError(
              errors,
              joinPath(path, 'everyMs'),
              PlatformErrorCode.validationTooLarge.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'everyMs'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('cron')) {
      final value90 = json['cron'];
      if (value90 != null) {
        if (value90 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'cron'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value90.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'cron'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value90.length > 200) {
            addFieldError(
              errors,
              joinPath(path, 'cron'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'cron'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('exclusive')) {
      final value91 = json['exclusive'];
      if (value91 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'exclusive'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'exclusive'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('lastRun')) {
      final value92 = json['lastRun'];
      if (value92 != null) {
        ScheduledJobRunSchema.check(
          value92,
          joinPath(path, 'lastRun'),
          errors,
          acceptUnknownEnums: acceptUnknownEnums,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'lastRun'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'name',
        'scheduleKind',
        'everyMs',
        'cron',
        'exclusive',
        'lastRun',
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

/// Validation of [ScheduledJob] against its contract.
extension ScheduledJobValidation on ScheduledJob {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ScheduledJobSchema.validate(toJson());
}

/// Validator for [ScheduledJobList] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ScheduledJobListSchema {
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
    if (json.containsKey('jobs')) {
      final value93 = json['jobs'];
      if (value93 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'jobs'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value93.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'jobs'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i94 = 0; i94 < value93.length; i94++) {
          final item95 = value93[i94];
          ScheduledJobSchema.check(
            item95,
            joinPath(joinPath(path, 'jobs'), '$i94'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'jobs'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'jobs'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ScheduledJobList] against its contract.
extension ScheduledJobListValidation on ScheduledJobList {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ScheduledJobListSchema.validate(toJson());
}

/// Validator for [ScheduledJobRef] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ScheduledJobRefSchema {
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
    if (json.containsKey('job')) {
      final value96 = json['job'];
      if (value96 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'job'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value96.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'job'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value96.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'job'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'job'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'job'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ScheduledJobRef] against its contract.
extension ScheduledJobRefValidation on ScheduledJobRef {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ScheduledJobRefSchema.validate(toJson());
}

/// Validator for [ScheduledJobRuns] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ScheduledJobRunsSchema {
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
    if (json.containsKey('job')) {
      final value97 = json['job'];
      if (value97 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'job'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value97.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'job'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value97.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'job'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'job'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('runs')) {
      final value98 = json['runs'];
      if (value98 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'runs'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value98.length > 50) {
          addFieldError(
            errors,
            joinPath(path, 'runs'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i99 = 0; i99 < value98.length; i99++) {
          final item100 = value98[i99];
          ScheduledJobRunSchema.check(
            item100,
            joinPath(joinPath(path, 'runs'), '$i99'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'runs'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'job', 'runs'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ScheduledJobRuns] against its contract.
extension ScheduledJobRunsValidation on ScheduledJobRuns {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ScheduledJobRunsSchema.validate(toJson());
}

/// Validator for [ScheduledJobManualRun] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ScheduledJobManualRunSchema {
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
    if (json.containsKey('job')) {
      final value101 = json['job'];
      if (value101 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'job'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value101.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'job'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value101.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'job'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'job'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('start')) {
      final value102 = json['start'];
      if (value102 is! String ||
          !const <String>{
            'started',
            'already_running',
            'unknown_job',
          }.contains(value102)) {
        addFieldError(
          errors,
          joinPath(path, 'start'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'start'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'job', 'start'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ScheduledJobManualRun] against its contract.
extension ScheduledJobManualRunValidation on ScheduledJobManualRun {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ScheduledJobManualRunSchema.validate(toJson());
}

/// Validator for [FeatureFlagRule] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class FeatureFlagRuleSchema {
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
    if (json.containsKey('flag')) {
      final value103 = json['flag'];
      if (value103 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'flag'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value103.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'flag'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value103.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'flag'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'flag'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('enabled')) {
      final value104 = json['enabled'];
      if (value104 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'enabled'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'enabled'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('rolloutPercent')) {
      final value105 = json['rolloutPercent'];
      if (value105 is! num ||
          !value105.isFinite ||
          value105 != value105.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'rolloutPercent'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value105 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'rolloutPercent'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value105 > 100) {
          addFieldError(
            errors,
            joinPath(path, 'rolloutPercent'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'rolloutPercent'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('users')) {
      final value106 = json['users'];
      if (value106 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'users'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value106.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'users'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i107 = 0; i107 < value106.length; i107++) {
          final item108 = value106[i107];
          if (item108 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'users'), '$i107'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item108.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'users'), '$i107'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item108.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'users'), '$i107'),
                PlatformErrorCode.validationTooLong.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'users'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('tenants')) {
      final value109 = json['tenants'];
      if (value109 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'tenants'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value109.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'tenants'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i110 = 0; i110 < value109.length; i110++) {
          final item111 = value109[i110];
          if (item111 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'tenants'), '$i110'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item111.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'tenants'), '$i110'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item111.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'tenants'), '$i110'),
                PlatformErrorCode.validationTooLong.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenants'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('plans')) {
      final value112 = json['plans'];
      if (value112 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'plans'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value112.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'plans'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i113 = 0; i113 < value112.length; i113++) {
          final item114 = value112[i113];
          if (item114 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'plans'), '$i113'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item114.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'plans'), '$i113'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item114.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'plans'), '$i113'),
                PlatformErrorCode.validationTooLong.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'plans'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('groups')) {
      final value115 = json['groups'];
      if (value115 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'groups'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value115.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'groups'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i116 = 0; i116 < value115.length; i116++) {
          final item117 = value115[i116];
          if (item117 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'groups'), '$i116'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item117.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groups'), '$i116'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item117.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groups'), '$i116'),
                PlatformErrorCode.validationTooLong.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'groups'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('variant')) {
      final value118 = json['variant'];
      if (value118 != null) {
        if (value118 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'variant'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value118.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'variant'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value118.length > 100) {
            addFieldError(
              errors,
              joinPath(path, 'variant'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'variant'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'flag',
        'enabled',
        'rolloutPercent',
        'users',
        'tenants',
        'plans',
        'groups',
        'variant',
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

/// Validation of [FeatureFlagRule] against its contract.
extension FeatureFlagRuleValidation on FeatureFlagRule {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => FeatureFlagRuleSchema.validate(toJson());
}

/// Validator for [FeatureFlagSetting] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class FeatureFlagSettingSchema {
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
    if (json.containsKey('flag')) {
      final value119 = json['flag'];
      if (value119 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'flag'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value119.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'flag'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value119.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'flag'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'flag'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('enabled')) {
      final value120 = json['enabled'];
      if (value120 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'enabled'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'enabled'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('rolloutPercent')) {
      final value121 = json['rolloutPercent'];
      if (value121 is! num ||
          !value121.isFinite ||
          value121 != value121.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'rolloutPercent'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value121 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'rolloutPercent'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value121 > 100) {
          addFieldError(
            errors,
            joinPath(path, 'rolloutPercent'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'rolloutPercent'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('users')) {
      final value122 = json['users'];
      if (value122 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'users'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value122.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'users'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i123 = 0; i123 < value122.length; i123++) {
          final item124 = value122[i123];
          if (item124 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'users'), '$i123'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item124.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'users'), '$i123'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item124.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'users'), '$i123'),
                PlatformErrorCode.validationTooLong.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'users'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('tenants')) {
      final value125 = json['tenants'];
      if (value125 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'tenants'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value125.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'tenants'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i126 = 0; i126 < value125.length; i126++) {
          final item127 = value125[i126];
          if (item127 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'tenants'), '$i126'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item127.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'tenants'), '$i126'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item127.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'tenants'), '$i126'),
                PlatformErrorCode.validationTooLong.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenants'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('plans')) {
      final value128 = json['plans'];
      if (value128 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'plans'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value128.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'plans'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i129 = 0; i129 < value128.length; i129++) {
          final item130 = value128[i129];
          if (item130 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'plans'), '$i129'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item130.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'plans'), '$i129'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item130.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'plans'), '$i129'),
                PlatformErrorCode.validationTooLong.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'plans'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('groups')) {
      final value131 = json['groups'];
      if (value131 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'groups'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value131.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'groups'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i132 = 0; i132 < value131.length; i132++) {
          final item133 = value131[i132];
          if (item133 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'groups'), '$i132'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item133.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groups'), '$i132'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item133.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groups'), '$i132'),
                PlatformErrorCode.validationTooLong.code,
              );
            }
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'groups'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('variant')) {
      final value134 = json['variant'];
      if (value134 != null) {
        if (value134 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'variant'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value134.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'variant'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value134.length > 100) {
            addFieldError(
              errors,
              joinPath(path, 'variant'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'variant'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('source')) {
      final value135 = json['source'];
      if (value135 is! String ||
          !const <String>{'configured', 'stored'}.contains(value135)) {
        addFieldError(
          errors,
          joinPath(path, 'source'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'source'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'flag',
        'enabled',
        'rolloutPercent',
        'users',
        'tenants',
        'plans',
        'groups',
        'variant',
        'source',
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

/// Validation of [FeatureFlagSetting] against its contract.
extension FeatureFlagSettingValidation on FeatureFlagSetting {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => FeatureFlagSettingSchema.validate(toJson());
}

/// Validator for [FeatureFlagList] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class FeatureFlagListSchema {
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
    if (json.containsKey('editable')) {
      final value136 = json['editable'];
      if (value136 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'editable'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'editable'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('flags')) {
      final value137 = json['flags'];
      if (value137 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'flags'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value137.length > 400) {
          addFieldError(
            errors,
            joinPath(path, 'flags'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i138 = 0; i138 < value137.length; i138++) {
          final item139 = value137[i138];
          FeatureFlagSettingSchema.check(
            item139,
            joinPath(joinPath(path, 'flags'), '$i138'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'flags'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'editable', 'flags'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [FeatureFlagList] against its contract.
extension FeatureFlagListValidation on FeatureFlagList {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => FeatureFlagListSchema.validate(toJson());
}

/// Validator for [FeatureFlagRef] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class FeatureFlagRefSchema {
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
    if (json.containsKey('flag')) {
      final value140 = json['flag'];
      if (value140 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'flag'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value140.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'flag'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value140.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'flag'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'flag'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'flag'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [FeatureFlagRef] against its contract.
extension FeatureFlagRefValidation on FeatureFlagRef {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => FeatureFlagRefSchema.validate(toJson());
}

/// Validator for [FeatureFlagChangeResult] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class FeatureFlagChangeResultSchema {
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
    if (json.containsKey('flag')) {
      final value141 = json['flag'];
      if (value141 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'flag'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value141.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'flag'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value141.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'flag'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'flag'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('change')) {
      final value142 = json['change'];
      if (value142 is! String ||
          !const <String>{
            'saved',
            'removed',
            'not_found',
            'read_only',
            'limit_reached',
          }.contains(value142)) {
        addFieldError(
          errors,
          joinPath(path, 'change'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'change'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'flag', 'change'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [FeatureFlagChangeResult] against its contract.
extension FeatureFlagChangeResultValidation on FeatureFlagChangeResult {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      FeatureFlagChangeResultSchema.validate(toJson());
}

/// Validator for [ProblemDetailsDetails] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ProblemDetailsDetailsSchema {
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
    if (json.containsKey('apiBaseUrl')) {
      final value143 = json['apiBaseUrl'];
      if (value143 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'apiBaseUrl'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value143.length > 2048) {
          addFieldError(
            errors,
            joinPath(path, 'apiBaseUrl'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    if (json.containsKey('region')) {
      final value144 = json['region'];
      if (value144 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'region'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value144.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'region'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
  }
}

/// Validation of [ProblemDetailsDetails] against its contract.
extension ProblemDetailsDetailsValidation on ProblemDetailsDetails {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ProblemDetailsDetailsSchema.validate(toJson());
}

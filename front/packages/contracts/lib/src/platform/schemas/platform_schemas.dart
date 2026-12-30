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
final _pattern4 = RegExp('^[a-z0-9-]+\$');
final _pattern5 = RegExp('^-?\\d{1,30}(\\.\\d{1,18})?\$');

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

/// Validator for [TenantErasure] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TenantErasureSchema {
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
    if (json.containsKey('erasureId')) {
      final value47 = json['erasureId'];
      if (value47 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'erasureId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value47)) {
          addFieldError(
            errors,
            joinPath(path, 'erasureId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'erasureId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('tenantId')) {
      final value48 = json['tenantId'];
      if (value48 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value48)) {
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
      if (!const <String>{'erasureId', 'tenantId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [TenantErasure] against its contract.
extension TenantErasureValidation on TenantErasure {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => TenantErasureSchema.validate(toJson());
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
      final value49 = json['tenantId'];
      if (value49 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value49)) {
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
      final value50 = json['region'];
      if (value50 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'region'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value50.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'region'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value50.length > 64) {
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
      final value51 = json['groups'];
      if (value51 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'groups'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value51.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'groups'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value51.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'groups'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i52 = 0; i52 < value51.length; i52++) {
          final item53 = value51[i52];
          if (item53 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'groups'), '$i52'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item53.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groups'), '$i52'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item53.length > 64) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groups'), '$i52'),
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
      final value54 = json['dedicated'];
      if (value54 is! bool) {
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
      final value55 = json['tenantId'];
      if (value55 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value55)) {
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
      final value56 = json['tenantId'];
      if (value56 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value56)) {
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
      final value57 = json['logicalShard'];
      if (value57 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'logicalShard'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value57.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'logicalShard'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value57.length > 64) {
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
      final value58 = json['instance'];
      if (value58 != null) {
        if (value58 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'instance'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value58.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'instance'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value58.length > 64) {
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
      final value59 = json['region'];
      if (value59 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'region'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value59.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'region'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value59.length > 64) {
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
      final value60 = json['status'];
      if (value60 is! String ||
          !const <String>{'active', 'migrating'}.contains(value60)) {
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
      final value61 = json['dedicated'];
      if (value61 is! bool) {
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
      final value62 = json['version'];
      if (value62 is! num ||
          !value62.isFinite ||
          value62 != value62.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'version'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value62 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'version'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value62 > 9007199254740991) {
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
      final value63 = json['shards'];
      if (value63 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'shards'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value63.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'shards'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value63.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'shards'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i64 = 0; i64 < value63.length; i64++) {
          final item65 = value63[i64];
          TenantShardPlacementSchema.check(
            item65,
            joinPath(joinPath(path, 'shards'), '$i64'),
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
      final value66 = json['tenantId'];
      if (value66 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value66)) {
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
      final value67 = json['placement'];
      if (value67 != null) {
        TenantDirectoryPlacementSchema.check(
          value67,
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
      final value68 = json['sagaId'];
      if (value68 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sagaId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value68)) {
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
      final value69 = json['type'];
      if (value69 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'type'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value69.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'type'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value69.length > 120) {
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
      final value70 = json['status'];
      if (value70 is! String ||
          !const <String>{
            'running',
            'suspended',
            'compensating',
            'completed',
            'compensated',
            'compensation_failed',
            'requires_intervention',
            'resolved',
          }.contains(value70)) {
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
      final value71 = json['direction'];
      if (value71 is! String ||
          !const <String>{'forward', 'compensate'}.contains(value71)) {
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
      final value72 = json['currentStep'];
      if (value72 is! num ||
          !value72.isFinite ||
          value72 != value72.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'currentStep'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value72 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'currentStep'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value72 > 9007199254740991) {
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
      final value73 = json['attempts'];
      if (value73 is! num ||
          !value73.isFinite ||
          value73 != value73.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'attempts'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value73 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'attempts'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value73 > 9007199254740991) {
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
      final value74 = json['lastErrorCode'];
      if (value74 != null) {
        if (value74 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'lastErrorCode'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value74.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'lastErrorCode'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value74.length > 120) {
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
      final value75 = json['startedAt'];
      if (value75 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'startedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value75)) {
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
      final value76 = json['updatedAt'];
      if (value76 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'updatedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value76)) {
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
      final value77 = json['tenantId'];
      if (value77 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern2.hasMatch(value77)) {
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
      final value78 = json['sagas'];
      if (value78 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'sagas'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value78.length > 50) {
          addFieldError(
            errors,
            joinPath(path, 'sagas'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i79 = 0; i79 < value78.length; i79++) {
          final item80 = value78[i79];
          TenantSagaSchema.check(
            item80,
            joinPath(joinPath(path, 'sagas'), '$i79'),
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

/// Validator for [DeadLetterQueueSummary] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DeadLetterQueueSummarySchema {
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
    if (json.containsKey('queue')) {
      final value81 = json['queue'];
      if (value81 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'queue'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value81.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'queue'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value81.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'queue'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern4.hasMatch(value81)) {
          addFieldError(
            errors,
            joinPath(path, 'queue'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'queue'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('messages')) {
      final value82 = json['messages'];
      if (value82 is! num ||
          !value82.isFinite ||
          value82 != value82.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'messages'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value82 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'messages'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value82 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'messages'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'messages'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'queue', 'messages'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [DeadLetterQueueSummary] against its contract.
extension DeadLetterQueueSummaryValidation on DeadLetterQueueSummary {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      DeadLetterQueueSummarySchema.validate(toJson());
}

/// Validator for [DeadLetterQueueList] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DeadLetterQueueListSchema {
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
    if (json.containsKey('queues')) {
      final value83 = json['queues'];
      if (value83 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'queues'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i84 = 0; i84 < value83.length; i84++) {
          final item85 = value83[i84];
          DeadLetterQueueSummarySchema.check(
            item85,
            joinPath(joinPath(path, 'queues'), '$i84'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'queues'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'queues'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [DeadLetterQueueList] against its contract.
extension DeadLetterQueueListValidation on DeadLetterQueueList {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => DeadLetterQueueListSchema.validate(toJson());
}

/// Validator for [DeadLetteredMessage] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DeadLetteredMessageSchema {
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
    if (json.containsKey('messageId')) {
      final value86 = json['messageId'];
      if (value86 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'messageId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value86.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'messageId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value86.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'messageId'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'messageId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('type')) {
      final value87 = json['type'];
      if (value87 != null) {
        if (value87 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'type'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value87.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'type'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value87.length > 200) {
            addFieldError(
              errors,
              joinPath(path, 'type'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'type'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('error')) {
      final value88 = json['error'];
      if (value88 != null) {
        if (value88 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'error'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value88.length > 1000) {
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
    if (json.containsKey('errorCode')) {
      final value89 = json['errorCode'];
      if (value89 != null) {
        if (value89 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'errorCode'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value89.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'errorCode'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value89.length > 200) {
            addFieldError(
              errors,
              joinPath(path, 'errorCode'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'errorCode'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('receiveCount')) {
      final value90 = json['receiveCount'];
      if (value90 is! num ||
          !value90.isFinite ||
          value90 != value90.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'receiveCount'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value90 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'receiveCount'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value90 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'receiveCount'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'receiveCount'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('sentAt')) {
      final value91 = json['sentAt'];
      if (value91 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sentAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value91)) {
          addFieldError(
            errors,
            joinPath(path, 'sentAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'sentAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'messageId',
        'type',
        'error',
        'errorCode',
        'receiveCount',
        'sentAt',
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

/// Validation of [DeadLetteredMessage] against its contract.
extension DeadLetteredMessageValidation on DeadLetteredMessage {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => DeadLetteredMessageSchema.validate(toJson());
}

/// Validator for [DeadLetteredMessages] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DeadLetteredMessagesSchema {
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
    if (json.containsKey('queue')) {
      final value92 = json['queue'];
      if (value92 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'queue'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value92.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'queue'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value92.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'queue'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern4.hasMatch(value92)) {
          addFieldError(
            errors,
            joinPath(path, 'queue'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'queue'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('messages')) {
      final value93 = json['messages'];
      if (value93 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'messages'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value93.length > 10) {
          addFieldError(
            errors,
            joinPath(path, 'messages'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i94 = 0; i94 < value93.length; i94++) {
          final item95 = value93[i94];
          DeadLetteredMessageSchema.check(
            item95,
            joinPath(joinPath(path, 'messages'), '$i94'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'messages'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'queue', 'messages'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [DeadLetteredMessages] against its contract.
extension DeadLetteredMessagesValidation on DeadLetteredMessages {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => DeadLetteredMessagesSchema.validate(toJson());
}

/// Validator for [DeadLetterRedrive] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DeadLetterRedriveSchema {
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
    if (json.containsKey('queue')) {
      final value96 = json['queue'];
      if (value96 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'queue'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value96.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'queue'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value96.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'queue'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern4.hasMatch(value96)) {
          addFieldError(
            errors,
            joinPath(path, 'queue'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'queue'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('moved')) {
      final value97 = json['moved'];
      if (value97 is! num ||
          !value97.isFinite ||
          value97 != value97.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'moved'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value97 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'moved'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value97 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'moved'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'moved'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'queue', 'moved'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [DeadLetterRedrive] against its contract.
extension DeadLetterRedriveValidation on DeadLetterRedrive {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => DeadLetterRedriveSchema.validate(toJson());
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
      final value98 = json['runId'];
      if (value98 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'runId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value98.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'runId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value98.length > 200) {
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
      final value99 = json['job'];
      if (value99 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'job'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value99.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'job'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value99.length > 200) {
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
      final value100 = json['trigger'];
      if (value100 is! String ||
          !const <String>{'schedule', 'manual'}.contains(value100)) {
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
      final value101 = json['result'];
      if (value101 is! String ||
          !const <String>{'succeeded', 'failed'}.contains(value101)) {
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
      final value102 = json['startedAt'];
      if (value102 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'startedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value102)) {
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
      final value103 = json['finishedAt'];
      if (value103 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'finishedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value103)) {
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
      final value104 = json['failedItems'];
      if (value104 is! num ||
          !value104.isFinite ||
          value104 != value104.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'failedItems'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value104 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'failedItems'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value104 > 9007199254740991) {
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
      final value105 = json['error'];
      if (value105 != null) {
        if (value105 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'error'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value105.length > 1000) {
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
      final value106 = json['name'];
      if (value106 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value106.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value106.length > 200) {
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
      final value107 = json['scheduleKind'];
      if (value107 is! String ||
          !const <String>{'interval', 'cron'}.contains(value107)) {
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
      final value108 = json['everyMs'];
      if (value108 != null) {
        if (value108 is! num ||
            !value108.isFinite ||
            value108 != value108.roundToDouble()) {
          addFieldError(
            errors,
            joinPath(path, 'everyMs'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value108 <= 0) {
            addFieldError(
              errors,
              joinPath(path, 'everyMs'),
              PlatformErrorCode.validationTooSmall.code,
            );
          }
          if (value108 > 9007199254740991) {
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
      final value109 = json['cron'];
      if (value109 != null) {
        if (value109 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'cron'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value109.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'cron'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value109.length > 200) {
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
      final value110 = json['exclusive'];
      if (value110 is! bool) {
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
      final value111 = json['lastRun'];
      if (value111 != null) {
        ScheduledJobRunSchema.check(
          value111,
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
      final value112 = json['jobs'];
      if (value112 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'jobs'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value112.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'jobs'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i113 = 0; i113 < value112.length; i113++) {
          final item114 = value112[i113];
          ScheduledJobSchema.check(
            item114,
            joinPath(joinPath(path, 'jobs'), '$i113'),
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
      final value115 = json['job'];
      if (value115 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'job'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value115.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'job'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value115.length > 200) {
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
      final value116 = json['job'];
      if (value116 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'job'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value116.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'job'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value116.length > 200) {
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
      final value117 = json['runs'];
      if (value117 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'runs'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value117.length > 50) {
          addFieldError(
            errors,
            joinPath(path, 'runs'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i118 = 0; i118 < value117.length; i118++) {
          final item119 = value117[i118];
          ScheduledJobRunSchema.check(
            item119,
            joinPath(joinPath(path, 'runs'), '$i118'),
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
      final value120 = json['job'];
      if (value120 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'job'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value120.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'job'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value120.length > 200) {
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
      final value121 = json['start'];
      if (value121 is! String ||
          !const <String>{
            'started',
            'already_running',
            'unknown_job',
          }.contains(value121)) {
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

/// Validator for [LongJob] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class LongJobSchema {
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
    if (json.containsKey('jobId')) {
      final value122 = json['jobId'];
      if (value122 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'jobId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value122.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'jobId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value122.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'jobId'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'jobId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('kind')) {
      final value123 = json['kind'];
      if (value123 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'kind'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value123.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'kind'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value123.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'kind'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'kind'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('key')) {
      final value124 = json['key'];
      if (value124 != null) {
        if (value124 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value124.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'key'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value124.length > 200) {
            addFieldError(
              errors,
              joinPath(path, 'key'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'key'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('state')) {
      final value125 = json['state'];
      if (value125 is! String ||
          !const <String>{
            'queued',
            'running',
            'succeeded',
            'failed',
            'cancelled',
          }.contains(value125)) {
        addFieldError(
          errors,
          joinPath(path, 'state'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'state'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('done')) {
      final value126 = json['done'];
      if (value126 is! num ||
          !value126.isFinite ||
          value126 != value126.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'done'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value126 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'done'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value126 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'done'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'done'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('total')) {
      final value127 = json['total'];
      if (value127 != null) {
        if (value127 is! num ||
            !value127.isFinite ||
            value127 != value127.roundToDouble()) {
          addFieldError(
            errors,
            joinPath(path, 'total'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value127 < 0) {
            addFieldError(
              errors,
              joinPath(path, 'total'),
              PlatformErrorCode.validationTooSmall.code,
            );
          }
          if (value127 > 9007199254740991) {
            addFieldError(
              errors,
              joinPath(path, 'total'),
              PlatformErrorCode.validationTooLarge.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'total'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('attempts')) {
      final value128 = json['attempts'];
      if (value128 is! num ||
          !value128.isFinite ||
          value128 != value128.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'attempts'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value128 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'attempts'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value128 > 9007199254740991) {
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
    if (json.containsKey('cancelRequested')) {
      final value129 = json['cancelRequested'];
      if (value129 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'cancelRequested'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'cancelRequested'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('lastError')) {
      final value130 = json['lastError'];
      if (value130 != null) {
        if (value130 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'lastError'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value130.length > 1000) {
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
    if (json.containsKey('createdAt')) {
      final value131 = json['createdAt'];
      if (value131 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'createdAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value131)) {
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
    if (json.containsKey('heartbeatAt')) {
      final value132 = json['heartbeatAt'];
      if (value132 != null) {
        if (value132 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'heartbeatAt'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (!_pattern3.hasMatch(value132)) {
            addFieldError(
              errors,
              joinPath(path, 'heartbeatAt'),
              PlatformErrorCode.validationInvalidFormat.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'heartbeatAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('finishedAt')) {
      final value133 = json['finishedAt'];
      if (value133 != null) {
        if (value133 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'finishedAt'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (!_pattern3.hasMatch(value133)) {
            addFieldError(
              errors,
              joinPath(path, 'finishedAt'),
              PlatformErrorCode.validationInvalidFormat.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'finishedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'jobId',
        'kind',
        'key',
        'state',
        'done',
        'total',
        'attempts',
        'cancelRequested',
        'lastError',
        'createdAt',
        'heartbeatAt',
        'finishedAt',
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

/// Validation of [LongJob] against its contract.
extension LongJobValidation on LongJob {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => LongJobSchema.validate(toJson());
}

/// Validator for [LongJobList] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class LongJobListSchema {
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
      final value134 = json['jobs'];
      if (value134 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'jobs'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value134.length > 50) {
          addFieldError(
            errors,
            joinPath(path, 'jobs'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i135 = 0; i135 < value134.length; i135++) {
          final item136 = value134[i135];
          LongJobSchema.check(
            item136,
            joinPath(joinPath(path, 'jobs'), '$i135'),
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

/// Validation of [LongJobList] against its contract.
extension LongJobListValidation on LongJobList {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => LongJobListSchema.validate(toJson());
}

/// Validator for [LongJobRef] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class LongJobRefSchema {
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
    if (json.containsKey('jobId')) {
      final value137 = json['jobId'];
      if (value137 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'jobId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value137.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'jobId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value137.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'jobId'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'jobId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'jobId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [LongJobRef] against its contract.
extension LongJobRefValidation on LongJobRef {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => LongJobRefSchema.validate(toJson());
}

/// Validator for [LongJobCancellation] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class LongJobCancellationSchema {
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
    if (json.containsKey('jobId')) {
      final value138 = json['jobId'];
      if (value138 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'jobId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value138.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'jobId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value138.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'jobId'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'jobId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('cancelled')) {
      final value139 = json['cancelled'];
      if (value139 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'cancelled'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'cancelled'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'jobId', 'cancelled'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [LongJobCancellation] against its contract.
extension LongJobCancellationValidation on LongJobCancellation {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => LongJobCancellationSchema.validate(toJson());
}

/// Validator for [ReconciliationException] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ReconciliationExceptionSchema {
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
    if (json.containsKey('exceptionId')) {
      final value140 = json['exceptionId'];
      if (value140 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'exceptionId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value140.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'exceptionId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value140.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'exceptionId'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'exceptionId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('run')) {
      final value141 = json['run'];
      if (value141 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'run'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value141.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'run'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value141.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'run'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'run'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('side')) {
      final value142 = json['side'];
      if (value142 is! String ||
          !const <String>{'internal', 'external'}.contains(value142)) {
        addFieldError(
          errors,
          joinPath(path, 'side'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'side'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('movementId')) {
      final value143 = json['movementId'];
      if (value143 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'movementId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value143.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'movementId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value143.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'movementId'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'movementId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('amount')) {
      final value144 = json['amount'];
      if (value144 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'amount'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern5.hasMatch(value144)) {
          addFieldError(
            errors,
            joinPath(path, 'amount'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'amount'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('currency')) {
      final value145 = json['currency'];
      if (value145 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'currency'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value145)) {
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
    if (json.containsKey('movementDate')) {
      final value146 = json['movementDate'];
      if (value146 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'movementDate'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value146)) {
          addFieldError(
            errors,
            joinPath(path, 'movementDate'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'movementDate'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('reference')) {
      final value147 = json['reference'];
      if (value147 != null) {
        if (value147 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'reference'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value147.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'reference'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value147.length > 200) {
            addFieldError(
              errors,
              joinPath(path, 'reference'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'reference'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('counterparty')) {
      final value148 = json['counterparty'];
      if (value148 != null) {
        if (value148 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'counterparty'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value148.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'counterparty'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value148.length > 200) {
            addFieldError(
              errors,
              joinPath(path, 'counterparty'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'counterparty'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('state')) {
      final value149 = json['state'];
      if (value149 is! String ||
          !const <String>{'open', 'resolved'}.contains(value149)) {
        addFieldError(
          errors,
          joinPath(path, 'state'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'state'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('ownerId')) {
      final value150 = json['ownerId'];
      if (value150 != null) {
        if (value150 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'ownerId'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value150.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'ownerId'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value150.length > 200) {
            addFieldError(
              errors,
              joinPath(path, 'ownerId'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'ownerId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('resolution')) {
      final value151 = json['resolution'];
      if (value151 != null) {
        if (value151 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'resolution'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value151.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'resolution'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value151.length > 1000) {
            addFieldError(
              errors,
              joinPath(path, 'resolution'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'resolution'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('resolvedBy')) {
      final value152 = json['resolvedBy'];
      if (value152 != null) {
        if (value152 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'resolvedBy'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value152.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'resolvedBy'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value152.length > 200) {
            addFieldError(
              errors,
              joinPath(path, 'resolvedBy'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'resolvedBy'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('createdAt')) {
      final value153 = json['createdAt'];
      if (value153 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'createdAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value153)) {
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
    if (json.containsKey('resolvedAt')) {
      final value154 = json['resolvedAt'];
      if (value154 != null) {
        if (value154 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'resolvedAt'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (!_pattern3.hasMatch(value154)) {
            addFieldError(
              errors,
              joinPath(path, 'resolvedAt'),
              PlatformErrorCode.validationInvalidFormat.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'resolvedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'exceptionId',
        'run',
        'side',
        'movementId',
        'amount',
        'currency',
        'movementDate',
        'reference',
        'counterparty',
        'state',
        'ownerId',
        'resolution',
        'resolvedBy',
        'createdAt',
        'resolvedAt',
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

/// Validation of [ReconciliationException] against its contract.
extension ReconciliationExceptionValidation on ReconciliationException {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      ReconciliationExceptionSchema.validate(toJson());
}

/// Validator for [ReconciliationExceptionList] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ReconciliationExceptionListSchema {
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
    if (json.containsKey('exceptions')) {
      final value155 = json['exceptions'];
      if (value155 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'exceptions'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value155.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'exceptions'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i156 = 0; i156 < value155.length; i156++) {
          final item157 = value155[i156];
          ReconciliationExceptionSchema.check(
            item157,
            joinPath(joinPath(path, 'exceptions'), '$i156'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'exceptions'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'exceptions'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ReconciliationExceptionList] against its contract.
extension ReconciliationExceptionListValidation on ReconciliationExceptionList {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      ReconciliationExceptionListSchema.validate(toJson());
}

/// Validator for [ReconciliationExceptionAssignment] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ReconciliationExceptionAssignmentSchema {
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
    if (json.containsKey('exceptionId')) {
      final value158 = json['exceptionId'];
      if (value158 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'exceptionId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value158.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'exceptionId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value158.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'exceptionId'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'exceptionId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('ownerId')) {
      final value159 = json['ownerId'];
      if (value159 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'ownerId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value159.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'ownerId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value159.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'ownerId'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'ownerId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'exceptionId', 'ownerId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ReconciliationExceptionAssignment] against its contract.
extension ReconciliationExceptionAssignmentValidation
    on ReconciliationExceptionAssignment {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      ReconciliationExceptionAssignmentSchema.validate(toJson());
}

/// Validator for [ReconciliationExceptionResolution] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ReconciliationExceptionResolutionSchema {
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
    if (json.containsKey('exceptionId')) {
      final value160 = json['exceptionId'];
      if (value160 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'exceptionId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value160.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'exceptionId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value160.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'exceptionId'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'exceptionId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('resolvedBy')) {
      final value161 = json['resolvedBy'];
      if (value161 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'resolvedBy'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value161.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'resolvedBy'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value161.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'resolvedBy'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'resolvedBy'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('resolution')) {
      final value162 = json['resolution'];
      if (value162 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'resolution'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value162.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'resolution'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value162.length > 1000) {
          addFieldError(
            errors,
            joinPath(path, 'resolution'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'resolution'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'exceptionId',
        'resolvedBy',
        'resolution',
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

/// Validation of [ReconciliationExceptionResolution] against its contract.
extension ReconciliationExceptionResolutionValidation
    on ReconciliationExceptionResolution {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      ReconciliationExceptionResolutionSchema.validate(toJson());
}

/// Validator for [ReconciliationExceptionChange] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ReconciliationExceptionChangeSchema {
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
    if (json.containsKey('exceptionId')) {
      final value163 = json['exceptionId'];
      if (value163 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'exceptionId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value163.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'exceptionId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value163.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'exceptionId'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'exceptionId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('changed')) {
      final value164 = json['changed'];
      if (value164 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'changed'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'changed'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'exceptionId', 'changed'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ReconciliationExceptionChange] against its contract.
extension ReconciliationExceptionChangeValidation
    on ReconciliationExceptionChange {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      ReconciliationExceptionChangeSchema.validate(toJson());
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
      final value165 = json['flag'];
      if (value165 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'flag'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value165.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'flag'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value165.length > 100) {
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
      final value166 = json['enabled'];
      if (value166 is! bool) {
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
      final value167 = json['rolloutPercent'];
      if (value167 is! num ||
          !value167.isFinite ||
          value167 != value167.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'rolloutPercent'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value167 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'rolloutPercent'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value167 > 100) {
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
      final value168 = json['users'];
      if (value168 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'users'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value168.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'users'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i169 = 0; i169 < value168.length; i169++) {
          final item170 = value168[i169];
          if (item170 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'users'), '$i169'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item170.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'users'), '$i169'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item170.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'users'), '$i169'),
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
      final value171 = json['tenants'];
      if (value171 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'tenants'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value171.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'tenants'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i172 = 0; i172 < value171.length; i172++) {
          final item173 = value171[i172];
          if (item173 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'tenants'), '$i172'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item173.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'tenants'), '$i172'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item173.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'tenants'), '$i172'),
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
      final value174 = json['plans'];
      if (value174 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'plans'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value174.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'plans'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i175 = 0; i175 < value174.length; i175++) {
          final item176 = value174[i175];
          if (item176 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'plans'), '$i175'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item176.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'plans'), '$i175'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item176.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'plans'), '$i175'),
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
      final value177 = json['groups'];
      if (value177 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'groups'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value177.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'groups'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i178 = 0; i178 < value177.length; i178++) {
          final item179 = value177[i178];
          if (item179 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'groups'), '$i178'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item179.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groups'), '$i178'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item179.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groups'), '$i178'),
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
      final value180 = json['variant'];
      if (value180 != null) {
        if (value180 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'variant'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value180.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'variant'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value180.length > 100) {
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
      final value181 = json['flag'];
      if (value181 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'flag'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value181.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'flag'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value181.length > 100) {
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
      final value182 = json['enabled'];
      if (value182 is! bool) {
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
      final value183 = json['rolloutPercent'];
      if (value183 is! num ||
          !value183.isFinite ||
          value183 != value183.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'rolloutPercent'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value183 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'rolloutPercent'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value183 > 100) {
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
      final value184 = json['users'];
      if (value184 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'users'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value184.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'users'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i185 = 0; i185 < value184.length; i185++) {
          final item186 = value184[i185];
          if (item186 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'users'), '$i185'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item186.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'users'), '$i185'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item186.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'users'), '$i185'),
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
      final value187 = json['tenants'];
      if (value187 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'tenants'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value187.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'tenants'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i188 = 0; i188 < value187.length; i188++) {
          final item189 = value187[i188];
          if (item189 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'tenants'), '$i188'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item189.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'tenants'), '$i188'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item189.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'tenants'), '$i188'),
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
      final value190 = json['plans'];
      if (value190 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'plans'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value190.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'plans'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i191 = 0; i191 < value190.length; i191++) {
          final item192 = value190[i191];
          if (item192 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'plans'), '$i191'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item192.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'plans'), '$i191'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item192.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'plans'), '$i191'),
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
      final value193 = json['groups'];
      if (value193 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'groups'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value193.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'groups'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i194 = 0; i194 < value193.length; i194++) {
          final item195 = value193[i194];
          if (item195 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'groups'), '$i194'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item195.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groups'), '$i194'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item195.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groups'), '$i194'),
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
      final value196 = json['variant'];
      if (value196 != null) {
        if (value196 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'variant'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value196.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'variant'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value196.length > 100) {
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
      final value197 = json['source'];
      if (value197 is! String ||
          !const <String>{'configured', 'stored'}.contains(value197)) {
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
      final value198 = json['editable'];
      if (value198 is! bool) {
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
      final value199 = json['flags'];
      if (value199 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'flags'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value199.length > 400) {
          addFieldError(
            errors,
            joinPath(path, 'flags'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i200 = 0; i200 < value199.length; i200++) {
          final item201 = value199[i200];
          FeatureFlagSettingSchema.check(
            item201,
            joinPath(joinPath(path, 'flags'), '$i200'),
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
      final value202 = json['flag'];
      if (value202 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'flag'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value202.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'flag'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value202.length > 100) {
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
      final value203 = json['flag'];
      if (value203 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'flag'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value203.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'flag'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value203.length > 100) {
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
      final value204 = json['change'];
      if (value204 is! String ||
          !const <String>{
            'saved',
            'removed',
            'not_found',
            'read_only',
            'limit_reached',
          }.contains(value204)) {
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
      final value205 = json['apiBaseUrl'];
      if (value205 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'apiBaseUrl'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value205.length > 2048) {
          addFieldError(
            errors,
            joinPath(path, 'apiBaseUrl'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    if (json.containsKey('region')) {
      final value206 = json['region'];
      if (value206 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'region'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value206.length > 64) {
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

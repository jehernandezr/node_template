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
      final value79 = json['queue'];
      if (value79 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'queue'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value79.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'queue'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value79.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'queue'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern4.hasMatch(value79)) {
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
      final value80 = json['messages'];
      if (value80 is! num ||
          !value80.isFinite ||
          value80 != value80.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'messages'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value80 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'messages'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value80 > 9007199254740991) {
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
      final value81 = json['queues'];
      if (value81 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'queues'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        for (var i82 = 0; i82 < value81.length; i82++) {
          final item83 = value81[i82];
          DeadLetterQueueSummarySchema.check(
            item83,
            joinPath(joinPath(path, 'queues'), '$i82'),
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
      final value84 = json['messageId'];
      if (value84 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'messageId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value84.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'messageId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value84.length > 200) {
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
      final value85 = json['type'];
      if (value85 != null) {
        if (value85 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'type'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value85.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'type'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value85.length > 200) {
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
    if (json.containsKey('errorCode')) {
      final value87 = json['errorCode'];
      if (value87 != null) {
        if (value87 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'errorCode'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value87.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'errorCode'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value87.length > 200) {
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
      final value88 = json['receiveCount'];
      if (value88 is! num ||
          !value88.isFinite ||
          value88 != value88.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'receiveCount'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value88 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'receiveCount'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value88 > 9007199254740991) {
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
      final value89 = json['sentAt'];
      if (value89 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sentAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value89)) {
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
      final value90 = json['queue'];
      if (value90 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'queue'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value90.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'queue'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value90.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'queue'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern4.hasMatch(value90)) {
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
      final value91 = json['messages'];
      if (value91 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'messages'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value91.length > 10) {
          addFieldError(
            errors,
            joinPath(path, 'messages'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i92 = 0; i92 < value91.length; i92++) {
          final item93 = value91[i92];
          DeadLetteredMessageSchema.check(
            item93,
            joinPath(joinPath(path, 'messages'), '$i92'),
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
      final value94 = json['queue'];
      if (value94 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'queue'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value94.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'queue'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value94.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'queue'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern4.hasMatch(value94)) {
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
      final value95 = json['moved'];
      if (value95 is! num ||
          !value95.isFinite ||
          value95 != value95.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'moved'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value95 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'moved'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value95 > 9007199254740991) {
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
      final value96 = json['runId'];
      if (value96 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'runId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value96.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'runId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value96.length > 200) {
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
    if (json.containsKey('trigger')) {
      final value98 = json['trigger'];
      if (value98 is! String ||
          !const <String>{'schedule', 'manual'}.contains(value98)) {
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
      final value99 = json['result'];
      if (value99 is! String ||
          !const <String>{'succeeded', 'failed'}.contains(value99)) {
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
      final value100 = json['startedAt'];
      if (value100 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'startedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value100)) {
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
      final value101 = json['finishedAt'];
      if (value101 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'finishedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value101)) {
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
      final value102 = json['failedItems'];
      if (value102 is! num ||
          !value102.isFinite ||
          value102 != value102.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'failedItems'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value102 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'failedItems'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value102 > 9007199254740991) {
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
      final value103 = json['error'];
      if (value103 != null) {
        if (value103 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'error'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value103.length > 1000) {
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
      final value104 = json['name'];
      if (value104 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value104.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'name'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value104.length > 200) {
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
      final value105 = json['scheduleKind'];
      if (value105 is! String ||
          !const <String>{'interval', 'cron'}.contains(value105)) {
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
      final value106 = json['everyMs'];
      if (value106 != null) {
        if (value106 is! num ||
            !value106.isFinite ||
            value106 != value106.roundToDouble()) {
          addFieldError(
            errors,
            joinPath(path, 'everyMs'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value106 <= 0) {
            addFieldError(
              errors,
              joinPath(path, 'everyMs'),
              PlatformErrorCode.validationTooSmall.code,
            );
          }
          if (value106 > 9007199254740991) {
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
      final value107 = json['cron'];
      if (value107 != null) {
        if (value107 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'cron'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value107.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'cron'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value107.length > 200) {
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
      final value108 = json['exclusive'];
      if (value108 is! bool) {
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
      final value109 = json['lastRun'];
      if (value109 != null) {
        ScheduledJobRunSchema.check(
          value109,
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
      final value110 = json['jobs'];
      if (value110 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'jobs'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value110.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'jobs'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i111 = 0; i111 < value110.length; i111++) {
          final item112 = value110[i111];
          ScheduledJobSchema.check(
            item112,
            joinPath(joinPath(path, 'jobs'), '$i111'),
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
      final value113 = json['job'];
      if (value113 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'job'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value113.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'job'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value113.length > 200) {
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
      final value114 = json['job'];
      if (value114 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'job'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value114.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'job'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value114.length > 200) {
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
      final value115 = json['runs'];
      if (value115 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'runs'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value115.length > 50) {
          addFieldError(
            errors,
            joinPath(path, 'runs'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i116 = 0; i116 < value115.length; i116++) {
          final item117 = value115[i116];
          ScheduledJobRunSchema.check(
            item117,
            joinPath(joinPath(path, 'runs'), '$i116'),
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
      final value118 = json['job'];
      if (value118 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'job'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value118.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'job'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value118.length > 200) {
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
      final value119 = json['start'];
      if (value119 is! String ||
          !const <String>{
            'started',
            'already_running',
            'unknown_job',
          }.contains(value119)) {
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
      final value120 = json['jobId'];
      if (value120 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'jobId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value120.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'jobId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value120.length > 200) {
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
      final value121 = json['kind'];
      if (value121 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'kind'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value121.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'kind'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value121.length > 200) {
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
      final value122 = json['key'];
      if (value122 != null) {
        if (value122 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'key'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value122.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'key'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value122.length > 200) {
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
      final value123 = json['state'];
      if (value123 is! String ||
          !const <String>{
            'queued',
            'running',
            'succeeded',
            'failed',
            'cancelled',
          }.contains(value123)) {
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
      final value124 = json['done'];
      if (value124 is! num ||
          !value124.isFinite ||
          value124 != value124.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'done'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value124 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'done'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value124 > 9007199254740991) {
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
      final value125 = json['total'];
      if (value125 != null) {
        if (value125 is! num ||
            !value125.isFinite ||
            value125 != value125.roundToDouble()) {
          addFieldError(
            errors,
            joinPath(path, 'total'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value125 < 0) {
            addFieldError(
              errors,
              joinPath(path, 'total'),
              PlatformErrorCode.validationTooSmall.code,
            );
          }
          if (value125 > 9007199254740991) {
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
      final value126 = json['attempts'];
      if (value126 is! num ||
          !value126.isFinite ||
          value126 != value126.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'attempts'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value126 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'attempts'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value126 > 9007199254740991) {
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
      final value127 = json['cancelRequested'];
      if (value127 is! bool) {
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
      final value128 = json['lastError'];
      if (value128 != null) {
        if (value128 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'lastError'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value128.length > 1000) {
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
      final value129 = json['createdAt'];
      if (value129 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'createdAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value129)) {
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
      final value130 = json['heartbeatAt'];
      if (value130 != null) {
        if (value130 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'heartbeatAt'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (!_pattern3.hasMatch(value130)) {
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
      final value131 = json['finishedAt'];
      if (value131 != null) {
        if (value131 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'finishedAt'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (!_pattern3.hasMatch(value131)) {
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
      final value132 = json['jobs'];
      if (value132 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'jobs'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value132.length > 50) {
          addFieldError(
            errors,
            joinPath(path, 'jobs'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i133 = 0; i133 < value132.length; i133++) {
          final item134 = value132[i133];
          LongJobSchema.check(
            item134,
            joinPath(joinPath(path, 'jobs'), '$i133'),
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
      final value135 = json['jobId'];
      if (value135 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'jobId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value135.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'jobId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value135.length > 200) {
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
      final value136 = json['jobId'];
      if (value136 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'jobId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value136.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'jobId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value136.length > 200) {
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
      final value137 = json['cancelled'];
      if (value137 is! bool) {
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
      final value138 = json['exceptionId'];
      if (value138 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'exceptionId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value138.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'exceptionId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value138.length > 200) {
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
      final value139 = json['run'];
      if (value139 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'run'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value139.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'run'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value139.length > 200) {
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
      final value140 = json['side'];
      if (value140 is! String ||
          !const <String>{'internal', 'external'}.contains(value140)) {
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
      final value141 = json['movementId'];
      if (value141 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'movementId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value141.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'movementId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value141.length > 200) {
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
      final value142 = json['amount'];
      if (value142 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'amount'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern5.hasMatch(value142)) {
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
      final value143 = json['currency'];
      if (value143 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'currency'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value143)) {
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
      final value144 = json['movementDate'];
      if (value144 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'movementDate'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value144)) {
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
      final value145 = json['reference'];
      if (value145 != null) {
        if (value145 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'reference'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value145.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'reference'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value145.length > 200) {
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
      final value146 = json['counterparty'];
      if (value146 != null) {
        if (value146 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'counterparty'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value146.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'counterparty'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value146.length > 200) {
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
      final value147 = json['state'];
      if (value147 is! String ||
          !const <String>{'open', 'resolved'}.contains(value147)) {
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
      final value148 = json['ownerId'];
      if (value148 != null) {
        if (value148 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'ownerId'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value148.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'ownerId'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value148.length > 200) {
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
      final value149 = json['resolution'];
      if (value149 != null) {
        if (value149 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'resolution'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value149.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'resolution'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value149.length > 1000) {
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
      final value150 = json['resolvedBy'];
      if (value150 != null) {
        if (value150 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'resolvedBy'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value150.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'resolvedBy'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value150.length > 200) {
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
      final value151 = json['createdAt'];
      if (value151 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'createdAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern3.hasMatch(value151)) {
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
      final value152 = json['resolvedAt'];
      if (value152 != null) {
        if (value152 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'resolvedAt'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (!_pattern3.hasMatch(value152)) {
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
      final value153 = json['exceptions'];
      if (value153 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'exceptions'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value153.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'exceptions'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i154 = 0; i154 < value153.length; i154++) {
          final item155 = value153[i154];
          ReconciliationExceptionSchema.check(
            item155,
            joinPath(joinPath(path, 'exceptions'), '$i154'),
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
      final value156 = json['exceptionId'];
      if (value156 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'exceptionId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value156.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'exceptionId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value156.length > 200) {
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
      final value157 = json['ownerId'];
      if (value157 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'ownerId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value157.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'ownerId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value157.length > 200) {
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
    if (json.containsKey('resolvedBy')) {
      final value159 = json['resolvedBy'];
      if (value159 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'resolvedBy'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value159.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'resolvedBy'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value159.length > 200) {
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
      final value160 = json['resolution'];
      if (value160 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'resolution'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value160.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'resolution'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value160.length > 1000) {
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
      final value161 = json['exceptionId'];
      if (value161 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'exceptionId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value161.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'exceptionId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value161.length > 200) {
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
      final value162 = json['changed'];
      if (value162 is! bool) {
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
      final value163 = json['flag'];
      if (value163 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'flag'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value163.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'flag'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value163.length > 100) {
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
      final value164 = json['enabled'];
      if (value164 is! bool) {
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
      final value165 = json['rolloutPercent'];
      if (value165 is! num ||
          !value165.isFinite ||
          value165 != value165.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'rolloutPercent'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value165 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'rolloutPercent'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value165 > 100) {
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
      final value166 = json['users'];
      if (value166 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'users'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value166.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'users'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i167 = 0; i167 < value166.length; i167++) {
          final item168 = value166[i167];
          if (item168 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'users'), '$i167'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item168.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'users'), '$i167'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item168.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'users'), '$i167'),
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
      final value169 = json['tenants'];
      if (value169 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'tenants'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value169.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'tenants'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i170 = 0; i170 < value169.length; i170++) {
          final item171 = value169[i170];
          if (item171 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'tenants'), '$i170'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item171.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'tenants'), '$i170'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item171.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'tenants'), '$i170'),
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
      final value172 = json['plans'];
      if (value172 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'plans'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value172.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'plans'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i173 = 0; i173 < value172.length; i173++) {
          final item174 = value172[i173];
          if (item174 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'plans'), '$i173'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item174.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'plans'), '$i173'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item174.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'plans'), '$i173'),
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
      final value175 = json['groups'];
      if (value175 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'groups'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value175.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'groups'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i176 = 0; i176 < value175.length; i176++) {
          final item177 = value175[i176];
          if (item177 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'groups'), '$i176'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item177.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groups'), '$i176'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item177.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groups'), '$i176'),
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
      final value178 = json['variant'];
      if (value178 != null) {
        if (value178 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'variant'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value178.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'variant'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value178.length > 100) {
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
      final value179 = json['flag'];
      if (value179 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'flag'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value179.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'flag'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value179.length > 100) {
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
      final value180 = json['enabled'];
      if (value180 is! bool) {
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
      final value181 = json['rolloutPercent'];
      if (value181 is! num ||
          !value181.isFinite ||
          value181 != value181.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'rolloutPercent'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value181 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'rolloutPercent'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value181 > 100) {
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
      final value182 = json['users'];
      if (value182 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'users'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value182.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'users'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i183 = 0; i183 < value182.length; i183++) {
          final item184 = value182[i183];
          if (item184 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'users'), '$i183'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item184.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'users'), '$i183'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item184.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'users'), '$i183'),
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
      final value185 = json['tenants'];
      if (value185 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'tenants'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value185.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'tenants'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i186 = 0; i186 < value185.length; i186++) {
          final item187 = value185[i186];
          if (item187 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'tenants'), '$i186'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item187.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'tenants'), '$i186'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item187.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'tenants'), '$i186'),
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
      final value188 = json['plans'];
      if (value188 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'plans'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value188.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'plans'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i189 = 0; i189 < value188.length; i189++) {
          final item190 = value188[i189];
          if (item190 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'plans'), '$i189'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item190.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'plans'), '$i189'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item190.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'plans'), '$i189'),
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
      final value191 = json['groups'];
      if (value191 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'groups'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value191.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'groups'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i192 = 0; i192 < value191.length; i192++) {
          final item193 = value191[i192];
          if (item193 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'groups'), '$i192'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item193.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groups'), '$i192'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item193.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groups'), '$i192'),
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
      final value194 = json['variant'];
      if (value194 != null) {
        if (value194 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'variant'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value194.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'variant'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value194.length > 100) {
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
      final value195 = json['source'];
      if (value195 is! String ||
          !const <String>{'configured', 'stored'}.contains(value195)) {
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
      final value196 = json['editable'];
      if (value196 is! bool) {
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
      final value197 = json['flags'];
      if (value197 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'flags'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value197.length > 400) {
          addFieldError(
            errors,
            joinPath(path, 'flags'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i198 = 0; i198 < value197.length; i198++) {
          final item199 = value197[i198];
          FeatureFlagSettingSchema.check(
            item199,
            joinPath(joinPath(path, 'flags'), '$i198'),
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
      final value200 = json['flag'];
      if (value200 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'flag'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value200.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'flag'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value200.length > 100) {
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
      final value201 = json['flag'];
      if (value201 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'flag'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value201.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'flag'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value201.length > 100) {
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
      final value202 = json['change'];
      if (value202 is! String ||
          !const <String>{
            'saved',
            'removed',
            'not_found',
            'read_only',
            'limit_reached',
          }.contains(value202)) {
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
      final value203 = json['apiBaseUrl'];
      if (value203 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'apiBaseUrl'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value203.length > 2048) {
          addFieldError(
            errors,
            joinPath(path, 'apiBaseUrl'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    if (json.containsKey('region')) {
      final value204 = json['region'];
      if (value204 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'region'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value204.length > 64) {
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

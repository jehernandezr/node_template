// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import '../../backoffice_api/types/backoffice_api_types.dart';
import '../../billing/schemas/billing_schemas.dart';
import '../../core/core.dart';
import '../../identity/schemas/identity_schemas.dart';
import '../../platform/enums/platform_enums.dart';
import '../../platform/schemas/platform_schemas.dart';

final _pattern0 = RegExp('^[A-Za-z0-9_-]+\$');
final _pattern1 = RegExp(
  '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\$',
);
final _pattern2 = RegExp('^[a-z0-9-]+\$');

/// Validator for [ListCompaniesRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ListCompaniesRequestSchema {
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
    if (json.containsKey('status')) {
      final value0 = json['status'];
      if (value0 is! String ||
          !const <String>{
            'provisioning',
            'active',
            'suspended',
            'deleting',
          }.contains(value0)) {
        addFieldError(
          errors,
          joinPath(path, 'status'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    }
    if (json.containsKey('q')) {
      final value1 = json['q'];
      if (value1 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'q'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value1.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'q'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value1.length > 120) {
          addFieldError(
            errors,
            joinPath(path, 'q'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    if (json.containsKey('limit')) {
      final value2 = json['limit'];
      if (value2 is! num ||
          !value2.isFinite ||
          value2 != value2.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'limit'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value2 < 1) {
          addFieldError(
            errors,
            joinPath(path, 'limit'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value2 > 100) {
          addFieldError(
            errors,
            joinPath(path, 'limit'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    }
    if (json.containsKey('after')) {
      final value3 = json['after'];
      if (value3 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'after'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value3.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'after'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value3.length > 512) {
          addFieldError(
            errors,
            joinPath(path, 'after'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern0.hasMatch(value3)) {
          addFieldError(
            errors,
            joinPath(path, 'after'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    }
    for (final key in json.keys) {
      if (!const <String>{'status', 'q', 'limit', 'after'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ListCompaniesRequest] against its contract.
extension ListCompaniesRequestValidation on ListCompaniesRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ListCompaniesRequestSchema.validate(toJson());
}

/// Validator for [CompanyPage] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CompanyPageSchema {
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
    if (json.containsKey('items')) {
      final value4 = json['items'];
      if (value4 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value4.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'items'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i5 = 0; i5 < value4.length; i5++) {
          final item6 = value4[i5];
          TenantListItemSchema.check(
            item6,
            joinPath(joinPath(path, 'items'), '$i5'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'items'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('nextCursor')) {
      final value7 = json['nextCursor'];
      if (value7 != null) {
        if (value7 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'nextCursor'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value7.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value7.length > 512) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
          if (!_pattern0.hasMatch(value7)) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationInvalidFormat.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'nextCursor'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('partial')) {
      final value8 = json['partial'];
      if (value8 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'partial'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'partial'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [CompanyPage] against its contract.
extension CompanyPageValidation on CompanyPage {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CompanyPageSchema.validate(toJson());
}

/// Validator for [ChangeCompanyStatusRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ChangeCompanyStatusRequestSchema {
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
      final value9 = json['tenantId'];
      if (value9 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value9)) {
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
    if (json.containsKey('reason')) {
      final value10 = json['reason'];
      if (value10 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'reason'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value10.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value10.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'reason'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'tenantId', 'reason'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ChangeCompanyStatusRequest] against its contract.
extension ChangeCompanyStatusRequestValidation on ChangeCompanyStatusRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      ChangeCompanyStatusRequestSchema.validate(toJson());
}

/// Validator for [RevokeMemberSessionsRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RevokeMemberSessionsRequestSchema {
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
      final value11 = json['tenantId'];
      if (value11 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value11)) {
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
    if (json.containsKey('userId')) {
      final value12 = json['userId'];
      if (value12 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value12)) {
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
    for (final key in json.keys) {
      if (!const <String>{'tenantId', 'userId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [RevokeMemberSessionsRequest] against its contract.
extension RevokeMemberSessionsRequestValidation on RevokeMemberSessionsRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      RevokeMemberSessionsRequestSchema.validate(toJson());
}

/// Validator for [InterveneCompanySagaRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class InterveneCompanySagaRequestSchema {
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
      final value13 = json['tenantId'];
      if (value13 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value13)) {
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
    if (json.containsKey('sagaId')) {
      final value14 = json['sagaId'];
      if (value14 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'sagaId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value14)) {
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
    if (json.containsKey('intervention')) {
      final value15 = json['intervention'];
      if (value15 is! String ||
          !const <String>{'retry', 'compensate', 'resolve'}.contains(value15)) {
        addFieldError(
          errors,
          joinPath(path, 'intervention'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'intervention'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('reason')) {
      final value16 = json['reason'];
      if (value16 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'reason'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value16.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value16.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'reason'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'tenantId',
        'sagaId',
        'intervention',
        'reason',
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

/// Validation of [InterveneCompanySagaRequest] against its contract.
extension InterveneCompanySagaRequestValidation on InterveneCompanySagaRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      InterveneCompanySagaRequestSchema.validate(toJson());
}

/// Validator for [MoveCompanyRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class MoveCompanyRequestSchema {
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
      final value17 = json['tenantId'];
      if (value17 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value17)) {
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
      final value18 = json['targetGroup'];
      if (value18 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'targetGroup'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value18.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'targetGroup'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value18.length > 64) {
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
    if (json.containsKey('reason')) {
      final value19 = json['reason'];
      if (value19 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'reason'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value19.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value19.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'reason'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'tenantId', 'targetGroup', 'reason'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [MoveCompanyRequest] against its contract.
extension MoveCompanyRequestValidation on MoveCompanyRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => MoveCompanyRequestSchema.validate(toJson());
}

/// Validator for [DeleteCompanyRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DeleteCompanyRequestSchema {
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
      final value20 = json['tenantId'];
      if (value20 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value20)) {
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
    if (json.containsKey('reason')) {
      final value21 = json['reason'];
      if (value21 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'reason'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value21.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value21.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'reason'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'tenantId', 'reason'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [DeleteCompanyRequest] against its contract.
extension DeleteCompanyRequestValidation on DeleteCompanyRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => DeleteCompanyRequestSchema.validate(toJson());
}

/// Validator for [ListCompanyMoveTargetsRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ListCompanyMoveTargetsRequestSchema {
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
      final value22 = json['tenantId'];
      if (value22 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value22)) {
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

/// Validation of [ListCompanyMoveTargetsRequest] against its contract.
extension ListCompanyMoveTargetsRequestValidation
    on ListCompanyMoveTargetsRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      ListCompanyMoveTargetsRequestSchema.validate(toJson());
}

/// Validator for [CompanyStatus] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CompanyStatusSchema {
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
      final value23 = json['tenantId'];
      if (value23 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value23)) {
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
    if (json.containsKey('status')) {
      final value24 = json['status'];
      if (value24 is! String ||
          !const <String>{
            'provisioning',
            'active',
            'suspended',
            'deleting',
          }.contains(value24)) {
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
    for (final key in json.keys) {
      if (!const <String>{'tenantId', 'status'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CompanyStatus] against its contract.
extension CompanyStatusValidation on CompanyStatus {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CompanyStatusSchema.validate(toJson());
}

/// Validator for [GetCompanyConsoleRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class GetCompanyConsoleRequestSchema {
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
      final value25 = json['tenantId'];
      if (value25 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value25)) {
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

/// Validation of [GetCompanyConsoleRequest] against its contract.
extension GetCompanyConsoleRequestValidation on GetCompanyConsoleRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      GetCompanyConsoleRequestSchema.validate(toJson());
}

/// Validator for [CompanyServicePlacement] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CompanyServicePlacementSchema {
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
    if (json.containsKey('service')) {
      final value26 = json['service'];
      if (value26 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value26.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value26.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'service'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('available')) {
      final value27 = json['available'];
      if (value27 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'available'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'available'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('placement')) {
      final value28 = json['placement'];
      if (value28 != null) {
        TenantDirectoryPlacementSchema.check(
          value28,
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
      if (!const <String>{'service', 'available', 'placement'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CompanyServicePlacement] against its contract.
extension CompanyServicePlacementValidation on CompanyServicePlacement {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      CompanyServicePlacementSchema.validate(toJson());
}

/// Validator for [CompanyServiceSagas] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CompanyServiceSagasSchema {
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
    if (json.containsKey('service')) {
      final value29 = json['service'];
      if (value29 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value29.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value29.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'service'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('available')) {
      final value30 = json['available'];
      if (value30 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'available'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'available'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('sagas')) {
      final value31 = json['sagas'];
      if (value31 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'sagas'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value31.length > 50) {
          addFieldError(
            errors,
            joinPath(path, 'sagas'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i32 = 0; i32 < value31.length; i32++) {
          final item33 = value31[i32];
          TenantSagaSchema.check(
            item33,
            joinPath(joinPath(path, 'sagas'), '$i32'),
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
      if (!const <String>{'service', 'available', 'sagas'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CompanyServiceSagas] against its contract.
extension CompanyServiceSagasValidation on CompanyServiceSagas {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CompanyServiceSagasSchema.validate(toJson());
}

/// Validator for [CompanyProfile] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CompanyProfileSchema {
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
    if (json.containsKey('available')) {
      final value34 = json['available'];
      if (value34 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'available'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'available'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('tenant')) {
      final value35 = json['tenant'];
      if (value35 != null) {
        TenantSummarySchema.check(
          value35,
          joinPath(path, 'tenant'),
          errors,
          acceptUnknownEnums: acceptUnknownEnums,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenant'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'available', 'tenant'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CompanyProfile] against its contract.
extension CompanyProfileValidation on CompanyProfile {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CompanyProfileSchema.validate(toJson());
}

/// Validator for [CompanyBilling] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CompanyBillingSchema {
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
    if (json.containsKey('available')) {
      final value36 = json['available'];
      if (value36 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'available'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'available'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('summary')) {
      final value37 = json['summary'];
      if (value37 != null) {
        TenantBillingSummarySchema.check(
          value37,
          joinPath(path, 'summary'),
          errors,
          acceptUnknownEnums: acceptUnknownEnums,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'summary'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'available', 'summary'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CompanyBilling] against its contract.
extension CompanyBillingValidation on CompanyBilling {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CompanyBillingSchema.validate(toJson());
}

/// Validator for [CompanyConsole] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CompanyConsoleSchema {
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
      final value38 = json['tenantId'];
      if (value38 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value38)) {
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
    if (json.containsKey('company')) {
      final value39 = json['company'];
      CompanyProfileSchema.check(
        value39,
        joinPath(path, 'company'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    } else {
      addFieldError(
        errors,
        joinPath(path, 'company'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('placements')) {
      final value40 = json['placements'];
      if (value40 != null) {
        if (value40 is! List) {
          addFieldError(
            errors,
            joinPath(path, 'placements'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          for (var i41 = 0; i41 < value40.length; i41++) {
            final item42 = value40[i41];
            CompanyServicePlacementSchema.check(
              item42,
              joinPath(joinPath(path, 'placements'), '$i41'),
              errors,
              acceptUnknownEnums: acceptUnknownEnums,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'placements'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('sagas')) {
      final value43 = json['sagas'];
      if (value43 != null) {
        if (value43 is! List) {
          addFieldError(
            errors,
            joinPath(path, 'sagas'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          for (var i44 = 0; i44 < value43.length; i44++) {
            final item45 = value43[i44];
            CompanyServiceSagasSchema.check(
              item45,
              joinPath(joinPath(path, 'sagas'), '$i44'),
              errors,
              acceptUnknownEnums: acceptUnknownEnums,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'sagas'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('billing')) {
      final value46 = json['billing'];
      if (value46 != null) {
        CompanyBillingSchema.check(
          value46,
          joinPath(path, 'billing'),
          errors,
          acceptUnknownEnums: acceptUnknownEnums,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'billing'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'tenantId',
        'company',
        'placements',
        'sagas',
        'billing',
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

/// Validation of [CompanyConsole] against its contract.
extension CompanyConsoleValidation on CompanyConsole {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => CompanyConsoleSchema.validate(toJson());
}

/// Validator for [ServiceScheduledJobs] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ServiceScheduledJobsSchema {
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
    if (json.containsKey('service')) {
      final value47 = json['service'];
      if (value47 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value47.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value47.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'service'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('available')) {
      final value48 = json['available'];
      if (value48 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'available'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'available'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('jobs')) {
      final value49 = json['jobs'];
      if (value49 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'jobs'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value49.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'jobs'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i50 = 0; i50 < value49.length; i50++) {
          final item51 = value49[i50];
          ScheduledJobSchema.check(
            item51,
            joinPath(joinPath(path, 'jobs'), '$i50'),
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
      if (!const <String>{'service', 'available', 'jobs'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ServiceScheduledJobs] against its contract.
extension ServiceScheduledJobsValidation on ServiceScheduledJobs {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ServiceScheduledJobsSchema.validate(toJson());
}

/// Validator for [ScheduledJobsOverview] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ScheduledJobsOverviewSchema {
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
    if (json.containsKey('services')) {
      final value52 = json['services'];
      if (value52 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'services'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value52.length > 16) {
          addFieldError(
            errors,
            joinPath(path, 'services'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i53 = 0; i53 < value52.length; i53++) {
          final item54 = value52[i53];
          ServiceScheduledJobsSchema.check(
            item54,
            joinPath(joinPath(path, 'services'), '$i53'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'services'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'services'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ScheduledJobsOverview] against its contract.
extension ScheduledJobsOverviewValidation on ScheduledJobsOverview {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ScheduledJobsOverviewSchema.validate(toJson());
}

/// Validator for [ServiceJobRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ServiceJobRequestSchema {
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
    if (json.containsKey('service')) {
      final value55 = json['service'];
      if (value55 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value55.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value55.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'service'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('job')) {
      final value56 = json['job'];
      if (value56 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'job'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value56.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'job'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value56.length > 200) {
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
      if (!const <String>{'service', 'job'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ServiceJobRequest] against its contract.
extension ServiceJobRequestValidation on ServiceJobRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ServiceJobRequestSchema.validate(toJson());
}

/// Validator for [RunServiceJobRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RunServiceJobRequestSchema {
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
    if (json.containsKey('service')) {
      final value57 = json['service'];
      if (value57 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value57.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value57.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'service'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('job')) {
      final value58 = json['job'];
      if (value58 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'job'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value58.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'job'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value58.length > 200) {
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
    if (json.containsKey('reason')) {
      final value59 = json['reason'];
      if (value59 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'reason'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value59.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value59.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'reason'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'service', 'job', 'reason'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [RunServiceJobRequest] against its contract.
extension RunServiceJobRequestValidation on RunServiceJobRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => RunServiceJobRequestSchema.validate(toJson());
}

/// Validator for [ServiceLongJobsRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ServiceLongJobsRequestSchema {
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
    if (json.containsKey('service')) {
      final value60 = json['service'];
      if (value60 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value60.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value60.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'service'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'service'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ServiceLongJobsRequest] against its contract.
extension ServiceLongJobsRequestValidation on ServiceLongJobsRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      ServiceLongJobsRequestSchema.validate(toJson());
}

/// Validator for [CancelServiceLongJobRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class CancelServiceLongJobRequestSchema {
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
    if (json.containsKey('service')) {
      final value61 = json['service'];
      if (value61 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value61.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value61.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'service'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('jobId')) {
      final value62 = json['jobId'];
      if (value62 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'jobId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value62.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'jobId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value62.length > 200) {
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
    if (json.containsKey('reason')) {
      final value63 = json['reason'];
      if (value63 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'reason'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value63.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value63.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'reason'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'service', 'jobId', 'reason'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [CancelServiceLongJobRequest] against its contract.
extension CancelServiceLongJobRequestValidation on CancelServiceLongJobRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      CancelServiceLongJobRequestSchema.validate(toJson());
}

/// Validator for [ServiceFeatureFlags] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ServiceFeatureFlagsSchema {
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
    if (json.containsKey('service')) {
      final value64 = json['service'];
      if (value64 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value64.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value64.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'service'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('editable')) {
      final value65 = json['editable'];
      if (value65 is! bool) {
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
      final value66 = json['flags'];
      if (value66 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'flags'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value66.length > 400) {
          addFieldError(
            errors,
            joinPath(path, 'flags'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i67 = 0; i67 < value66.length; i67++) {
          final item68 = value66[i67];
          FeatureFlagSettingSchema.check(
            item68,
            joinPath(joinPath(path, 'flags'), '$i67'),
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
      if (!const <String>{'service', 'editable', 'flags'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ServiceFeatureFlags] against its contract.
extension ServiceFeatureFlagsValidation on ServiceFeatureFlags {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ServiceFeatureFlagsSchema.validate(toJson());
}

/// Validator for [ServiceFlagsRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ServiceFlagsRequestSchema {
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
    if (json.containsKey('service')) {
      final value69 = json['service'];
      if (value69 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value69.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value69.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'service'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'service'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ServiceFlagsRequest] against its contract.
extension ServiceFlagsRequestValidation on ServiceFlagsRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => ServiceFlagsRequestSchema.validate(toJson());
}

/// Validator for [PutServiceFlagRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class PutServiceFlagRequestSchema {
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
      final value70 = json['flag'];
      if (value70 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'flag'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value70.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'flag'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value70.length > 100) {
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
      final value71 = json['enabled'];
      if (value71 is! bool) {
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
      final value72 = json['rolloutPercent'];
      if (value72 is! num ||
          !value72.isFinite ||
          value72 != value72.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'rolloutPercent'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value72 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'rolloutPercent'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value72 > 100) {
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
      final value73 = json['users'];
      if (value73 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'users'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value73.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'users'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i74 = 0; i74 < value73.length; i74++) {
          final item75 = value73[i74];
          if (item75 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'users'), '$i74'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item75.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'users'), '$i74'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item75.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'users'), '$i74'),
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
      final value76 = json['tenants'];
      if (value76 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'tenants'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value76.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'tenants'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i77 = 0; i77 < value76.length; i77++) {
          final item78 = value76[i77];
          if (item78 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'tenants'), '$i77'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item78.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'tenants'), '$i77'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item78.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'tenants'), '$i77'),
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
      final value79 = json['plans'];
      if (value79 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'plans'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value79.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'plans'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i80 = 0; i80 < value79.length; i80++) {
          final item81 = value79[i80];
          if (item81 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'plans'), '$i80'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item81.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'plans'), '$i80'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item81.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'plans'), '$i80'),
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
      final value82 = json['groups'];
      if (value82 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'groups'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value82.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'groups'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i83 = 0; i83 < value82.length; i83++) {
          final item84 = value82[i83];
          if (item84 is! String) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'groups'), '$i83'),
              PlatformErrorCode.validationInvalidType.code,
            );
          } else {
            if (item84.isEmpty) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groups'), '$i83'),
                PlatformErrorCode.validationTooShort.code,
              );
            }
            if (item84.length > 200) {
              addFieldError(
                errors,
                joinPath(joinPath(path, 'groups'), '$i83'),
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
      final value85 = json['variant'];
      if (value85 != null) {
        if (value85 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'variant'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value85.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'variant'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value85.length > 100) {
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
    if (json.containsKey('service')) {
      final value86 = json['service'];
      if (value86 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value86.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value86.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'service'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('reason')) {
      final value87 = json['reason'];
      if (value87 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'reason'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value87.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value87.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'reason'),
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
        'service',
        'reason',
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

/// Validation of [PutServiceFlagRequest] against its contract.
extension PutServiceFlagRequestValidation on PutServiceFlagRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => PutServiceFlagRequestSchema.validate(toJson());
}

/// Validator for [RemoveServiceFlagRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RemoveServiceFlagRequestSchema {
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
    if (json.containsKey('service')) {
      final value88 = json['service'];
      if (value88 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value88.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value88.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'service'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('flag')) {
      final value89 = json['flag'];
      if (value89 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'flag'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value89.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'flag'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value89.length > 100) {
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
    if (json.containsKey('reason')) {
      final value90 = json['reason'];
      if (value90 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'reason'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value90.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value90.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'reason'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'service', 'flag', 'reason'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [RemoveServiceFlagRequest] against its contract.
extension RemoveServiceFlagRequestValidation on RemoveServiceFlagRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      RemoveServiceFlagRequestSchema.validate(toJson());
}

/// Validator for [ServiceReconciliationExceptions] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ServiceReconciliationExceptionsSchema {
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
    if (json.containsKey('service')) {
      final value91 = json['service'];
      if (value91 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value91.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value91.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'service'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('available')) {
      final value92 = json['available'];
      if (value92 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'available'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'available'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('exceptions')) {
      final value93 = json['exceptions'];
      if (value93 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'exceptions'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value93.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'exceptions'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i94 = 0; i94 < value93.length; i94++) {
          final item95 = value93[i94];
          ReconciliationExceptionSchema.check(
            item95,
            joinPath(joinPath(path, 'exceptions'), '$i94'),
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
      if (!const <String>{'service', 'available', 'exceptions'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ServiceReconciliationExceptions] against its contract.
extension ServiceReconciliationExceptionsValidation
    on ServiceReconciliationExceptions {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      ServiceReconciliationExceptionsSchema.validate(toJson());
}

/// Validator for [ReconciliationOverview] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ReconciliationOverviewSchema {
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
    if (json.containsKey('services')) {
      final value96 = json['services'];
      if (value96 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'services'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value96.length > 16) {
          addFieldError(
            errors,
            joinPath(path, 'services'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i97 = 0; i97 < value96.length; i97++) {
          final item98 = value96[i97];
          ServiceReconciliationExceptionsSchema.check(
            item98,
            joinPath(joinPath(path, 'services'), '$i97'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'services'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'services'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [ReconciliationOverview] against its contract.
extension ReconciliationOverviewValidation on ReconciliationOverview {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      ReconciliationOverviewSchema.validate(toJson());
}

/// Validator for [AssignReconciliationExceptionRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AssignReconciliationExceptionRequestSchema {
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
    if (json.containsKey('service')) {
      final value99 = json['service'];
      if (value99 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value99.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value99.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'service'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('exceptionId')) {
      final value100 = json['exceptionId'];
      if (value100 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'exceptionId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value100.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'exceptionId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value100.length > 200) {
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
      final value101 = json['ownerId'];
      if (value101 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'ownerId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value101.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'ownerId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value101.length > 200) {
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
      if (!const <String>{'service', 'exceptionId', 'ownerId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [AssignReconciliationExceptionRequest] against its contract.
extension AssignReconciliationExceptionRequestValidation
    on AssignReconciliationExceptionRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      AssignReconciliationExceptionRequestSchema.validate(toJson());
}

/// Validator for [ResolveReconciliationExceptionRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class ResolveReconciliationExceptionRequestSchema {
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
    if (json.containsKey('service')) {
      final value102 = json['service'];
      if (value102 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'service'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value102.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value102.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'service'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'service'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('exceptionId')) {
      final value103 = json['exceptionId'];
      if (value103 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'exceptionId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value103.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'exceptionId'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value103.length > 200) {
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
    if (json.containsKey('resolution')) {
      final value104 = json['resolution'];
      if (value104 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'resolution'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value104.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'resolution'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value104.length > 1000) {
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
        'service',
        'exceptionId',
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

/// Validation of [ResolveReconciliationExceptionRequest] against its contract.
extension ResolveReconciliationExceptionRequestValidation
    on ResolveReconciliationExceptionRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      ResolveReconciliationExceptionRequestSchema.validate(toJson());
}

/// Validator for [DeadLetterQueueRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class DeadLetterQueueRequestSchema {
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
      final value105 = json['queue'];
      if (value105 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'queue'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value105.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'queue'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value105.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'queue'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern2.hasMatch(value105)) {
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
    for (final key in json.keys) {
      if (!const <String>{'queue'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [DeadLetterQueueRequest] against its contract.
extension DeadLetterQueueRequestValidation on DeadLetterQueueRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      DeadLetterQueueRequestSchema.validate(toJson());
}

/// Validator for [RegionOverview] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RegionOverviewSchema {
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
    if (json.containsKey('tenants')) {
      final value106 = json['tenants'];
      if (value106 is! num ||
          !value106.isFinite ||
          value106 != value106.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'tenants'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value106 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'tenants'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value106 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'tenants'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenants'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('tenantsPartial')) {
      final value107 = json['tenantsPartial'];
      if (value107 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'tenantsPartial'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'tenantsPartial'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('sagasNeedingIntervention')) {
      final value108 = json['sagasNeedingIntervention'];
      if (value108 is! num ||
          !value108.isFinite ||
          value108 != value108.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'sagasNeedingIntervention'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value108 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'sagasNeedingIntervention'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value108 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'sagasNeedingIntervention'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'sagasNeedingIntervention'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('deadLetterMessages')) {
      final value109 = json['deadLetterMessages'];
      if (value109 is! num ||
          !value109.isFinite ||
          value109 != value109.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'deadLetterMessages'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value109 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'deadLetterMessages'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value109 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'deadLetterMessages'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'deadLetterMessages'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'tenants',
        'tenantsPartial',
        'sagasNeedingIntervention',
        'deadLetterMessages',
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

/// Validation of [RegionOverview] against its contract.
extension RegionOverviewValidation on RegionOverview {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => RegionOverviewSchema.validate(toJson());
}

/// Validator for [RedriveDeadLetterQueueRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RedriveDeadLetterQueueRequestSchema {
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
      final value110 = json['queue'];
      if (value110 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'queue'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value110.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'queue'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value110.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'queue'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern2.hasMatch(value110)) {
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
    if (json.containsKey('reason')) {
      final value111 = json['reason'];
      if (value111 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'reason'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value111.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value111.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'reason'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'reason'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'queue', 'reason'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [RedriveDeadLetterQueueRequest] against its contract.
extension RedriveDeadLetterQueueRequestValidation
    on RedriveDeadLetterQueueRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      RedriveDeadLetterQueueRequestSchema.validate(toJson());
}

// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import '../../core/core.dart';
import '../../identity/schemas/identity_schemas.dart';
import '../../notifications/types/notifications_types.dart';
import '../../platform/enums/platform_enums.dart';
import '../../platform/schemas/platform_schemas.dart';

final _pattern0 = RegExp(
  '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\$',
);
final _pattern1 = RegExp(
  '^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(?:\\.\\d+)?(?:Z))\$',
);
final _pattern2 = RegExp('^[A-Za-z0-9_-]+\$');
final _pattern3 = RegExp('^([01]\\d|2[0-3]):[0-5]\\d\$');
final _pattern4 = RegExp(
  '^(?:[A-Za-z0-9_\'+\\-]+\\.)*[A-Za-z0-9_\'+\\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\\-]*\\.)+[A-Za-z]{2,}\$',
);
final _pattern5 = RegExp('^\\+[1-9]\\d{6,14}\$');
final _pattern6 = RegExp('^\\d{4,10}\$');

/// Validator for [NotificationCreatedPayload] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class NotificationCreatedPayloadSchema {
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
    if (json.containsKey('notificationId')) {
      final value0 = json['notificationId'];
      if (value0 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'notificationId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value0)) {
          addFieldError(
            errors,
            joinPath(path, 'notificationId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'notificationId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('tenantId')) {
      final value1 = json['tenantId'];
      if (value1 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value1)) {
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
    if (json.containsKey('type')) {
      final value2 = json['type'];
      if (value2 is! String ||
          !const <String>{
            'security_alert',
            'task_updated',
            'invoice_issued',
            'account_activity',
          }.contains(value2)) {
        addFieldError(
          errors,
          joinPath(path, 'type'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'type'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('channels')) {
      final value3 = json['channels'];
      if (value3 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'channels'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value3.length > 3) {
          addFieldError(
            errors,
            joinPath(path, 'channels'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i4 = 0; i4 < value3.length; i4++) {
          final item5 = value3[i4];
          if (item5 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{'in_app', 'push', 'email'}.contains(item5))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'channels'), '$i4'),
              PlatformErrorCode.validationInvalidEnum.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'channels'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('createdAt')) {
      final value6 = json['createdAt'];
      if (value6 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'createdAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value6)) {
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
  }
}

/// Validation of [NotificationCreatedPayload] against its contract.
extension NotificationCreatedPayloadValidation on NotificationCreatedPayload {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      NotificationCreatedPayloadSchema.validate(toJson());
}

/// Validator for [AppNotification] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class AppNotificationSchema {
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
    if (json.containsKey('id')) {
      final value7 = json['id'];
      if (value7 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'id'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value7)) {
          addFieldError(
            errors,
            joinPath(path, 'id'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'id'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('type')) {
      final value8 = json['type'];
      if (value8 is! String ||
          !const <String>{
            'security_alert',
            'task_updated',
            'invoice_issued',
            'account_activity',
          }.contains(value8)) {
        addFieldError(
          errors,
          joinPath(path, 'type'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'type'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('title')) {
      final value9 = json['title'];
      if (value9 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'title'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value9.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'title'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value9.length > 200) {
          addFieldError(
            errors,
            joinPath(path, 'title'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'title'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('body')) {
      final value10 = json['body'];
      if (value10 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'body'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value10.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'body'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value10.length > 1000) {
          addFieldError(
            errors,
            joinPath(path, 'body'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'body'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('createdAt')) {
      final value11 = json['createdAt'];
      if (value11 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'createdAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value11)) {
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
    if (json.containsKey('read')) {
      final value12 = json['read'];
      if (value12 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'read'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'read'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [AppNotification] against its contract.
extension AppNotificationValidation on AppNotification {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => AppNotificationSchema.validate(toJson());
}

/// Validator for [NotificationPage] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class NotificationPageSchema {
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
      final value13 = json['items'];
      if (value13 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'items'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value13.length > 100) {
          addFieldError(
            errors,
            joinPath(path, 'items'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i14 = 0; i14 < value13.length; i14++) {
          final item15 = value13[i14];
          AppNotificationSchema.check(
            item15,
            joinPath(joinPath(path, 'items'), '$i14'),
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
      final value16 = json['nextCursor'];
      if (value16 != null) {
        if (value16 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'nextCursor'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value16.isEmpty) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooShort.code,
            );
          }
          if (value16.length > 512) {
            addFieldError(
              errors,
              joinPath(path, 'nextCursor'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
          if (!_pattern2.hasMatch(value16)) {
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
  }
}

/// Validation of [NotificationPage] against its contract.
extension NotificationPageValidation on NotificationPage {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => NotificationPageSchema.validate(toJson());
}

/// Validator for [UnreadCount] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class UnreadCountSchema {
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
    if (json.containsKey('count')) {
      final value17 = json['count'];
      if (value17 is! num ||
          !value17.isFinite ||
          value17 != value17.roundToDouble()) {
        addFieldError(
          errors,
          joinPath(path, 'count'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value17 < 0) {
          addFieldError(
            errors,
            joinPath(path, 'count'),
            PlatformErrorCode.validationTooSmall.code,
          );
        }
        if (value17 > 9007199254740991) {
          addFieldError(
            errors,
            joinPath(path, 'count'),
            PlatformErrorCode.validationTooLarge.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'count'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [UnreadCount] against its contract.
extension UnreadCountValidation on UnreadCount {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => UnreadCountSchema.validate(toJson());
}

/// Validator for [MarkNotificationReadRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class MarkNotificationReadRequestSchema {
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
    if (json.containsKey('notificationId')) {
      final value18 = json['notificationId'];
      if (value18 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'notificationId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value18)) {
          addFieldError(
            errors,
            joinPath(path, 'notificationId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'notificationId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'notificationId'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [MarkNotificationReadRequest] against its contract.
extension MarkNotificationReadRequestValidation on MarkNotificationReadRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      MarkNotificationReadRequestSchema.validate(toJson());
}

/// Validator for [NotificationPreferenceEntry] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class NotificationPreferenceEntrySchema {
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
      final value19 = json['type'];
      if (value19 is! String ||
          !const <String>{
            'security_alert',
            'task_updated',
            'invoice_issued',
            'account_activity',
          }.contains(value19)) {
        addFieldError(
          errors,
          joinPath(path, 'type'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'type'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('channels')) {
      final value20 = json['channels'];
      if (value20 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'channels'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value20.length > 3) {
          addFieldError(
            errors,
            joinPath(path, 'channels'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i21 = 0; i21 < value20.length; i21++) {
          final item22 = value20[i21];
          if (item22 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{
                    'in_app',
                    'push',
                    'email',
                  }.contains(item22))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'channels'), '$i21'),
              PlatformErrorCode.validationInvalidEnum.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'channels'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [NotificationPreferenceEntry] against its contract.
extension NotificationPreferenceEntryValidation on NotificationPreferenceEntry {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      NotificationPreferenceEntrySchema.validate(toJson());
}

/// Validator for [NotificationPreferences] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class NotificationPreferencesSchema {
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
    if (json.containsKey('enabled')) {
      final value23 = json['enabled'];
      if (value23 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'enabled'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value23.length > 4) {
          addFieldError(
            errors,
            joinPath(path, 'enabled'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i24 = 0; i24 < value23.length; i24++) {
          final item25 = value23[i24];
          NotificationPreferenceEntrySchema.check(
            item25,
            joinPath(joinPath(path, 'enabled'), '$i24'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'enabled'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('quietStart')) {
      final value26 = json['quietStart'];
      if (value26 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'quietStart'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value26.length < 5) {
          addFieldError(
            errors,
            joinPath(path, 'quietStart'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value26.length > 5) {
          addFieldError(
            errors,
            joinPath(path, 'quietStart'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value26)) {
          addFieldError(
            errors,
            joinPath(path, 'quietStart'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'quietStart'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('quietEnd')) {
      final value27 = json['quietEnd'];
      if (value27 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'quietEnd'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value27.length < 5) {
          addFieldError(
            errors,
            joinPath(path, 'quietEnd'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value27.length > 5) {
          addFieldError(
            errors,
            joinPath(path, 'quietEnd'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern3.hasMatch(value27)) {
          addFieldError(
            errors,
            joinPath(path, 'quietEnd'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'quietEnd'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('timezone')) {
      final value28 = json['timezone'];
      if (value28 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'timezone'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value28.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'timezone'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value28.length > 64) {
          addFieldError(
            errors,
            joinPath(path, 'timezone'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'timezone'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'enabled',
        'quietStart',
        'quietEnd',
        'timezone',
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

/// Validation of [NotificationPreferences] against its contract.
extension NotificationPreferencesValidation on NotificationPreferences {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      NotificationPreferencesSchema.validate(toJson());
}

/// Validator for [TemplateParameterValue] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class TemplateParameterValueSchema {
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
      final value29 = json['name'];
      if (value29 is! String ||
          !const <String>{
            'code',
            'link',
            'display_name',
            'tenant_name',
            'reference',
            'available_at',
          }.contains(value29)) {
        addFieldError(
          errors,
          joinPath(path, 'name'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'name'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('value')) {
      final value30 = json['value'];
      if (value30 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'value'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value30.isEmpty) {
          addFieldError(
            errors,
            joinPath(path, 'value'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value30.length > 512) {
          addFieldError(
            errors,
            joinPath(path, 'value'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'value'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'name', 'value'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [TemplateParameterValue] against its contract.
extension TemplateParameterValueValidation on TemplateParameterValue {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      TemplateParameterValueSchema.validate(toJson());
}

/// Validator for [SendEmailInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class SendEmailInputSchema {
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
      final value31 = json['messageId'];
      if (value31 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'messageId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value31)) {
          addFieldError(
            errors,
            joinPath(path, 'messageId'),
            PlatformErrorCode.validationInvalidFormat.code,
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
    if (json.containsKey('template')) {
      final value32 = json['template'];
      if (value32 is! String ||
          !const <String>{
            'verify_email',
            'password_reset',
            'mfa_code',
            'email_change',
            'invitation',
            'email_already_registered',
            'mfa_recovery',
            'agreement_code',
          }.contains(value32)) {
        addFieldError(
          errors,
          joinPath(path, 'template'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'template'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('to')) {
      final value33 = json['to'];
      if (value33 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'to'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value33.length > 254) {
          addFieldError(
            errors,
            joinPath(path, 'to'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        if (!_pattern4.hasMatch(value33)) {
          addFieldError(
            errors,
            joinPath(path, 'to'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'to'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('locale')) {
      final value34 = json['locale'];
      if (value34 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'locale'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value34.length < 2) {
          addFieldError(
            errors,
            joinPath(path, 'locale'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value34.length > 35) {
          addFieldError(
            errors,
            joinPath(path, 'locale'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    if (json.containsKey('parameters')) {
      final value35 = json['parameters'];
      if (value35 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'parameters'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value35.length > 10) {
          addFieldError(
            errors,
            joinPath(path, 'parameters'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i36 = 0; i36 < value35.length; i36++) {
          final item37 = value35[i36];
          TemplateParameterValueSchema.check(
            item37,
            joinPath(joinPath(path, 'parameters'), '$i36'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'parameters'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'messageId',
        'template',
        'to',
        'locale',
        'parameters',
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

/// Validation of [SendEmailInput] against its contract.
extension SendEmailInputValidation on SendEmailInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => SendEmailInputSchema.validate(toJson());
}

/// Validator for [SendEmailResult] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class SendEmailResultSchema {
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
      final value38 = json['messageId'];
      if (value38 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'messageId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value38)) {
          addFieldError(
            errors,
            joinPath(path, 'messageId'),
            PlatformErrorCode.validationInvalidFormat.code,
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
  }
}

/// Validation of [SendEmailResult] against its contract.
extension SendEmailResultValidation on SendEmailResult {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => SendEmailResultSchema.validate(toJson());
}

/// Validator for [SendSmsInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class SendSmsInputSchema {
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
    if (json.containsKey('template')) {
      final value39 = json['template'];
      if (value39 is! String ||
          !const <String>{
            'sign_in_code',
            'phone_verification',
          }.contains(value39)) {
        addFieldError(
          errors,
          joinPath(path, 'template'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'template'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('to')) {
      final value40 = json['to'];
      if (value40 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'to'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern5.hasMatch(value40)) {
          addFieldError(
            errors,
            joinPath(path, 'to'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'to'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('locale')) {
      final value41 = json['locale'];
      if (value41 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'locale'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value41.length < 2) {
          addFieldError(
            errors,
            joinPath(path, 'locale'),
            PlatformErrorCode.validationTooShort.code,
          );
        }
        if (value41.length > 35) {
          addFieldError(
            errors,
            joinPath(path, 'locale'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
      }
    }
    if (json.containsKey('code')) {
      final value42 = json['code'];
      if (value42 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'code'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern6.hasMatch(value42)) {
          addFieldError(
            errors,
            joinPath(path, 'code'),
            PlatformErrorCode.validationInvalidFormat.code,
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
    for (final key in json.keys) {
      if (!const <String>{'template', 'to', 'locale', 'code'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [SendSmsInput] against its contract.
extension SendSmsInputValidation on SendSmsInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => SendSmsInputSchema.validate(toJson());
}

/// Validator for [SendSmsResult] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class SendSmsResultSchema {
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

/// Validation of [SendSmsResult] against its contract.
extension SendSmsResultValidation on SendSmsResult {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => SendSmsResultSchema.validate(toJson());
}

/// Validator for [NotifyUserInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class NotifyUserInputSchema {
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
    if (json.containsKey('notificationId')) {
      final value43 = json['notificationId'];
      if (value43 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'notificationId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value43)) {
          addFieldError(
            errors,
            joinPath(path, 'notificationId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'notificationId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('user')) {
      final value44 = json['user'];
      UserRefSchema.check(
        value44,
        joinPath(path, 'user'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    } else {
      addFieldError(
        errors,
        joinPath(path, 'user'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('tenantId')) {
      final value45 = json['tenantId'];
      if (value45 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'tenantId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value45)) {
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
    if (json.containsKey('type')) {
      final value46 = json['type'];
      if (value46 is! String ||
          !const <String>{
            'security_alert',
            'task_updated',
            'invoice_issued',
            'account_activity',
          }.contains(value46)) {
        addFieldError(
          errors,
          joinPath(path, 'type'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'type'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('parameters')) {
      final value47 = json['parameters'];
      if (value47 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'parameters'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value47.length > 10) {
          addFieldError(
            errors,
            joinPath(path, 'parameters'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i48 = 0; i48 < value47.length; i48++) {
          final item49 = value47[i48];
          TemplateParameterValueSchema.check(
            item49,
            joinPath(joinPath(path, 'parameters'), '$i48'),
            errors,
            acceptUnknownEnums: acceptUnknownEnums,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'parameters'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'notificationId',
        'user',
        'tenantId',
        'type',
        'parameters',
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

/// Validation of [NotifyUserInput] against its contract.
extension NotifyUserInputValidation on NotifyUserInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => NotifyUserInputSchema.validate(toJson());
}

/// Validator for [NotifyUserResult] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class NotifyUserResultSchema {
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
    if (json.containsKey('notificationId')) {
      final value50 = json['notificationId'];
      if (value50 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'notificationId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value50)) {
          addFieldError(
            errors,
            joinPath(path, 'notificationId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'notificationId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('channels')) {
      final value51 = json['channels'];
      if (value51 is! List) {
        addFieldError(
          errors,
          joinPath(path, 'channels'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (value51.length > 3) {
          addFieldError(
            errors,
            joinPath(path, 'channels'),
            PlatformErrorCode.validationTooLong.code,
          );
        }
        for (var i52 = 0; i52 < value51.length; i52++) {
          final item53 = value51[i52];
          if (item53 is! String ||
              (!acceptUnknownEnums &&
                  !const <String>{
                    'in_app',
                    'push',
                    'email',
                  }.contains(item53))) {
            addFieldError(
              errors,
              joinPath(joinPath(path, 'channels'), '$i52'),
              PlatformErrorCode.validationInvalidEnum.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'channels'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [NotifyUserResult] against its contract.
extension NotifyUserResultValidation on NotifyUserResult {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => NotifyUserResultSchema.validate(toJson());
}

/// Validator for [WithdrawNotificationInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class WithdrawNotificationInputSchema {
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
    if (json.containsKey('notificationId')) {
      final value54 = json['notificationId'];
      if (value54 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'notificationId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value54)) {
          addFieldError(
            errors,
            joinPath(path, 'notificationId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'notificationId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('user')) {
      final value55 = json['user'];
      UserRefSchema.check(
        value55,
        joinPath(path, 'user'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    } else {
      addFieldError(
        errors,
        joinPath(path, 'user'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'notificationId', 'user'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [WithdrawNotificationInput] against its contract.
extension WithdrawNotificationInputValidation on WithdrawNotificationInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      WithdrawNotificationInputSchema.validate(toJson());
}

/// Validator for [WithdrawNotificationResult] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class WithdrawNotificationResultSchema {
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
    if (json.containsKey('notificationId')) {
      final value56 = json['notificationId'];
      if (value56 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'notificationId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value56)) {
          addFieldError(
            errors,
            joinPath(path, 'notificationId'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'notificationId'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('withdrawn')) {
      final value57 = json['withdrawn'];
      if (value57 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'withdrawn'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'withdrawn'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [WithdrawNotificationResult] against its contract.
extension WithdrawNotificationResultValidation on WithdrawNotificationResult {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      WithdrawNotificationResultSchema.validate(toJson());
}

/// Validator for [EraseNotificationsUserInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class EraseNotificationsUserInputSchema {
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
    if (json.containsKey('user')) {
      final value58 = json['user'];
      UserRefSchema.check(
        value58,
        joinPath(path, 'user'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    } else {
      addFieldError(
        errors,
        joinPath(path, 'user'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'user'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [EraseNotificationsUserInput] against its contract.
extension EraseNotificationsUserInputValidation on EraseNotificationsUserInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      EraseNotificationsUserInputSchema.validate(toJson());
}

/// Validator for [EraseNotificationsUserResult] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class EraseNotificationsUserResultSchema {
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
      final value59 = json['userId'];
      if (value59 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value59)) {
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
    if (json.containsKey('erasedAt')) {
      final value60 = json['erasedAt'];
      if (value60 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'erasedAt'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern1.hasMatch(value60)) {
          addFieldError(
            errors,
            joinPath(path, 'erasedAt'),
            PlatformErrorCode.validationInvalidFormat.code,
          );
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'erasedAt'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [EraseNotificationsUserResult] against its contract.
extension EraseNotificationsUserResultValidation
    on EraseNotificationsUserResult {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      EraseNotificationsUserResultSchema.validate(toJson());
}

/// Validator for [RestoreNotificationsUserInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RestoreNotificationsUserInputSchema {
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
    if (json.containsKey('user')) {
      final value61 = json['user'];
      UserRefSchema.check(
        value61,
        joinPath(path, 'user'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    } else {
      addFieldError(
        errors,
        joinPath(path, 'user'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'user'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [RestoreNotificationsUserInput] against its contract.
extension RestoreNotificationsUserInputValidation
    on RestoreNotificationsUserInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      RestoreNotificationsUserInputSchema.validate(toJson());
}

/// Validator for [RestoreNotificationsUserResult] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class RestoreNotificationsUserResultSchema {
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
      final value62 = json['userId'];
      if (value62 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value62)) {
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
    if (json.containsKey('restored')) {
      final value63 = json['restored'];
      if (value63 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'restored'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'restored'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [RestoreNotificationsUserResult] against its contract.
extension RestoreNotificationsUserResultValidation
    on RestoreNotificationsUserResult {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() =>
      RestoreNotificationsUserResultSchema.validate(toJson());
}

/// Validator for [PushReceiptRequest] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class PushReceiptRequestSchema {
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
        if (!_pattern0.hasMatch(value64)) {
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
      final value65 = json['userId'];
      if (value65 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'userId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value65)) {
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
    if (json.containsKey('deliveryId')) {
      final value66 = json['deliveryId'];
      if (value66 is! String) {
        addFieldError(
          errors,
          joinPath(path, 'deliveryId'),
          PlatformErrorCode.validationInvalidType.code,
        );
      } else {
        if (!_pattern0.hasMatch(value66)) {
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
    if (json.containsKey('event')) {
      final value67 = json['event'];
      if (value67 is! String ||
          !const <String>{'delivered', 'opened'}.contains(value67)) {
        addFieldError(
          errors,
          joinPath(path, 'event'),
          PlatformErrorCode.validationInvalidEnum.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'event'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{
        'tenantId',
        'userId',
        'deliveryId',
        'event',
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

/// Validation of [PushReceiptRequest] against its contract.
extension PushReceiptRequestValidation on PushReceiptRequest {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => PushReceiptRequestSchema.validate(toJson());
}

/// Validator for [WakeDeviceInput] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class WakeDeviceInputSchema {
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
    if (json.containsKey('user')) {
      final value68 = json['user'];
      UserRefSchema.check(
        value68,
        joinPath(path, 'user'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    } else {
      addFieldError(
        errors,
        joinPath(path, 'user'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    if (json.containsKey('target')) {
      final value69 = json['target'];
      PushTargetSchema.check(
        value69,
        joinPath(path, 'target'),
        errors,
        acceptUnknownEnums: acceptUnknownEnums,
      );
    } else {
      addFieldError(
        errors,
        joinPath(path, 'target'),
        PlatformErrorCode.validationRequired.code,
      );
    }
    for (final key in json.keys) {
      if (!const <String>{'user', 'target'}.contains(key)) {
        addFieldError(
          errors,
          joinPath(path, key),
          PlatformErrorCode.validationUnknownField.code,
        );
      }
    }
  }
}

/// Validation of [WakeDeviceInput] against its contract.
extension WakeDeviceInputValidation on WakeDeviceInput {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => WakeDeviceInputSchema.validate(toJson());
}

/// Validator for [WakeDeviceResult] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class WakeDeviceResultSchema {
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
    if (json.containsKey('sent')) {
      final value70 = json['sent'];
      if (value70 is! bool) {
        addFieldError(
          errors,
          joinPath(path, 'sent'),
          PlatformErrorCode.validationInvalidType.code,
        );
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'sent'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [WakeDeviceResult] against its contract.
extension WakeDeviceResultValidation on WakeDeviceResult {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => WakeDeviceResultSchema.validate(toJson());
}

/// Validator for [WebPushKey] generated from the contract JSON Schema.
///
/// Returns the same codes and field paths as the server.
abstract final class WebPushKeySchema {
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
    if (json.containsKey('publicKey')) {
      final value71 = json['publicKey'];
      if (value71 != null) {
        if (value71 is! String) {
          addFieldError(
            errors,
            joinPath(path, 'publicKey'),
            PlatformErrorCode.validationInvalidType.code,
          );
        } else {
          if (value71.length > 88) {
            addFieldError(
              errors,
              joinPath(path, 'publicKey'),
              PlatformErrorCode.validationTooLong.code,
            );
          }
          if (!_pattern2.hasMatch(value71)) {
            addFieldError(
              errors,
              joinPath(path, 'publicKey'),
              PlatformErrorCode.validationInvalidFormat.code,
            );
          }
        }
      }
    } else {
      addFieldError(
        errors,
        joinPath(path, 'publicKey'),
        PlatformErrorCode.validationRequired.code,
      );
    }
  }
}

/// Validation of [WebPushKey] against its contract.
extension WebPushKeyValidation on WebPushKey {
  /// Errors in this object, or an empty list if it matches the contract.
  List<FieldError> validate() => WebPushKeySchema.validate(toJson());
}

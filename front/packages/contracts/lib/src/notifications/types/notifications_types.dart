// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

import 'package:meta/meta.dart';

import '../../core/core.dart';
import '../../identity/types/identity_types.dart';
import '../../notifications/enums/notifications_enums.dart';
import '../../platform/types/platform_types.dart';

/// A notification was created.
@immutable
final class NotificationCreatedPayload {
  const NotificationCreatedPayload({
    required this.notificationId,
    required this.tenantId,
    required this.type,
    required this.channels,
    required this.createdAt,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory NotificationCreatedPayload.fromJson(Map<String, dynamic> json) {
    try {
      return NotificationCreatedPayload(
        notificationId: json['notificationId'] as String,
        tenantId: json['tenantId'] as String,
        type: decodeEnum(
          json['type'],
          NotificationType.tryParse,
          'NotificationType',
        ),
        channels: [
          for (final e0 in json['channels'] as List<dynamic>)
            ?NotificationChannel.tryParse(e0 as String),
        ],
        createdAt: DateTime.parse(json['createdAt'] as String),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid NotificationCreatedPayload: $error', json);
    }
  }

  final String notificationId;

  final String tenantId;

  final NotificationType type;

  final List<NotificationChannel> channels;

  final DateTime createdAt;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'notificationId': notificationId,
    'tenantId': tenantId,
    'type': type.wireCode,
    'channels': [for (final e0 in channels) e0.wireCode],
    'createdAt': createdAt.toUtc().toIso8601String(),
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(NotificationCreatedPayload value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is NotificationCreatedPayload &&
          contractEquals(notificationId, other.notificationId) &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(type, other.type) &&
          contractEquals(channels, other.channels) &&
          contractEquals(createdAt, other.createdAt);

  @override
  int get hashCode =>
      contractHash([notificationId, tenantId, type, channels, createdAt]);
}

/// Notification in the user inbox.
@immutable
final class AppNotification {
  const AppNotification({
    required this.id,
    required this.type,
    required this.title,
    required this.body,
    required this.createdAt,
    required this.read,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory AppNotification.fromJson(Map<String, dynamic> json) {
    try {
      return AppNotification(
        id: json['id'] as String,
        type: decodeEnum(
          json['type'],
          NotificationType.tryParse,
          'NotificationType',
        ),
        title: json['title'] as String,
        body: json['body'] as String,
        createdAt: DateTime.parse(json['createdAt'] as String),
        read: json['read'] as bool,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid AppNotification: $error', json);
    }
  }

  final String id;

  final NotificationType type;

  final String title;

  final String body;

  final DateTime createdAt;

  final bool read;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'id': id,
    'type': type.wireCode,
    'title': title,
    'body': body,
    'createdAt': createdAt.toUtc().toIso8601String(),
    'read': read,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(AppNotification value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AppNotification &&
          contractEquals(id, other.id) &&
          contractEquals(type, other.type) &&
          contractEquals(title, other.title) &&
          contractEquals(body, other.body) &&
          contractEquals(createdAt, other.createdAt) &&
          contractEquals(read, other.read);

  @override
  int get hashCode => contractHash([id, type, title, body, createdAt, read]);
}

/// Page of the inbox, newest to oldest.
@immutable
final class NotificationPage {
  const NotificationPage({required this.items, required this.nextCursor});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory NotificationPage.fromJson(Map<String, dynamic> json) {
    try {
      return NotificationPage(
        items: [
          for (final e0 in json['items'] as List<dynamic>)
            AppNotification.fromJson(e0 as Map<String, dynamic>),
        ],
        nextCursor: json['nextCursor'] as String?,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid NotificationPage: $error', json);
    }
  }

  final List<AppNotification> items;

  final String? nextCursor;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'items': [for (final e0 in items) e0.toJson()],
    'nextCursor': nextCursor,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(NotificationPage value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is NotificationPage &&
          contractEquals(items, other.items) &&
          contractEquals(nextCursor, other.nextCursor);

  @override
  int get hashCode => contractHash([items, nextCursor]);
}

/// Unread notifications in the inbox.
@immutable
final class UnreadCount {
  const UnreadCount({required this.count});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory UnreadCount.fromJson(Map<String, dynamic> json) {
    try {
      return UnreadCount(count: (json['count'] as num).toInt());
    } on TypeError catch (error) {
      throw FormatException('Invalid UnreadCount: $error', json);
    }
  }

  final int count;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'count': count};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(UnreadCount value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is UnreadCount && contractEquals(count, other.count);

  @override
  int get hashCode => contractHash([count]);
}

/// Notification to mark as read.
@immutable
final class MarkNotificationReadRequest {
  const MarkNotificationReadRequest({required this.notificationId});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory MarkNotificationReadRequest.fromJson(Map<String, dynamic> json) {
    try {
      return MarkNotificationReadRequest(
        notificationId: json['notificationId'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException(
        'Invalid MarkNotificationReadRequest: $error',
        json,
      );
    }
  }

  final String notificationId;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'notificationId': notificationId,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(MarkNotificationReadRequest value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is MarkNotificationReadRequest &&
          contractEquals(notificationId, other.notificationId);

  @override
  int get hashCode => contractHash([notificationId]);
}

/// Channels through which the user receives a notification type.
@immutable
final class NotificationPreferenceEntry {
  const NotificationPreferenceEntry({
    required this.type,
    required this.channels,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory NotificationPreferenceEntry.fromJson(Map<String, dynamic> json) {
    try {
      return NotificationPreferenceEntry(
        type: decodeEnum(
          json['type'],
          NotificationType.tryParse,
          'NotificationType',
        ),
        channels: [
          for (final e0 in json['channels'] as List<dynamic>)
            ?NotificationChannel.tryParse(e0 as String),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException(
        'Invalid NotificationPreferenceEntry: $error',
        json,
      );
    }
  }

  final NotificationType type;

  final List<NotificationChannel> channels;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'type': type.wireCode,
    'channels': [for (final e0 in channels) e0.wireCode],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(NotificationPreferenceEntry value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is NotificationPreferenceEntry &&
          contractEquals(type, other.type) &&
          contractEquals(channels, other.channels);

  @override
  int get hashCode => contractHash([type, channels]);
}

/// Notification preferences of the user.
@immutable
final class NotificationPreferences {
  const NotificationPreferences({
    required this.enabled,
    required this.quietStart,
    required this.quietEnd,
    required this.timezone,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory NotificationPreferences.fromJson(Map<String, dynamic> json) {
    try {
      return NotificationPreferences(
        enabled: [
          for (final e0 in json['enabled'] as List<dynamic>)
            NotificationPreferenceEntry.fromJson(e0 as Map<String, dynamic>),
        ],
        quietStart: json['quietStart'] as String,
        quietEnd: json['quietEnd'] as String,
        timezone: json['timezone'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid NotificationPreferences: $error', json);
    }
  }

  final List<NotificationPreferenceEntry> enabled;

  final String quietStart;

  final String quietEnd;

  final String timezone;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'enabled': [for (final e0 in enabled) e0.toJson()],
    'quietStart': quietStart,
    'quietEnd': quietEnd,
    'timezone': timezone,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(NotificationPreferences value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is NotificationPreferences &&
          contractEquals(enabled, other.enabled) &&
          contractEquals(quietStart, other.quietStart) &&
          contractEquals(quietEnd, other.quietEnd) &&
          contractEquals(timezone, other.timezone);

  @override
  int get hashCode => contractHash([enabled, quietStart, quietEnd, timezone]);
}

/// Value of a template field.
@immutable
final class TemplateParameterValue {
  const TemplateParameterValue({required this.name, required this.value});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory TemplateParameterValue.fromJson(Map<String, dynamic> json) {
    try {
      return TemplateParameterValue(
        name: decodeEnum(
          json['name'],
          TemplateParameter.tryParse,
          'TemplateParameter',
        ),
        value: json['value'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid TemplateParameterValue: $error', json);
    }
  }

  final TemplateParameter name;

  final String value;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'name': name.wireCode,
    'value': value,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(TemplateParameterValue value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is TemplateParameterValue &&
          contractEquals(name, other.name) &&
          contractEquals(value, other.value);

  @override
  int get hashCode => contractHash([name, value]);
}

/// Transactional email to send, with its template values.
@immutable
final class SendEmailInput {
  const SendEmailInput({
    required this.messageId,
    required this.template,
    required this.to,
    this.locale,
    required this.parameters,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory SendEmailInput.fromJson(Map<String, dynamic> json) {
    try {
      return SendEmailInput(
        messageId: json['messageId'] as String,
        template: decodeEnum(
          json['template'],
          EmailTemplate.tryParse,
          'EmailTemplate',
        ),
        to: json['to'] as String,
        locale: json['locale'] as String?,
        parameters: [
          for (final e0 in json['parameters'] as List<dynamic>)
            TemplateParameterValue.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid SendEmailInput: $error', json);
    }
  }

  final String messageId;

  final EmailTemplate template;

  final String to;

  final String? locale;

  final List<TemplateParameterValue> parameters;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'messageId': messageId,
    'template': template.wireCode,
    'to': to,
    'locale': ?locale,
    'parameters': [for (final e0 in parameters) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(SendEmailInput value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is SendEmailInput &&
          contractEquals(messageId, other.messageId) &&
          contractEquals(template, other.template) &&
          contractEquals(to, other.to) &&
          contractEquals(locale, other.locale) &&
          contractEquals(parameters, other.parameters);

  @override
  int get hashCode =>
      contractHash([messageId, template, to, locale, parameters]);
}

/// Transactional email accepted for sending.
@immutable
final class SendEmailResult {
  const SendEmailResult({required this.messageId});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory SendEmailResult.fromJson(Map<String, dynamic> json) {
    try {
      return SendEmailResult(messageId: json['messageId'] as String);
    } on TypeError catch (error) {
      throw FormatException('Invalid SendEmailResult: $error', json);
    }
  }

  final String messageId;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'messageId': messageId};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(SendEmailResult value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is SendEmailResult && contractEquals(messageId, other.messageId);

  @override
  int get hashCode => contractHash([messageId]);
}

/// Text message with a one-time code to send to a phone number.
@immutable
final class SendSmsInput {
  const SendSmsInput({
    required this.template,
    required this.to,
    this.locale,
    required this.code,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory SendSmsInput.fromJson(Map<String, dynamic> json) {
    try {
      return SendSmsInput(
        template: decodeEnum(
          json['template'],
          SmsTemplate.tryParse,
          'SmsTemplate',
        ),
        to: json['to'] as String,
        locale: json['locale'] as String?,
        code: json['code'] as String,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid SendSmsInput: $error', json);
    }
  }

  final SmsTemplate template;

  /// Phone number in E.164: a plus sign, the country code and the number, up to fifteen digits.
  final String to;

  final String? locale;

  final String code;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'template': template.wireCode,
    'to': to,
    'locale': ?locale,
    'code': code,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(SendSmsInput value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is SendSmsInput &&
          contractEquals(template, other.template) &&
          contractEquals(to, other.to) &&
          contractEquals(locale, other.locale) &&
          contractEquals(code, other.code);

  @override
  int get hashCode => contractHash([template, to, locale, code]);
}

/// Text message handed to the provider.
@immutable
final class SendSmsResult {
  const SendSmsResult();

  /// Reads the object from JSON. It has no fields.
  factory SendSmsResult.fromJson(Map<String, dynamic> json) =>
      const SendSmsResult();

  /// JSON of the object: always empty.
  Map<String, dynamic> toJson() => <String, dynamic>{};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(SendSmsResult value) => value.toJson();

  @override
  bool operator ==(Object other) => other is SendSmsResult;

  @override
  int get hashCode => contractHash(const []);
}

/// Notification to deliver to a user through their channels.
@immutable
final class NotifyUserInput {
  const NotifyUserInput({
    required this.notificationId,
    required this.user,
    required this.tenantId,
    required this.type,
    required this.parameters,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory NotifyUserInput.fromJson(Map<String, dynamic> json) {
    try {
      return NotifyUserInput(
        notificationId: json['notificationId'] as String,
        user: UserRef.fromJson(json['user'] as Map<String, dynamic>),
        tenantId: json['tenantId'] as String,
        type: decodeEnum(
          json['type'],
          NotificationType.tryParse,
          'NotificationType',
        ),
        parameters: [
          for (final e0 in json['parameters'] as List<dynamic>)
            TemplateParameterValue.fromJson(e0 as Map<String, dynamic>),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid NotifyUserInput: $error', json);
    }
  }

  final String notificationId;

  final UserRef user;

  final String tenantId;

  final NotificationType type;

  final List<TemplateParameterValue> parameters;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'notificationId': notificationId,
    'user': user.toJson(),
    'tenantId': tenantId,
    'type': type.wireCode,
    'parameters': [for (final e0 in parameters) e0.toJson()],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(NotifyUserInput value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is NotifyUserInput &&
          contractEquals(notificationId, other.notificationId) &&
          contractEquals(user, other.user) &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(type, other.type) &&
          contractEquals(parameters, other.parameters);

  @override
  int get hashCode =>
      contractHash([notificationId, user, tenantId, type, parameters]);
}

/// Channels through which a notification was sent.
@immutable
final class NotifyUserResult {
  const NotifyUserResult({
    required this.notificationId,
    required this.channels,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory NotifyUserResult.fromJson(Map<String, dynamic> json) {
    try {
      return NotifyUserResult(
        notificationId: json['notificationId'] as String,
        channels: [
          for (final e0 in json['channels'] as List<dynamic>)
            ?NotificationChannel.tryParse(e0 as String),
        ],
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid NotifyUserResult: $error', json);
    }
  }

  final String notificationId;

  final List<NotificationChannel> channels;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'notificationId': notificationId,
    'channels': [for (final e0 in channels) e0.wireCode],
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(NotifyUserResult value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is NotifyUserResult &&
          contractEquals(notificationId, other.notificationId) &&
          contractEquals(channels, other.channels);

  @override
  int get hashCode => contractHash([notificationId, channels]);
}

/// Notification to withdraw from a user's inbox.
@immutable
final class WithdrawNotificationInput {
  const WithdrawNotificationInput({
    required this.notificationId,
    required this.user,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory WithdrawNotificationInput.fromJson(Map<String, dynamic> json) {
    try {
      return WithdrawNotificationInput(
        notificationId: json['notificationId'] as String,
        user: UserRef.fromJson(json['user'] as Map<String, dynamic>),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid WithdrawNotificationInput: $error', json);
    }
  }

  final String notificationId;

  final UserRef user;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'notificationId': notificationId,
    'user': user.toJson(),
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(WithdrawNotificationInput value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is WithdrawNotificationInput &&
          contractEquals(notificationId, other.notificationId) &&
          contractEquals(user, other.user);

  @override
  int get hashCode => contractHash([notificationId, user]);
}

/// Whether the notification was still in the inbox.
@immutable
final class WithdrawNotificationResult {
  const WithdrawNotificationResult({
    required this.notificationId,
    required this.withdrawn,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory WithdrawNotificationResult.fromJson(Map<String, dynamic> json) {
    try {
      return WithdrawNotificationResult(
        notificationId: json['notificationId'] as String,
        withdrawn: json['withdrawn'] as bool,
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid WithdrawNotificationResult: $error', json);
    }
  }

  final String notificationId;

  final bool withdrawn;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'notificationId': notificationId,
    'withdrawn': withdrawn,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(WithdrawNotificationResult value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is WithdrawNotificationResult &&
          contractEquals(notificationId, other.notificationId) &&
          contractEquals(withdrawn, other.withdrawn);

  @override
  int get hashCode => contractHash([notificationId, withdrawn]);
}

/// User whose notification data is deleted.
@immutable
final class EraseNotificationsUserInput {
  const EraseNotificationsUserInput({required this.user});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory EraseNotificationsUserInput.fromJson(Map<String, dynamic> json) {
    try {
      return EraseNotificationsUserInput(
        user: UserRef.fromJson(json['user'] as Map<String, dynamic>),
      );
    } on TypeError catch (error) {
      throw FormatException(
        'Invalid EraseNotificationsUserInput: $error',
        json,
      );
    }
  }

  final UserRef user;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'user': user.toJson()};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(EraseNotificationsUserInput value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is EraseNotificationsUserInput && contractEquals(user, other.user);

  @override
  int get hashCode => contractHash([user]);
}

/// Since when nothing is sent to the user, until the purge deletes its notification data.
@immutable
final class EraseNotificationsUserResult {
  const EraseNotificationsUserResult({
    required this.userId,
    required this.erasedAt,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory EraseNotificationsUserResult.fromJson(Map<String, dynamic> json) {
    try {
      return EraseNotificationsUserResult(
        userId: json['userId'] as String,
        erasedAt: DateTime.parse(json['erasedAt'] as String),
      );
    } on TypeError catch (error) {
      throw FormatException(
        'Invalid EraseNotificationsUserResult: $error',
        json,
      );
    }
  }

  final String userId;

  final DateTime erasedAt;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'userId': userId,
    'erasedAt': erasedAt.toUtc().toIso8601String(),
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(EraseNotificationsUserResult value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is EraseNotificationsUserResult &&
          contractEquals(userId, other.userId) &&
          contractEquals(erasedAt, other.erasedAt);

  @override
  int get hashCode => contractHash([userId, erasedAt]);
}

/// Erased user whose erase is undone before the purge.
@immutable
final class RestoreNotificationsUserInput {
  const RestoreNotificationsUserInput({required this.user});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory RestoreNotificationsUserInput.fromJson(Map<String, dynamic> json) {
    try {
      return RestoreNotificationsUserInput(
        user: UserRef.fromJson(json['user'] as Map<String, dynamic>),
      );
    } on TypeError catch (error) {
      throw FormatException(
        'Invalid RestoreNotificationsUserInput: $error',
        json,
      );
    }
  }

  final UserRef user;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'user': user.toJson()};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(RestoreNotificationsUserInput value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is RestoreNotificationsUserInput &&
          contractEquals(user, other.user);

  @override
  int get hashCode => contractHash([user]);
}

/// Whether the user was still erased in notifications.
@immutable
final class RestoreNotificationsUserResult {
  const RestoreNotificationsUserResult({
    required this.userId,
    required this.restored,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory RestoreNotificationsUserResult.fromJson(Map<String, dynamic> json) {
    try {
      return RestoreNotificationsUserResult(
        userId: json['userId'] as String,
        restored: json['restored'] as bool,
      );
    } on TypeError catch (error) {
      throw FormatException(
        'Invalid RestoreNotificationsUserResult: $error',
        json,
      );
    }
  }

  final String userId;

  final bool restored;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'userId': userId,
    'restored': restored,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(RestoreNotificationsUserResult value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is RestoreNotificationsUserResult &&
          contractEquals(userId, other.userId) &&
          contractEquals(restored, other.restored);

  @override
  int get hashCode => contractHash([userId, restored]);
}

/// A device reports that a push arrived or that the person opened it.
@immutable
final class PushReceiptRequest {
  const PushReceiptRequest({
    required this.tenantId,
    required this.userId,
    required this.deliveryId,
    required this.event,
  });

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory PushReceiptRequest.fromJson(Map<String, dynamic> json) {
    try {
      return PushReceiptRequest(
        tenantId: json['tenantId'] as String,
        userId: json['userId'] as String,
        deliveryId: json['deliveryId'] as String,
        event: decodeEnum(json['event'], PushEvent.tryParse, 'PushEvent'),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid PushReceiptRequest: $error', json);
    }
  }

  final String tenantId;

  final String userId;

  final String deliveryId;

  final PushEvent event;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'tenantId': tenantId,
    'userId': userId,
    'deliveryId': deliveryId,
    'event': event.wireCode,
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(PushReceiptRequest value) =>
      value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is PushReceiptRequest &&
          contractEquals(tenantId, other.tenantId) &&
          contractEquals(userId, other.userId) &&
          contractEquals(deliveryId, other.deliveryId) &&
          contractEquals(event, other.event);

  @override
  int get hashCode => contractHash([tenantId, userId, deliveryId, event]);
}

/// Device of the user that is asked to approve a new device.
@immutable
final class WakeDeviceInput {
  const WakeDeviceInput({required this.user, required this.target});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory WakeDeviceInput.fromJson(Map<String, dynamic> json) {
    try {
      return WakeDeviceInput(
        user: UserRef.fromJson(json['user'] as Map<String, dynamic>),
        target: PushTarget.fromJson(json['target'] as Map<String, dynamic>),
      );
    } on TypeError catch (error) {
      throw FormatException('Invalid WakeDeviceInput: $error', json);
    }
  }

  final UserRef user;

  final PushTarget target;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{
    'user': user.toJson(),
    'target': target.toJson(),
  };

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(WakeDeviceInput value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is WakeDeviceInput &&
          contractEquals(user, other.user) &&
          contractEquals(target, other.target);

  @override
  int get hashCode => contractHash([user, target]);
}

/// Whether the push provider accepted the wake push.
@immutable
final class WakeDeviceResult {
  const WakeDeviceResult({required this.sent});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory WakeDeviceResult.fromJson(Map<String, dynamic> json) {
    try {
      return WakeDeviceResult(sent: json['sent'] as bool);
    } on TypeError catch (error) {
      throw FormatException('Invalid WakeDeviceResult: $error', json);
    }
  }

  final bool sent;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'sent': sent};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(WakeDeviceResult value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is WakeDeviceResult && contractEquals(sent, other.sent);

  @override
  int get hashCode => contractHash([sent]);
}

/// The VAPID public key browsers subscribe with, or null when push does not reach browsers.
@immutable
final class WebPushKey {
  const WebPushKey({required this.publicKey});

  /// Reads the object from JSON. Throws [FormatException] if it does not match the type.
  factory WebPushKey.fromJson(Map<String, dynamic> json) {
    try {
      return WebPushKey(publicKey: json['publicKey'] as String?);
    } on TypeError catch (error) {
      throw FormatException('Invalid WebPushKey: $error', json);
    }
  }

  final String? publicKey;

  /// JSON of the object; omits null optional fields.
  Map<String, dynamic> toJson() => <String, dynamic>{'publicKey': publicKey};

  /// Same as [toJson], for use as a constant tear-off.
  static Map<String, dynamic> encode(WebPushKey value) => value.toJson();

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is WebPushKey && contractEquals(publicKey, other.publicKey);

  @override
  int get hashCode => contractHash([publicKey]);
}

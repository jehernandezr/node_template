import 'package:contracts/contracts.dart' show NotificationType;

export 'package:contracts/contracts.dart'
    show NotificationChannel, NotificationType;

/// How critical each kind of notification is. The kind sets it; the
/// preferences of the user set the channels it arrives on.
extension NotificationTypeRules on NotificationType {
  /// Whether it always goes out on every channel, as security alerts do.
  bool get isMandatory => this == NotificationType.securityAlert;
}

/// Operations of the notifications repository. The demo repository tags each
/// call with one so a test can make a single operation fail.
enum NotificationsOperation {
  /// Loading the inbox.
  fetchInbox,

  /// Reading the unread count.
  unreadCount,

  /// Marking one notification read.
  markAsRead,

  /// Marking every notification read.
  markAllAsRead,

  /// Loading the preferences.
  fetchPreferences,

  /// Saving the preferences.
  savePreferences,
}

/// Whether this device receives push with the app closed.
enum PushDeviceStatus {
  /// The platform cannot receive push, or the server does not send it to
  /// browsers.
  unavailable,

  /// It can, and the person has not turned it on.
  off,

  /// It is subscribed and its token is saved.
  on,

  /// The person did not allow notifications.
  denied,
}

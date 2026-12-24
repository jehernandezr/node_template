// ignore_for_file: deprecated_member_use

// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'webhooks_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class WebhooksLocalizationsEn extends WebhooksLocalizations {
  WebhooksLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get screenTitle => 'Webhooks';

  @override
  String get detailTitle => 'Endpoint';

  @override
  String get emptyTitle => 'No endpoints';

  @override
  String get emptyMessage =>
      'Register an HTTPS address to receive the events of your company.';

  @override
  String get loadError => 'The data could not be loaded.';

  @override
  String get addEndpoint => 'Add endpoint';

  @override
  String get formTitle => 'New endpoint';

  @override
  String get urlLabel => 'HTTPS address';

  @override
  String get urlInvalid => 'Type an address that starts with https://.';

  @override
  String get descriptionLabel => 'Description (optional)';

  @override
  String get eventsLabel => 'Events';

  @override
  String get eventsRequired => 'Choose at least one event.';

  @override
  String get register => 'Register';

  @override
  String get endpointCreated => 'Endpoint registered.';

  @override
  String get secretTitle => 'Signing secret';

  @override
  String get secretMessage =>
      'Save it now: it is not shown again. It verifies the signature of each delivery.';

  @override
  String get copySecret => 'Copy';

  @override
  String get secretCopied => 'Secret copied.';

  @override
  String get statusActive => 'Active';

  @override
  String get statusDisabled => 'Disabled';

  @override
  String get eventTaskCreated => 'Task created';

  @override
  String get eventTaskUpdated => 'Task updated';

  @override
  String get eventTaskDeleted => 'Task deleted';

  @override
  String get eventFileReady => 'File ready';

  @override
  String get eventFileDeleted => 'File deleted';

  @override
  String get deliveryPending => 'Pending';

  @override
  String get deliveryDelivered => 'Delivered';

  @override
  String get deliveryFailed => 'Failed';

  @override
  String createdLabel(String date) {
    return 'Created on $date';
  }

  @override
  String rotatedLabel(String date) {
    return 'Secret rotated on $date';
  }

  @override
  String get rotateSecret => 'Rotate secret';

  @override
  String get rotateConfirmTitle => 'Rotate the secret?';

  @override
  String rotateConfirmMessage(int hours) {
    return 'The previous secret stays valid for $hours hours, so there is time to replace it.';
  }

  @override
  String get enable => 'Enable';

  @override
  String get endpointEnabled => 'Endpoint enabled.';

  @override
  String get delete => 'Delete';

  @override
  String get deleteConfirmTitle => 'Delete the endpoint?';

  @override
  String get deleteConfirmMessage =>
      'Pending deliveries are abandoned and never sent again.';

  @override
  String get endpointDeleted => 'Endpoint deleted.';

  @override
  String get disabledNotice =>
      'The endpoint is disabled: it receives no events and its deliveries cannot be sent again.';

  @override
  String get deliveriesTitle => 'Recent deliveries';

  @override
  String get deliveriesEmpty => 'No deliveries yet.';

  @override
  String attemptsLabel(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count attempts',
      one: '1 attempt',
    );
    return '$_temp0';
  }

  @override
  String lastAttemptLabel(String date) {
    return 'Last attempt: $date';
  }

  @override
  String responseLabel(int status) {
    return 'HTTP response $status';
  }

  @override
  String get replay => 'Send again';

  @override
  String get deliveryReplayed => 'The delivery will be sent again.';
}

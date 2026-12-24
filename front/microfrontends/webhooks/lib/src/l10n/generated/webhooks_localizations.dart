// ignore_for_file: deprecated_member_use
import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'webhooks_localizations_en.dart';
import 'webhooks_localizations_es.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of WebhooksLocalizations
/// returned by `WebhooksLocalizations.of(context)`.
///
/// Applications need to include `WebhooksLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'generated/webhooks_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: WebhooksLocalizations.localizationsDelegates,
///   supportedLocales: WebhooksLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the WebhooksLocalizations.supportedLocales
/// property.
abstract class WebhooksLocalizations {
  WebhooksLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static WebhooksLocalizations of(BuildContext context) {
    return Localizations.of<WebhooksLocalizations>(
      context,
      WebhooksLocalizations,
    )!;
  }

  static const LocalizationsDelegate<WebhooksLocalizations> delegate =
      _WebhooksLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('en'),
    Locale('es'),
  ];

  /// Title of the endpoints list and of the menu entry.
  ///
  /// In es, this message translates to:
  /// **'Webhooks'**
  String get screenTitle;

  /// Title of the page of one endpoint.
  ///
  /// In es, this message translates to:
  /// **'Endpoint'**
  String get detailTitle;

  /// No description provided for @emptyTitle.
  ///
  /// In es, this message translates to:
  /// **'No hay endpoints'**
  String get emptyTitle;

  /// No description provided for @emptyMessage.
  ///
  /// In es, this message translates to:
  /// **'Registra una dirección HTTPS para recibir los eventos de tu empresa.'**
  String get emptyMessage;

  /// No description provided for @loadError.
  ///
  /// In es, this message translates to:
  /// **'No se pudieron cargar los datos.'**
  String get loadError;

  /// No description provided for @addEndpoint.
  ///
  /// In es, this message translates to:
  /// **'Agregar endpoint'**
  String get addEndpoint;

  /// No description provided for @formTitle.
  ///
  /// In es, this message translates to:
  /// **'Nuevo endpoint'**
  String get formTitle;

  /// No description provided for @urlLabel.
  ///
  /// In es, this message translates to:
  /// **'Dirección HTTPS'**
  String get urlLabel;

  /// No description provided for @urlInvalid.
  ///
  /// In es, this message translates to:
  /// **'Escribe una dirección que empiece por https://.'**
  String get urlInvalid;

  /// No description provided for @descriptionLabel.
  ///
  /// In es, this message translates to:
  /// **'Descripción (opcional)'**
  String get descriptionLabel;

  /// No description provided for @eventsLabel.
  ///
  /// In es, this message translates to:
  /// **'Eventos'**
  String get eventsLabel;

  /// No description provided for @eventsRequired.
  ///
  /// In es, this message translates to:
  /// **'Elige al menos un evento.'**
  String get eventsRequired;

  /// No description provided for @register.
  ///
  /// In es, this message translates to:
  /// **'Registrar'**
  String get register;

  /// No description provided for @endpointCreated.
  ///
  /// In es, this message translates to:
  /// **'Endpoint registrado.'**
  String get endpointCreated;

  /// No description provided for @secretTitle.
  ///
  /// In es, this message translates to:
  /// **'Secreto de firma'**
  String get secretTitle;

  /// No description provided for @secretMessage.
  ///
  /// In es, this message translates to:
  /// **'Guárdalo ahora: no se vuelve a mostrar. Con él verificas la firma de cada entrega.'**
  String get secretMessage;

  /// No description provided for @copySecret.
  ///
  /// In es, this message translates to:
  /// **'Copiar'**
  String get copySecret;

  /// No description provided for @secretCopied.
  ///
  /// In es, this message translates to:
  /// **'Secreto copiado.'**
  String get secretCopied;

  /// No description provided for @statusActive.
  ///
  /// In es, this message translates to:
  /// **'Activo'**
  String get statusActive;

  /// No description provided for @statusDisabled.
  ///
  /// In es, this message translates to:
  /// **'Desactivado'**
  String get statusDisabled;

  /// No description provided for @eventTaskCreated.
  ///
  /// In es, this message translates to:
  /// **'Tarea creada'**
  String get eventTaskCreated;

  /// No description provided for @eventTaskUpdated.
  ///
  /// In es, this message translates to:
  /// **'Tarea actualizada'**
  String get eventTaskUpdated;

  /// No description provided for @eventTaskDeleted.
  ///
  /// In es, this message translates to:
  /// **'Tarea eliminada'**
  String get eventTaskDeleted;

  /// No description provided for @eventFileReady.
  ///
  /// In es, this message translates to:
  /// **'Archivo listo'**
  String get eventFileReady;

  /// No description provided for @eventFileDeleted.
  ///
  /// In es, this message translates to:
  /// **'Archivo eliminado'**
  String get eventFileDeleted;

  /// No description provided for @deliveryPending.
  ///
  /// In es, this message translates to:
  /// **'Pendiente'**
  String get deliveryPending;

  /// No description provided for @deliveryDelivered.
  ///
  /// In es, this message translates to:
  /// **'Entregada'**
  String get deliveryDelivered;

  /// No description provided for @deliveryFailed.
  ///
  /// In es, this message translates to:
  /// **'Fallida'**
  String get deliveryFailed;

  /// No description provided for @createdLabel.
  ///
  /// In es, this message translates to:
  /// **'Creado el {date}'**
  String createdLabel(String date);

  /// No description provided for @rotatedLabel.
  ///
  /// In es, this message translates to:
  /// **'Secreto rotado el {date}'**
  String rotatedLabel(String date);

  /// No description provided for @rotateSecret.
  ///
  /// In es, this message translates to:
  /// **'Rotar secreto'**
  String get rotateSecret;

  /// No description provided for @rotateConfirmTitle.
  ///
  /// In es, this message translates to:
  /// **'¿Rotar el secreto?'**
  String get rotateConfirmTitle;

  /// No description provided for @rotateConfirmMessage.
  ///
  /// In es, this message translates to:
  /// **'El secreto anterior sigue siendo válido durante {hours} horas, para que alcances a cambiarlo.'**
  String rotateConfirmMessage(int hours);

  /// No description provided for @enable.
  ///
  /// In es, this message translates to:
  /// **'Activar'**
  String get enable;

  /// No description provided for @endpointEnabled.
  ///
  /// In es, this message translates to:
  /// **'Endpoint activado.'**
  String get endpointEnabled;

  /// No description provided for @delete.
  ///
  /// In es, this message translates to:
  /// **'Eliminar'**
  String get delete;

  /// No description provided for @deleteConfirmTitle.
  ///
  /// In es, this message translates to:
  /// **'¿Eliminar el endpoint?'**
  String get deleteConfirmTitle;

  /// No description provided for @deleteConfirmMessage.
  ///
  /// In es, this message translates to:
  /// **'Las entregas pendientes se abandonan y no se vuelven a enviar.'**
  String get deleteConfirmMessage;

  /// No description provided for @endpointDeleted.
  ///
  /// In es, this message translates to:
  /// **'Endpoint eliminado.'**
  String get endpointDeleted;

  /// No description provided for @disabledNotice.
  ///
  /// In es, this message translates to:
  /// **'El endpoint está desactivado: no recibe eventos y no se pueden reenviar sus entregas.'**
  String get disabledNotice;

  /// No description provided for @deliveriesTitle.
  ///
  /// In es, this message translates to:
  /// **'Entregas recientes'**
  String get deliveriesTitle;

  /// No description provided for @deliveriesEmpty.
  ///
  /// In es, this message translates to:
  /// **'Aún no hay entregas.'**
  String get deliveriesEmpty;

  /// No description provided for @attemptsLabel.
  ///
  /// In es, this message translates to:
  /// **'{count, plural, =1{1 intento} other{{count} intentos}}'**
  String attemptsLabel(int count);

  /// No description provided for @lastAttemptLabel.
  ///
  /// In es, this message translates to:
  /// **'Último intento: {date}'**
  String lastAttemptLabel(String date);

  /// No description provided for @responseLabel.
  ///
  /// In es, this message translates to:
  /// **'Respuesta HTTP {status}'**
  String responseLabel(int status);

  /// No description provided for @replay.
  ///
  /// In es, this message translates to:
  /// **'Reenviar'**
  String get replay;

  /// No description provided for @deliveryReplayed.
  ///
  /// In es, this message translates to:
  /// **'La entrega se enviará de nuevo.'**
  String get deliveryReplayed;
}

class _WebhooksLocalizationsDelegate
    extends LocalizationsDelegate<WebhooksLocalizations> {
  const _WebhooksLocalizationsDelegate();

  @override
  Future<WebhooksLocalizations> load(Locale locale) {
    return SynchronousFuture<WebhooksLocalizations>(
      lookupWebhooksLocalizations(locale),
    );
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['en', 'es'].contains(locale.languageCode);

  @override
  bool shouldReload(_WebhooksLocalizationsDelegate old) => false;
}

WebhooksLocalizations lookupWebhooksLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'en':
      return WebhooksLocalizationsEn();
    case 'es':
      return WebhooksLocalizationsEs();
  }

  throw FlutterError(
    'WebhooksLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}

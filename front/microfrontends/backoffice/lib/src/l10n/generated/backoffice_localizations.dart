// ignore_for_file: deprecated_member_use
import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'backoffice_localizations_en.dart';
import 'backoffice_localizations_es.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of BackofficeLocalizations
/// returned by `BackofficeLocalizations.of(context)`.
///
/// Applications need to include `BackofficeLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'generated/backoffice_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: BackofficeLocalizations.localizationsDelegates,
///   supportedLocales: BackofficeLocalizations.supportedLocales,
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
/// be consistent with the languages listed in the BackofficeLocalizations.supportedLocales
/// property.
abstract class BackofficeLocalizations {
  BackofficeLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static BackofficeLocalizations of(BuildContext context) {
    return Localizations.of<BackofficeLocalizations>(
      context,
      BackofficeLocalizations,
    )!;
  }

  static const LocalizationsDelegate<BackofficeLocalizations> delegate =
      _BackofficeLocalizationsDelegate();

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

  /// No description provided for @navOverview.
  ///
  /// In es, this message translates to:
  /// **'Resumen'**
  String get navOverview;

  /// No description provided for @navTenants.
  ///
  /// In es, this message translates to:
  /// **'Tenants'**
  String get navTenants;

  /// No description provided for @navSagas.
  ///
  /// In es, this message translates to:
  /// **'Sagas'**
  String get navSagas;

  /// No description provided for @navDlq.
  ///
  /// In es, this message translates to:
  /// **'Colas muertas'**
  String get navDlq;

  /// No description provided for @loadError.
  ///
  /// In es, this message translates to:
  /// **'No se pudo cargar la información. Intenta de nuevo.'**
  String get loadError;

  /// No description provided for @notFound.
  ///
  /// In es, this message translates to:
  /// **'No encontramos este registro.'**
  String get notFound;

  /// No description provided for @filterStatus.
  ///
  /// In es, this message translates to:
  /// **'Estado'**
  String get filterStatus;

  /// No description provided for @auditTitle.
  ///
  /// In es, this message translates to:
  /// **'Auditoría'**
  String get auditTitle;

  /// No description provided for @auditEmpty.
  ///
  /// In es, this message translates to:
  /// **'Sin registros de auditoría.'**
  String get auditEmpty;

  /// No description provided for @overviewTitle.
  ///
  /// In es, this message translates to:
  /// **'Backoffice'**
  String get overviewTitle;

  /// No description provided for @overviewSubtitle.
  ///
  /// In es, this message translates to:
  /// **'Estado de la plataforma en este momento.'**
  String get overviewSubtitle;

  /// No description provided for @cardTenants.
  ///
  /// In es, this message translates to:
  /// **'Tenants'**
  String get cardTenants;

  /// No description provided for @cardSagas.
  ///
  /// In es, this message translates to:
  /// **'Sagas que requieren intervención'**
  String get cardSagas;

  /// No description provided for @cardDlq.
  ///
  /// In es, this message translates to:
  /// **'Mensajes en colas muertas'**
  String get cardDlq;

  /// No description provided for @cardOpen.
  ///
  /// In es, this message translates to:
  /// **'Ver detalle'**
  String get cardOpen;

  /// No description provided for @tenantsTitle.
  ///
  /// In es, this message translates to:
  /// **'Tenants'**
  String get tenantsTitle;

  /// No description provided for @tenantSearchLabel.
  ///
  /// In es, this message translates to:
  /// **'Buscar por nombre o slug'**
  String get tenantSearchLabel;

  /// No description provided for @tenantsEmpty.
  ///
  /// In es, this message translates to:
  /// **'Ningún tenant coincide con los filtros.'**
  String get tenantsEmpty;

  /// No description provided for @tenantDetailTitle.
  ///
  /// In es, this message translates to:
  /// **'Detalle del tenant'**
  String get tenantDetailTitle;

  /// No description provided for @tenantStatusActive.
  ///
  /// In es, this message translates to:
  /// **'Activo'**
  String get tenantStatusActive;

  /// No description provided for @tenantStatusSuspended.
  ///
  /// In es, this message translates to:
  /// **'Suspendido'**
  String get tenantStatusSuspended;

  /// No description provided for @tenantStatusProvisioning.
  ///
  /// In es, this message translates to:
  /// **'Aprovisionando'**
  String get tenantStatusProvisioning;

  /// No description provided for @tenantStatusDeleting.
  ///
  /// In es, this message translates to:
  /// **'Eliminando'**
  String get tenantStatusDeleting;

  /// No description provided for @regionEuWest.
  ///
  /// In es, this message translates to:
  /// **'Europa oeste'**
  String get regionEuWest;

  /// No description provided for @regionUsEast.
  ///
  /// In es, this message translates to:
  /// **'Estados Unidos este'**
  String get regionUsEast;

  /// No description provided for @regionSaEast.
  ///
  /// In es, this message translates to:
  /// **'Sudamérica este'**
  String get regionSaEast;

  /// No description provided for @sagasTitle.
  ///
  /// In es, this message translates to:
  /// **'Sagas'**
  String get sagasTitle;

  /// No description provided for @sagasEmpty.
  ///
  /// In es, this message translates to:
  /// **'No hay sagas con este estado.'**
  String get sagasEmpty;

  /// No description provided for @sagaDetailTitle.
  ///
  /// In es, this message translates to:
  /// **'Detalle de la saga'**
  String get sagaDetailTitle;

  /// No description provided for @sagaSteps.
  ///
  /// In es, this message translates to:
  /// **'Pasos'**
  String get sagaSteps;

  /// No description provided for @sagaStepsEmpty.
  ///
  /// In es, this message translates to:
  /// **'La saga aún no ha ejecutado pasos.'**
  String get sagaStepsEmpty;

  /// No description provided for @sagaManualActions.
  ///
  /// In es, this message translates to:
  /// **'Acciones manuales'**
  String get sagaManualActions;

  /// No description provided for @sagaIntervention.
  ///
  /// In es, this message translates to:
  /// **'Requiere intervención'**
  String get sagaIntervention;

  /// No description provided for @sagaActionDone.
  ///
  /// In es, this message translates to:
  /// **'Acción registrada en la auditoría.'**
  String get sagaActionDone;

  /// No description provided for @companySuspend.
  ///
  /// In es, this message translates to:
  /// **'Suspender empresa'**
  String get companySuspend;

  /// No description provided for @companyReactivate.
  ///
  /// In es, this message translates to:
  /// **'Reactivar empresa'**
  String get companyReactivate;

  /// No description provided for @companyStatusChanged.
  ///
  /// In es, this message translates to:
  /// **'Estado de la empresa actualizado y registrado en la auditoría.'**
  String get companyStatusChanged;

  /// No description provided for @reasonLabel.
  ///
  /// In es, this message translates to:
  /// **'Motivo (obligatorio)'**
  String get reasonLabel;

  /// No description provided for @reasonHelp.
  ///
  /// In es, this message translates to:
  /// **'Explica por qué haces esta acción. Queda registrado en la auditoría.'**
  String get reasonHelp;

  /// No description provided for @sagaStatusRunning.
  ///
  /// In es, this message translates to:
  /// **'En ejecución'**
  String get sagaStatusRunning;

  /// No description provided for @sagaStatusSuspended.
  ///
  /// In es, this message translates to:
  /// **'Suspendida'**
  String get sagaStatusSuspended;

  /// No description provided for @sagaStatusCompleted.
  ///
  /// In es, this message translates to:
  /// **'Completada'**
  String get sagaStatusCompleted;

  /// No description provided for @sagaStatusCompensating.
  ///
  /// In es, this message translates to:
  /// **'Compensando'**
  String get sagaStatusCompensating;

  /// No description provided for @sagaStatusCompensated.
  ///
  /// In es, this message translates to:
  /// **'Compensada'**
  String get sagaStatusCompensated;

  /// No description provided for @sagaStatusCompensationFailed.
  ///
  /// In es, this message translates to:
  /// **'Compensación fallida'**
  String get sagaStatusCompensationFailed;

  /// No description provided for @sagaStatusRequiresIntervention.
  ///
  /// In es, this message translates to:
  /// **'Requiere intervención'**
  String get sagaStatusRequiresIntervention;

  /// No description provided for @sagaStatusResolved.
  ///
  /// In es, this message translates to:
  /// **'Resuelta a mano'**
  String get sagaStatusResolved;

  /// No description provided for @sagaDirectionForward.
  ///
  /// In es, this message translates to:
  /// **'Avance'**
  String get sagaDirectionForward;

  /// No description provided for @sagaDirectionCompensation.
  ///
  /// In es, this message translates to:
  /// **'Compensación'**
  String get sagaDirectionCompensation;

  /// No description provided for @stepStatusDispatched.
  ///
  /// In es, this message translates to:
  /// **'Despachado'**
  String get stepStatusDispatched;

  /// No description provided for @stepStatusSucceeded.
  ///
  /// In es, this message translates to:
  /// **'Correcto'**
  String get stepStatusSucceeded;

  /// No description provided for @stepStatusUncertain.
  ///
  /// In es, this message translates to:
  /// **'Incierto'**
  String get stepStatusUncertain;

  /// No description provided for @stepStatusFailed.
  ///
  /// In es, this message translates to:
  /// **'Fallido'**
  String get stepStatusFailed;

  /// No description provided for @manualActionRetryStep.
  ///
  /// In es, this message translates to:
  /// **'Reintentar paso'**
  String get manualActionRetryStep;

  /// No description provided for @manualActionForceCompensation.
  ///
  /// In es, this message translates to:
  /// **'Forzar compensación'**
  String get manualActionForceCompensation;

  /// No description provided for @manualActionMarkResolved.
  ///
  /// In es, this message translates to:
  /// **'Marcar como resuelta'**
  String get manualActionMarkResolved;

  /// No description provided for @sagaStepLabel.
  ///
  /// In es, this message translates to:
  /// **'{order}. {operation}'**
  String sagaStepLabel(int order, String operation);

  /// No description provided for @dlqTitle.
  ///
  /// In es, this message translates to:
  /// **'Colas muertas'**
  String get dlqTitle;

  /// No description provided for @dlqSubtitle.
  ///
  /// In es, this message translates to:
  /// **'Mensajes que agotaron sus reintentos.'**
  String get dlqSubtitle;

  /// No description provided for @dlqEmpty.
  ///
  /// In es, this message translates to:
  /// **'No hay colas configuradas.'**
  String get dlqEmpty;

  /// No description provided for @dlqSelectQueue.
  ///
  /// In es, this message translates to:
  /// **'Elige una cola para ver sus mensajes.'**
  String get dlqSelectQueue;

  /// No description provided for @dlqMessagesEmpty.
  ///
  /// In es, this message translates to:
  /// **'La cola no tiene mensajes.'**
  String get dlqMessagesEmpty;

  /// No description provided for @dlqRedrive.
  ///
  /// In es, this message translates to:
  /// **'Redistribuir'**
  String get dlqRedrive;

  /// No description provided for @dlqRedriveTitle.
  ///
  /// In es, this message translates to:
  /// **'Redistribuir mensajes'**
  String get dlqRedriveTitle;

  /// No description provided for @dlqMessagesCount.
  ///
  /// In es, this message translates to:
  /// **'{count, plural, =1{1 mensaje} other{{count} mensajes}}'**
  String dlqMessagesCount(int count);

  /// No description provided for @dlqReceiveCount.
  ///
  /// In es, this message translates to:
  /// **'Recepciones: {count}'**
  String dlqReceiveCount(int count);

  /// No description provided for @dlqRedriveConfirm.
  ///
  /// In es, this message translates to:
  /// **'Se moverán {count, plural, =1{1 mensaje} other{{count} mensajes}} de \"{queue}\" a su cola de origen. Revisa el primer error antes de continuar.'**
  String dlqRedriveConfirm(int count, String queue);

  /// No description provided for @dlqRedriveDone.
  ///
  /// In es, this message translates to:
  /// **'{count, plural, =1{1 mensaje redistribuido.} other{{count} mensajes redistribuidos.}}'**
  String dlqRedriveDone(int count);

  /// No description provided for @navSectionsLabel.
  ///
  /// In es, this message translates to:
  /// **'Secciones del backoffice'**
  String get navSectionsLabel;

  /// No description provided for @valueNone.
  ///
  /// In es, this message translates to:
  /// **'-'**
  String get valueNone;

  /// No description provided for @filterStatusAll.
  ///
  /// In es, this message translates to:
  /// **'Todos'**
  String get filterStatusAll;

  /// No description provided for @auditActorLine.
  ///
  /// In es, this message translates to:
  /// **'Actor: {actor}'**
  String auditActorLine(String actor);

  /// No description provided for @auditEntityLine.
  ///
  /// In es, this message translates to:
  /// **'Entidad: {entity}'**
  String auditEntityLine(String entity);

  /// No description provided for @traceIdLine.
  ///
  /// In es, this message translates to:
  /// **'Trace ID: {traceId}'**
  String traceIdLine(String traceId);

  /// No description provided for @overviewCount.
  ///
  /// In es, this message translates to:
  /// **'{count}'**
  String overviewCount(int count);

  /// No description provided for @tenantPlanLine.
  ///
  /// In es, this message translates to:
  /// **'Plan: {plan}'**
  String tenantPlanLine(String plan);

  /// No description provided for @tenantRegionLine.
  ///
  /// In es, this message translates to:
  /// **'Región: {region}'**
  String tenantRegionLine(String region);

  /// No description provided for @tenantShardGroupLine.
  ///
  /// In es, this message translates to:
  /// **'Grupo de shards: {shardGroup}'**
  String tenantShardGroupLine(String shardGroup);

  /// No description provided for @tenantUsersLine.
  ///
  /// In es, this message translates to:
  /// **'Usuarios: {count}'**
  String tenantUsersLine(int count);

  /// No description provided for @sagaTypeLine.
  ///
  /// In es, this message translates to:
  /// **'Tipo: {type}'**
  String sagaTypeLine(String type);

  /// No description provided for @sagaTenantLine.
  ///
  /// In es, this message translates to:
  /// **'Tenant: {tenantId}'**
  String sagaTenantLine(String tenantId);

  /// No description provided for @sagaCurrentStepLine.
  ///
  /// In es, this message translates to:
  /// **'Último paso: {operation}'**
  String sagaCurrentStepLine(String operation);

  /// No description provided for @sagaUpdatedLine.
  ///
  /// In es, this message translates to:
  /// **'Actualizada: {updatedAt}'**
  String sagaUpdatedLine(String updatedAt);

  /// No description provided for @sagaErrorCodeLine.
  ///
  /// In es, this message translates to:
  /// **'Código de error: {code}'**
  String sagaErrorCodeLine(String code);

  /// No description provided for @dlqMessagesHeading.
  ///
  /// In es, this message translates to:
  /// **'Mensajes: {queue}'**
  String dlqMessagesHeading(String queue);

  /// No description provided for @dlqMessageTypeLine.
  ///
  /// In es, this message translates to:
  /// **'Tipo: {type}'**
  String dlqMessageTypeLine(String type);

  /// No description provided for @dlqFirstErrorLine.
  ///
  /// In es, this message translates to:
  /// **'Primer error: {error}'**
  String dlqFirstErrorLine(String error);

  /// No description provided for @dlqSentAtLine.
  ///
  /// In es, this message translates to:
  /// **'Enviado: {sentAt}'**
  String dlqSentAtLine(String sentAt);

  /// No description provided for @companyConsoleTitle.
  ///
  /// In es, this message translates to:
  /// **'Consola de la empresa'**
  String get companyConsoleTitle;

  /// No description provided for @consolePlacementsTitle.
  ///
  /// In es, this message translates to:
  /// **'Ubicación por servicio'**
  String get consolePlacementsTitle;

  /// No description provided for @consoleSagasTitle.
  ///
  /// In es, this message translates to:
  /// **'Sagas sin cerrar'**
  String get consoleSagasTitle;

  /// No description provided for @consoleBillingTitle.
  ///
  /// In es, this message translates to:
  /// **'Facturación'**
  String get consoleBillingTitle;

  /// No description provided for @consoleServiceUnavailable.
  ///
  /// In es, this message translates to:
  /// **'{service}: sin respuesta'**
  String consoleServiceUnavailable(String service);

  /// No description provided for @consoleNoPlacement.
  ///
  /// In es, this message translates to:
  /// **'{service}: sin datos de la empresa'**
  String consoleNoPlacement(String service);

  /// No description provided for @consolePlacementLine.
  ///
  /// In es, this message translates to:
  /// **'{service}: {region} · {status} · {shards}'**
  String consolePlacementLine(
    String service,
    String region,
    String status,
    String shards,
  );

  /// No description provided for @consoleNoSagas.
  ///
  /// In es, this message translates to:
  /// **'Ninguna saga pendiente.'**
  String get consoleNoSagas;

  /// No description provided for @consoleSagaLine.
  ///
  /// In es, this message translates to:
  /// **'{service} · {type} · paso {step} · {attempts} intentos'**
  String consoleSagaLine(String service, String type, int step, int attempts);

  /// No description provided for @consoleSagaError.
  ///
  /// In es, this message translates to:
  /// **'Último error: {code}'**
  String consoleSagaError(String code);

  /// No description provided for @consoleUnknownStatus.
  ///
  /// In es, this message translates to:
  /// **'Desconocido'**
  String get consoleUnknownStatus;

  /// No description provided for @consoleBillingUnavailable.
  ///
  /// In es, this message translates to:
  /// **'Facturación no respondió'**
  String get consoleBillingUnavailable;

  /// No description provided for @consoleNoSubscription.
  ///
  /// In es, this message translates to:
  /// **'Sin suscripción'**
  String get consoleNoSubscription;

  /// No description provided for @consoleBillingLine.
  ///
  /// In es, this message translates to:
  /// **'Plan {plan} · {status} · {count} facturas abiertas'**
  String consoleBillingLine(String plan, String status, int count);

  /// No description provided for @tenantsPartial.
  ///
  /// In es, this message translates to:
  /// **'Una parte de las empresas no respondió: la lista puede estar incompleta.'**
  String get tenantsPartial;

  /// No description provided for @tenantsLoadMore.
  ///
  /// In es, this message translates to:
  /// **'Cargar más'**
  String get tenantsLoadMore;

  /// No description provided for @tenantsLoadMoreError.
  ///
  /// In es, this message translates to:
  /// **'No se pudo cargar la siguiente página. Intenta de nuevo.'**
  String get tenantsLoadMoreError;

  /// No description provided for @companyMove.
  ///
  /// In es, this message translates to:
  /// **'Mover a otro grupo de shards'**
  String get companyMove;

  /// No description provided for @companyMoveTarget.
  ///
  /// In es, this message translates to:
  /// **'Grupo de shards de destino'**
  String get companyMoveTarget;

  /// No description provided for @companyMoveTargetOption.
  ///
  /// In es, this message translates to:
  /// **'{group} ({region})'**
  String companyMoveTargetOption(String group, String region);

  /// No description provided for @companyMoveNoTargets.
  ///
  /// In es, this message translates to:
  /// **'No hay otro grupo de shards al que mover esta empresa.'**
  String get companyMoveNoTargets;

  /// No description provided for @companyMoveStarted.
  ///
  /// In es, this message translates to:
  /// **'Traslado iniciado. Síguelo en las sagas de la empresa.'**
  String get companyMoveStarted;

  /// No description provided for @companyClose.
  ///
  /// In es, this message translates to:
  /// **'Cerrar definitivamente'**
  String get companyClose;

  /// No description provided for @companyCloseHelp.
  ///
  /// In es, this message translates to:
  /// **'Cada servicio borra la empresa y el acceso de sus miembros. Las facturas quedan archivadas y los registros legales, bloqueados. No se puede deshacer.'**
  String get companyCloseHelp;

  /// No description provided for @companyCloseStarted.
  ///
  /// In es, this message translates to:
  /// **'Cierre iniciado. Síguelo en las sagas de la empresa.'**
  String get companyCloseStarted;

  /// No description provided for @consoleCompanyLine.
  ///
  /// In es, this message translates to:
  /// **'{slug} · {region}'**
  String consoleCompanyLine(String slug, String region);

  /// No description provided for @consoleCompanyUnavailable.
  ///
  /// In es, this message translates to:
  /// **'identity: sin respuesta'**
  String get consoleCompanyUnavailable;

  /// No description provided for @navJobs.
  ///
  /// In es, this message translates to:
  /// **'Tareas programadas'**
  String get navJobs;

  /// No description provided for @jobsTitle.
  ///
  /// In es, this message translates to:
  /// **'Tareas programadas'**
  String get jobsTitle;

  /// No description provided for @jobsSubtitle.
  ///
  /// In es, this message translates to:
  /// **'El trabajo periódico de cada servicio, sus últimas ejecuciones y una ejecución manual.'**
  String get jobsSubtitle;

  /// No description provided for @jobsEmpty.
  ///
  /// In es, this message translates to:
  /// **'Ningún servicio respondió.'**
  String get jobsEmpty;

  /// No description provided for @jobsServiceUnavailable.
  ///
  /// In es, this message translates to:
  /// **'{service}: sin respuesta'**
  String jobsServiceUnavailable(String service);

  /// No description provided for @jobsServiceEmpty.
  ///
  /// In es, this message translates to:
  /// **'{service}: sin tareas'**
  String jobsServiceEmpty(String service);

  /// No description provided for @jobsEveryMinutes.
  ///
  /// In es, this message translates to:
  /// **'{minutes, plural, =1{Cada minuto} other{Cada {minutes} minutos}}'**
  String jobsEveryMinutes(int minutes);

  /// No description provided for @jobsCron.
  ///
  /// In es, this message translates to:
  /// **'Cron: {expression} (UTC)'**
  String jobsCron(String expression);

  /// No description provided for @jobsNeverRan.
  ///
  /// In es, this message translates to:
  /// **'Aún no hay ejecuciones guardadas.'**
  String get jobsNeverRan;

  /// No description provided for @jobsLastSucceeded.
  ///
  /// In es, this message translates to:
  /// **'Última ejecución correcta: {at}'**
  String jobsLastSucceeded(String at);

  /// No description provided for @jobsLastFailed.
  ///
  /// In es, this message translates to:
  /// **'Última ejecución fallida: {at}'**
  String jobsLastFailed(String at);

  /// No description provided for @jobsSelectJob.
  ///
  /// In es, this message translates to:
  /// **'Elige una tarea para ver sus ejecuciones.'**
  String get jobsSelectJob;

  /// No description provided for @jobsRunsHeading.
  ///
  /// In es, this message translates to:
  /// **'Ejecuciones: {job}'**
  String jobsRunsHeading(String job);

  /// No description provided for @jobsRunsEmpty.
  ///
  /// In es, this message translates to:
  /// **'La tarea no tiene ejecuciones guardadas.'**
  String get jobsRunsEmpty;

  /// No description provided for @jobsRunSucceeded.
  ///
  /// In es, this message translates to:
  /// **'Correcta'**
  String get jobsRunSucceeded;

  /// No description provided for @jobsRunFailed.
  ///
  /// In es, this message translates to:
  /// **'Fallida'**
  String get jobsRunFailed;

  /// No description provided for @jobsRunManual.
  ///
  /// In es, this message translates to:
  /// **'Manual'**
  String get jobsRunManual;

  /// No description provided for @jobsRunScheduled.
  ///
  /// In es, this message translates to:
  /// **'Programada'**
  String get jobsRunScheduled;

  /// No description provided for @jobsRunTimes.
  ///
  /// In es, this message translates to:
  /// **'Inició {startedAt} · terminó {finishedAt}'**
  String jobsRunTimes(String startedAt, String finishedAt);

  /// No description provided for @jobsRunFailedItems.
  ///
  /// In es, this message translates to:
  /// **'{count, plural, =1{1 elemento queda para la siguiente ejecución} other{{count} elementos quedan para la siguiente ejecución}}'**
  String jobsRunFailedItems(int count);

  /// No description provided for @jobsRunError.
  ///
  /// In es, this message translates to:
  /// **'Error: {error}'**
  String jobsRunError(String error);

  /// No description provided for @jobsRunNow.
  ///
  /// In es, this message translates to:
  /// **'Ejecutar ahora'**
  String get jobsRunNow;

  /// No description provided for @jobsRunStarted.
  ///
  /// In es, this message translates to:
  /// **'La ejecución empezó; recarga para verla.'**
  String get jobsRunStarted;

  /// No description provided for @jobsRunAlreadyRunning.
  ///
  /// In es, this message translates to:
  /// **'Ya hay una ejecución de la tarea en curso.'**
  String get jobsRunAlreadyRunning;

  /// No description provided for @jobsRunUnknown.
  ///
  /// In es, this message translates to:
  /// **'El servicio ya no tiene esa tarea.'**
  String get jobsRunUnknown;

  /// No description provided for @navLongJobs.
  ///
  /// In es, this message translates to:
  /// **'Trabajos largos'**
  String get navLongJobs;

  /// No description provided for @longJobsTitle.
  ///
  /// In es, this message translates to:
  /// **'Trabajos largos'**
  String get longJobsTitle;

  /// No description provided for @longJobsSubtitle.
  ///
  /// In es, this message translates to:
  /// **'Los lotes e informes que cada servicio ejecuta durante minutos u horas, con su avance, y su cancelación.'**
  String get longJobsSubtitle;

  /// No description provided for @longJobsServicesLabel.
  ///
  /// In es, this message translates to:
  /// **'Servicios'**
  String get longJobsServicesLabel;

  /// No description provided for @longJobsSelectService.
  ///
  /// In es, this message translates to:
  /// **'Elige un servicio para ver sus trabajos largos.'**
  String get longJobsSelectService;

  /// No description provided for @longJobsEmpty.
  ///
  /// In es, this message translates to:
  /// **'El servicio no tiene trabajos largos guardados.'**
  String get longJobsEmpty;

  /// No description provided for @longJobsHeading.
  ///
  /// In es, this message translates to:
  /// **'{kind} · {state}'**
  String longJobsHeading(String kind, String state);

  /// No description provided for @longJobsQueued.
  ///
  /// In es, this message translates to:
  /// **'En cola'**
  String get longJobsQueued;

  /// No description provided for @longJobsRunning.
  ///
  /// In es, this message translates to:
  /// **'En curso'**
  String get longJobsRunning;

  /// No description provided for @longJobsSucceeded.
  ///
  /// In es, this message translates to:
  /// **'Terminado'**
  String get longJobsSucceeded;

  /// No description provided for @longJobsFailed.
  ///
  /// In es, this message translates to:
  /// **'Fallido'**
  String get longJobsFailed;

  /// No description provided for @longJobsCancelledState.
  ///
  /// In es, this message translates to:
  /// **'Cancelado'**
  String get longJobsCancelledState;

  /// No description provided for @longJobsKey.
  ///
  /// In es, this message translates to:
  /// **'Clave: {key}'**
  String longJobsKey(String key);

  /// No description provided for @longJobsDone.
  ///
  /// In es, this message translates to:
  /// **'{done} elementos hechos'**
  String longJobsDone(int done);

  /// No description provided for @longJobsProgress.
  ///
  /// In es, this message translates to:
  /// **'{done} de {total} elementos'**
  String longJobsProgress(int done, int total);

  /// No description provided for @longJobsQueuedAt.
  ///
  /// In es, this message translates to:
  /// **'En cola desde {at}'**
  String longJobsQueuedAt(String at);

  /// No description provided for @longJobsTimes.
  ///
  /// In es, this message translates to:
  /// **'En cola {createdAt} · terminado {finishedAt}'**
  String longJobsTimes(String createdAt, String finishedAt);

  /// No description provided for @longJobsAttempts.
  ///
  /// In es, this message translates to:
  /// **'{count, plural, =1{1 intento} other{{count} intentos}}'**
  String longJobsAttempts(int count);

  /// No description provided for @longJobsCancelRequested.
  ///
  /// In es, this message translates to:
  /// **'Cancelación pedida; el proceso lo detiene en su próximo latido.'**
  String get longJobsCancelRequested;

  /// No description provided for @longJobsError.
  ///
  /// In es, this message translates to:
  /// **'Último error: {error}'**
  String longJobsError(String error);

  /// No description provided for @longJobsCancel.
  ///
  /// In es, this message translates to:
  /// **'Cancelar'**
  String get longJobsCancel;

  /// No description provided for @longJobsCancelled.
  ///
  /// In es, this message translates to:
  /// **'El trabajo se canceló; si está en curso se detiene en su próximo latido.'**
  String get longJobsCancelled;

  /// No description provided for @longJobsAlreadyFinished.
  ///
  /// In es, this message translates to:
  /// **'El trabajo ya había terminado.'**
  String get longJobsAlreadyFinished;

  /// No description provided for @navFlags.
  ///
  /// In es, this message translates to:
  /// **'Feature flags'**
  String get navFlags;

  /// No description provided for @flagsTitle.
  ///
  /// In es, this message translates to:
  /// **'Feature flags'**
  String get flagsTitle;

  /// No description provided for @flagsSubtitle.
  ///
  /// In es, this message translates to:
  /// **'Las reglas de los flags de cada servicio, de su configuración o guardadas por un operador.'**
  String get flagsSubtitle;

  /// No description provided for @flagsServicesLabel.
  ///
  /// In es, this message translates to:
  /// **'Servicios'**
  String get flagsServicesLabel;

  /// No description provided for @flagsSelectService.
  ///
  /// In es, this message translates to:
  /// **'Elige un servicio para ver sus flags.'**
  String get flagsSelectService;

  /// No description provided for @flagsEditable.
  ///
  /// In es, this message translates to:
  /// **'Este servicio guarda sus reglas en su base de datos.'**
  String get flagsEditable;

  /// No description provided for @flagsReadOnly.
  ///
  /// In es, this message translates to:
  /// **'Este servicio lee sus reglas de su configuración.'**
  String get flagsReadOnly;

  /// No description provided for @flagsEmpty.
  ///
  /// In es, this message translates to:
  /// **'El servicio no tiene reglas de flags.'**
  String get flagsEmpty;

  /// No description provided for @flagsNew.
  ///
  /// In es, this message translates to:
  /// **'Nueva regla'**
  String get flagsNew;

  /// No description provided for @flagsEdit.
  ///
  /// In es, this message translates to:
  /// **'Editar regla'**
  String get flagsEdit;

  /// No description provided for @flagsRemove.
  ///
  /// In es, this message translates to:
  /// **'Quitar regla'**
  String get flagsRemove;

  /// No description provided for @flagsSaved.
  ///
  /// In es, this message translates to:
  /// **'La regla quedó guardada; cada instancia la aplica en menos de un minuto.'**
  String get flagsSaved;

  /// No description provided for @flagsRemoved.
  ///
  /// In es, this message translates to:
  /// **'Se quitó la regla guardada.'**
  String get flagsRemoved;

  /// No description provided for @flagsNotFound.
  ///
  /// In es, this message translates to:
  /// **'El flag no tenía regla guardada.'**
  String get flagsNotFound;

  /// No description provided for @flagsLimitReached.
  ///
  /// In es, this message translates to:
  /// **'El servicio ya guarda el máximo de reglas.'**
  String get flagsLimitReached;

  /// No description provided for @flagsOn.
  ///
  /// In es, this message translates to:
  /// **'Activo'**
  String get flagsOn;

  /// No description provided for @flagsOff.
  ///
  /// In es, this message translates to:
  /// **'Inactivo'**
  String get flagsOff;

  /// No description provided for @flagsRollout.
  ///
  /// In es, this message translates to:
  /// **'Despliegue: {percent}%'**
  String flagsRollout(int percent);

  /// No description provided for @flagsStored.
  ///
  /// In es, this message translates to:
  /// **'Guardada por un operador'**
  String get flagsStored;

  /// No description provided for @flagsConfigured.
  ///
  /// In es, this message translates to:
  /// **'De la configuración'**
  String get flagsConfigured;

  /// No description provided for @flagsTenants.
  ///
  /// In es, this message translates to:
  /// **'Tenants: {values}'**
  String flagsTenants(String values);

  /// No description provided for @flagsUsers.
  ///
  /// In es, this message translates to:
  /// **'Usuarios: {values}'**
  String flagsUsers(String values);

  /// No description provided for @flagsPlans.
  ///
  /// In es, this message translates to:
  /// **'Planes: {values}'**
  String flagsPlans(String values);

  /// No description provided for @flagsGroups.
  ///
  /// In es, this message translates to:
  /// **'Grupos: {values}'**
  String flagsGroups(String values);

  /// No description provided for @flagsVariant.
  ///
  /// In es, this message translates to:
  /// **'Variante: {variant}'**
  String flagsVariant(String variant);

  /// No description provided for @flagsFieldName.
  ///
  /// In es, this message translates to:
  /// **'Flag'**
  String get flagsFieldName;

  /// No description provided for @flagsFieldEnabled.
  ///
  /// In es, this message translates to:
  /// **'Activo'**
  String get flagsFieldEnabled;

  /// No description provided for @flagsFieldRollout.
  ///
  /// In es, this message translates to:
  /// **'Porcentaje de despliegue'**
  String get flagsFieldRollout;

  /// No description provided for @flagsFieldRolloutError.
  ///
  /// In es, this message translates to:
  /// **'Un número entero de 0 a 100.'**
  String get flagsFieldRolloutError;

  /// No description provided for @flagsFieldVariant.
  ///
  /// In es, this message translates to:
  /// **'Variante (opcional)'**
  String get flagsFieldVariant;

  /// No description provided for @flagsFieldTenants.
  ///
  /// In es, this message translates to:
  /// **'Tenants, separados por comas'**
  String get flagsFieldTenants;

  /// No description provided for @flagsFieldUsers.
  ///
  /// In es, this message translates to:
  /// **'Usuarios, separados por comas'**
  String get flagsFieldUsers;

  /// No description provided for @flagsFieldPlans.
  ///
  /// In es, this message translates to:
  /// **'Planes, separados por comas'**
  String get flagsFieldPlans;

  /// No description provided for @flagsFieldGroups.
  ///
  /// In es, this message translates to:
  /// **'Grupos, separados por comas'**
  String get flagsFieldGroups;

  /// No description provided for @flagsRuleTitle.
  ///
  /// In es, this message translates to:
  /// **'{flag} · {state}'**
  String flagsRuleTitle(String flag, String state);

  /// No description provided for @flagsRuleDetail.
  ///
  /// In es, this message translates to:
  /// **'{rollout} · {source}'**
  String flagsRuleDetail(String rollout, String source);

  /// No description provided for @navAgreements.
  ///
  /// In es, this message translates to:
  /// **'Acuerdos'**
  String get navAgreements;

  /// No description provided for @agreementsTitle.
  ///
  /// In es, this message translates to:
  /// **'Acuerdos'**
  String get agreementsTitle;

  /// No description provided for @agreementsSubtitle.
  ///
  /// In es, this message translates to:
  /// **'Términos, consentimientos y contratos que aceptan personas y empresas. Una versión publicada no cambia.'**
  String get agreementsSubtitle;

  /// No description provided for @agreementsEmpty.
  ///
  /// In es, this message translates to:
  /// **'No se ha publicado ningún acuerdo.'**
  String get agreementsEmpty;

  /// No description provided for @agreementsNew.
  ///
  /// In es, this message translates to:
  /// **'Nuevo acuerdo'**
  String get agreementsNew;

  /// No description provided for @agreementsNewVersion.
  ///
  /// In es, this message translates to:
  /// **'Publicar una versión'**
  String get agreementsNewVersion;

  /// No description provided for @agreementsPublish.
  ///
  /// In es, this message translates to:
  /// **'Publicar'**
  String get agreementsPublish;

  /// No description provided for @agreementsPublished.
  ///
  /// In es, this message translates to:
  /// **'Se publicó la versión {version}.'**
  String agreementsPublished(int version);

  /// No description provided for @agreementsCardTitle.
  ///
  /// In es, this message translates to:
  /// **'{title} ({key})'**
  String agreementsCardTitle(String title, String key);

  /// No description provided for @agreementsCardDetail.
  ///
  /// In es, this message translates to:
  /// **'{type} · lo acepta {subject} · {method}'**
  String agreementsCardDetail(String type, String subject, String method);

  /// No description provided for @agreementsBlocking.
  ///
  /// In es, this message translates to:
  /// **'Bloqueante'**
  String get agreementsBlocking;

  /// No description provided for @agreementsOptional.
  ///
  /// In es, this message translates to:
  /// **'Opcional'**
  String get agreementsOptional;

  /// No description provided for @agreementsRevocable.
  ///
  /// In es, this message translates to:
  /// **'Se puede retirar'**
  String get agreementsRevocable;

  /// No description provided for @agreementsMajor.
  ///
  /// In es, this message translates to:
  /// **'mayor'**
  String get agreementsMajor;

  /// No description provided for @agreementsMinor.
  ///
  /// In es, this message translates to:
  /// **'menor'**
  String get agreementsMinor;

  /// No description provided for @agreementsVersion.
  ///
  /// In es, this message translates to:
  /// **'v{version} · {language} · desde {effective} · {change} · {audiences}'**
  String agreementsVersion(
    int version,
    String language,
    String effective,
    String change,
    String audiences,
  );

  /// No description provided for @agreementsEveryone.
  ///
  /// In es, this message translates to:
  /// **'La versión se publica para todos.'**
  String get agreementsEveryone;

  /// No description provided for @agreementsFieldKey.
  ///
  /// In es, this message translates to:
  /// **'Clave'**
  String get agreementsFieldKey;

  /// No description provided for @agreementsFieldTitle.
  ///
  /// In es, this message translates to:
  /// **'Título'**
  String get agreementsFieldTitle;

  /// No description provided for @agreementsFieldType.
  ///
  /// In es, this message translates to:
  /// **'Tipo'**
  String get agreementsFieldType;

  /// No description provided for @agreementsFieldSubject.
  ///
  /// In es, this message translates to:
  /// **'Lo acepta'**
  String get agreementsFieldSubject;

  /// No description provided for @agreementsFieldMethod.
  ///
  /// In es, this message translates to:
  /// **'Método de aceptación'**
  String get agreementsFieldMethod;

  /// No description provided for @agreementsFieldBlocking.
  ///
  /// In es, this message translates to:
  /// **'Bloquea el producto hasta aceptarlo'**
  String get agreementsFieldBlocking;

  /// No description provided for @agreementsFieldRevocable.
  ///
  /// In es, this message translates to:
  /// **'Se puede retirar'**
  String get agreementsFieldRevocable;

  /// No description provided for @agreementsFieldFile.
  ///
  /// In es, this message translates to:
  /// **'Id del documento en files'**
  String get agreementsFieldFile;

  /// No description provided for @agreementsFieldSha256.
  ///
  /// In es, this message translates to:
  /// **'SHA-256 del documento (base64)'**
  String get agreementsFieldSha256;

  /// No description provided for @agreementsFieldLanguage.
  ///
  /// In es, this message translates to:
  /// **'Idioma'**
  String get agreementsFieldLanguage;

  /// No description provided for @agreementsFieldEffective.
  ///
  /// In es, this message translates to:
  /// **'Fecha de vigencia (AAAA-MM-DD, UTC)'**
  String get agreementsFieldEffective;

  /// No description provided for @agreementsFieldEffectiveError.
  ///
  /// In es, this message translates to:
  /// **'Una fecha AAAA-MM-DD.'**
  String get agreementsFieldEffectiveError;

  /// No description provided for @agreementsFieldMajor.
  ///
  /// In es, this message translates to:
  /// **'Cambio mayor: todos lo aceptan de nuevo'**
  String get agreementsFieldMajor;

  /// No description provided for @agreementsFieldGrace.
  ///
  /// In es, this message translates to:
  /// **'Días de gracia antes de bloquear'**
  String get agreementsFieldGrace;

  /// No description provided for @agreementsFieldGraceError.
  ///
  /// In es, this message translates to:
  /// **'Un número entero de 0 a {max}.'**
  String agreementsFieldGraceError(int max);

  /// No description provided for @navReconciliation.
  ///
  /// In es, this message translates to:
  /// **'Conciliación'**
  String get navReconciliation;

  /// No description provided for @reconciliationTitle.
  ///
  /// In es, this message translates to:
  /// **'Conciliación'**
  String get reconciliationTitle;

  /// No description provided for @reconciliationSubtitle.
  ///
  /// In es, this message translates to:
  /// **'Los movimientos que cada servicio no pudo cruzar con los extractos externos, hasta que alguien los explique.'**
  String get reconciliationSubtitle;

  /// No description provided for @reconciliationService.
  ///
  /// In es, this message translates to:
  /// **'{service}: {count, plural, =0{sin excepciones abiertas} =1{1 excepción abierta} other{{count} excepciones abiertas}}'**
  String reconciliationService(String service, int count);

  /// No description provided for @reconciliationUnavailable.
  ///
  /// In es, this message translates to:
  /// **'{service} no respondió.'**
  String reconciliationUnavailable(String service);

  /// No description provided for @reconciliationEmpty.
  ///
  /// In es, this message translates to:
  /// **'Todo cuadró.'**
  String get reconciliationEmpty;

  /// No description provided for @reconciliationInternal.
  ///
  /// In es, this message translates to:
  /// **'Registro propio'**
  String get reconciliationInternal;

  /// No description provided for @reconciliationExternal.
  ///
  /// In es, this message translates to:
  /// **'Línea del extracto'**
  String get reconciliationExternal;

  /// No description provided for @reconciliationHeading.
  ///
  /// In es, this message translates to:
  /// **'{side} · {amount} {currency}'**
  String reconciliationHeading(String side, String amount, String currency);

  /// No description provided for @reconciliationMovement.
  ///
  /// In es, this message translates to:
  /// **'Movimiento {movementId}'**
  String reconciliationMovement(String movementId);

  /// No description provided for @reconciliationReference.
  ///
  /// In es, this message translates to:
  /// **'Referencia {reference}'**
  String reconciliationReference(String reference);

  /// No description provided for @reconciliationDates.
  ///
  /// In es, this message translates to:
  /// **'El {movementDate} · abierta desde {createdAt}'**
  String reconciliationDates(String movementDate, String createdAt);

  /// No description provided for @reconciliationRun.
  ///
  /// In es, this message translates to:
  /// **'Corrida {run}'**
  String reconciliationRun(String run);

  /// No description provided for @reconciliationUnassigned.
  ///
  /// In es, this message translates to:
  /// **'Nadie la trabaja aún'**
  String get reconciliationUnassigned;

  /// No description provided for @reconciliationOwner.
  ///
  /// In es, this message translates to:
  /// **'La trabaja {owner}'**
  String reconciliationOwner(String owner);

  /// No description provided for @reconciliationAssign.
  ///
  /// In es, this message translates to:
  /// **'Asignar'**
  String get reconciliationAssign;

  /// No description provided for @reconciliationAssignHelp.
  ///
  /// In es, this message translates to:
  /// **'La persona que va a averiguar qué explica este movimiento.'**
  String get reconciliationAssignHelp;

  /// No description provided for @reconciliationOwnerLabel.
  ///
  /// In es, this message translates to:
  /// **'Responsable'**
  String get reconciliationOwnerLabel;

  /// No description provided for @reconciliationAssigned.
  ///
  /// In es, this message translates to:
  /// **'Excepción asignada.'**
  String get reconciliationAssigned;

  /// No description provided for @reconciliationResolve.
  ///
  /// In es, this message translates to:
  /// **'Resolver'**
  String get reconciliationResolve;

  /// No description provided for @reconciliationResolveHelp.
  ///
  /// In es, this message translates to:
  /// **'Qué explica el movimiento o cómo se corrigió. Queda guardado con la excepción.'**
  String get reconciliationResolveHelp;

  /// No description provided for @reconciliationResolutionLabel.
  ///
  /// In es, this message translates to:
  /// **'Resolución'**
  String get reconciliationResolutionLabel;

  /// No description provided for @reconciliationResolved.
  ///
  /// In es, this message translates to:
  /// **'Excepción resuelta.'**
  String get reconciliationResolved;

  /// No description provided for @reconciliationNoLongerOpen.
  ///
  /// In es, this message translates to:
  /// **'La excepción ya no estaba abierta.'**
  String get reconciliationNoLongerOpen;
}

class _BackofficeLocalizationsDelegate
    extends LocalizationsDelegate<BackofficeLocalizations> {
  const _BackofficeLocalizationsDelegate();

  @override
  Future<BackofficeLocalizations> load(Locale locale) {
    return SynchronousFuture<BackofficeLocalizations>(
      lookupBackofficeLocalizations(locale),
    );
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['en', 'es'].contains(locale.languageCode);

  @override
  bool shouldReload(_BackofficeLocalizationsDelegate old) => false;
}

BackofficeLocalizations lookupBackofficeLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'en':
      return BackofficeLocalizationsEn();
    case 'es':
      return BackofficeLocalizationsEs();
  }

  throw FlutterError(
    'BackofficeLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}

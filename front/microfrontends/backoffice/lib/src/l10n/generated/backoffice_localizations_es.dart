// ignore_for_file: deprecated_member_use

// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'backoffice_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Spanish Castilian (`es`).
class BackofficeLocalizationsEs extends BackofficeLocalizations {
  BackofficeLocalizationsEs([String locale = 'es']) : super(locale);

  @override
  String get navOverview => 'Resumen';

  @override
  String get navTenants => 'Tenants';

  @override
  String get navSagas => 'Sagas';

  @override
  String get navDlq => 'Colas muertas';

  @override
  String get loadError => 'No se pudo cargar la información. Intenta de nuevo.';

  @override
  String get notFound => 'No encontramos este registro.';

  @override
  String get filterStatus => 'Estado';

  @override
  String get auditTitle => 'Auditoría';

  @override
  String get auditEmpty => 'Sin registros de auditoría.';

  @override
  String get overviewTitle => 'Backoffice';

  @override
  String get overviewSubtitle => 'Estado de la plataforma en este momento.';

  @override
  String get cardTenants => 'Tenants';

  @override
  String get cardSagas => 'Sagas que requieren intervención';

  @override
  String get cardDlq => 'Mensajes en colas muertas';

  @override
  String get cardOpen => 'Ver detalle';

  @override
  String get tenantsTitle => 'Tenants';

  @override
  String get tenantSearchLabel => 'Buscar por nombre o slug';

  @override
  String get tenantsEmpty => 'Ningún tenant coincide con los filtros.';

  @override
  String get tenantDetailTitle => 'Detalle del tenant';

  @override
  String get tenantStatusActive => 'Activo';

  @override
  String get tenantStatusSuspended => 'Suspendido';

  @override
  String get tenantStatusProvisioning => 'Aprovisionando';

  @override
  String get tenantStatusDeleting => 'Eliminando';

  @override
  String get regionEuWest => 'Europa oeste';

  @override
  String get regionUsEast => 'Estados Unidos este';

  @override
  String get regionSaEast => 'Sudamérica este';

  @override
  String get sagasTitle => 'Sagas';

  @override
  String get sagasEmpty => 'No hay sagas con este estado.';

  @override
  String get sagaDetailTitle => 'Detalle de la saga';

  @override
  String get sagaSteps => 'Pasos';

  @override
  String get sagaStepsEmpty => 'La saga aún no ha ejecutado pasos.';

  @override
  String get sagaManualActions => 'Acciones manuales';

  @override
  String get sagaIntervention => 'Requiere intervención';

  @override
  String get sagaActionDone => 'Acción registrada en la auditoría.';

  @override
  String get companySuspend => 'Suspender empresa';

  @override
  String get companyReactivate => 'Reactivar empresa';

  @override
  String get companyStatusChanged =>
      'Estado de la empresa actualizado y registrado en la auditoría.';

  @override
  String get reasonLabel => 'Motivo (obligatorio)';

  @override
  String get reasonHelp =>
      'Explica por qué haces esta acción. Queda registrado en la auditoría.';

  @override
  String get sagaStatusRunning => 'En ejecución';

  @override
  String get sagaStatusSuspended => 'Suspendida';

  @override
  String get sagaStatusCompleted => 'Completada';

  @override
  String get sagaStatusCompensating => 'Compensando';

  @override
  String get sagaStatusCompensated => 'Compensada';

  @override
  String get sagaStatusCompensationFailed => 'Compensación fallida';

  @override
  String get sagaStatusRequiresIntervention => 'Requiere intervención';

  @override
  String get sagaStatusResolved => 'Resuelta a mano';

  @override
  String get sagaDirectionForward => 'Avance';

  @override
  String get sagaDirectionCompensation => 'Compensación';

  @override
  String get stepStatusDispatched => 'Despachado';

  @override
  String get stepStatusSucceeded => 'Correcto';

  @override
  String get stepStatusUncertain => 'Incierto';

  @override
  String get stepStatusFailed => 'Fallido';

  @override
  String get manualActionRetryStep => 'Reintentar paso';

  @override
  String get manualActionForceCompensation => 'Forzar compensación';

  @override
  String get manualActionMarkResolved => 'Marcar como resuelta';

  @override
  String sagaStepLabel(int order, String operation) {
    return '$order. $operation';
  }

  @override
  String get dlqTitle => 'Colas muertas';

  @override
  String get dlqSubtitle => 'Mensajes que agotaron sus reintentos.';

  @override
  String get dlqEmpty => 'No hay colas configuradas.';

  @override
  String get dlqSelectQueue => 'Elige una cola para ver sus mensajes.';

  @override
  String get dlqMessagesEmpty => 'La cola no tiene mensajes.';

  @override
  String get dlqRedrive => 'Redistribuir';

  @override
  String get dlqRedriveTitle => 'Redistribuir mensajes';

  @override
  String dlqMessagesCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count mensajes',
      one: '1 mensaje',
    );
    return '$_temp0';
  }

  @override
  String dlqReceiveCount(int count) {
    return 'Recepciones: $count';
  }

  @override
  String dlqRedriveConfirm(int count, String queue) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count mensajes',
      one: '1 mensaje',
    );
    return 'Se moverán $_temp0 de \"$queue\" a su cola de origen. Revisa el primer error antes de continuar.';
  }

  @override
  String dlqRedriveDone(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count mensajes redistribuidos.',
      one: '1 mensaje redistribuido.',
    );
    return '$_temp0';
  }

  @override
  String get navSectionsLabel => 'Secciones del backoffice';

  @override
  String get valueNone => '-';

  @override
  String get filterStatusAll => 'Todos';

  @override
  String auditActorLine(String actor) {
    return 'Actor: $actor';
  }

  @override
  String auditEntityLine(String entity) {
    return 'Entidad: $entity';
  }

  @override
  String traceIdLine(String traceId) {
    return 'Trace ID: $traceId';
  }

  @override
  String overviewCount(int count) {
    return '$count';
  }

  @override
  String tenantPlanLine(String plan) {
    return 'Plan: $plan';
  }

  @override
  String tenantRegionLine(String region) {
    return 'Región: $region';
  }

  @override
  String tenantShardGroupLine(String shardGroup) {
    return 'Grupo de shards: $shardGroup';
  }

  @override
  String tenantUsersLine(int count) {
    return 'Usuarios: $count';
  }

  @override
  String sagaTypeLine(String type) {
    return 'Tipo: $type';
  }

  @override
  String sagaTenantLine(String tenantId) {
    return 'Tenant: $tenantId';
  }

  @override
  String sagaCurrentStepLine(String operation) {
    return 'Último paso: $operation';
  }

  @override
  String sagaUpdatedLine(String updatedAt) {
    return 'Actualizada: $updatedAt';
  }

  @override
  String sagaErrorCodeLine(String code) {
    return 'Código de error: $code';
  }

  @override
  String dlqMessagesHeading(String queue) {
    return 'Mensajes: $queue';
  }

  @override
  String dlqMessageTypeLine(String type) {
    return 'Tipo: $type';
  }

  @override
  String dlqFirstErrorLine(String error) {
    return 'Primer error: $error';
  }

  @override
  String dlqSentAtLine(String sentAt) {
    return 'Enviado: $sentAt';
  }

  @override
  String get companyConsoleTitle => 'Consola de la empresa';

  @override
  String get consolePlacementsTitle => 'Ubicación por servicio';

  @override
  String get consoleSagasTitle => 'Sagas sin cerrar';

  @override
  String get consoleBillingTitle => 'Facturación';

  @override
  String consoleServiceUnavailable(String service) {
    return '$service: sin respuesta';
  }

  @override
  String consoleNoPlacement(String service) {
    return '$service: sin datos de la empresa';
  }

  @override
  String consolePlacementLine(
    String service,
    String region,
    String status,
    String shards,
  ) {
    return '$service: $region · $status · $shards';
  }

  @override
  String get consoleNoSagas => 'Ninguna saga pendiente.';

  @override
  String consoleSagaLine(String service, String type, int step, int attempts) {
    return '$service · $type · paso $step · $attempts intentos';
  }

  @override
  String consoleSagaError(String code) {
    return 'Último error: $code';
  }

  @override
  String get consoleUnknownStatus => 'Desconocido';

  @override
  String get consoleBillingUnavailable => 'Facturación no respondió';

  @override
  String get consoleNoSubscription => 'Sin suscripción';

  @override
  String consoleBillingLine(String plan, String status, int count) {
    return 'Plan $plan · $status · $count facturas abiertas';
  }

  @override
  String get tenantsPartial =>
      'Una parte de las empresas no respondió: la lista puede estar incompleta.';

  @override
  String get tenantsLoadMore => 'Cargar más';

  @override
  String get tenantsLoadMoreError =>
      'No se pudo cargar la siguiente página. Intenta de nuevo.';

  @override
  String get companyMove => 'Mover a otro grupo de shards';

  @override
  String get companyMoveTarget => 'Grupo de shards de destino';

  @override
  String companyMoveTargetOption(String group, String region) {
    return '$group ($region)';
  }

  @override
  String get companyMoveNoTargets =>
      'No hay otro grupo de shards al que mover esta empresa.';

  @override
  String get companyMoveStarted =>
      'Traslado iniciado. Síguelo en las sagas de la empresa.';

  @override
  String get companyClose => 'Cerrar definitivamente';

  @override
  String get companyCloseHelp =>
      'Cada servicio borra la empresa y el acceso de sus miembros. Las facturas quedan archivadas y los registros legales, bloqueados. No se puede deshacer.';

  @override
  String get companyCloseStarted =>
      'Cierre iniciado. Síguelo en las sagas de la empresa.';

  @override
  String consoleCompanyLine(String slug, String region) {
    return '$slug · $region';
  }

  @override
  String get consoleCompanyUnavailable => 'identity: sin respuesta';

  @override
  String get navJobs => 'Tareas programadas';

  @override
  String get jobsTitle => 'Tareas programadas';

  @override
  String get jobsSubtitle =>
      'El trabajo periódico de cada servicio, sus últimas ejecuciones y una ejecución manual.';

  @override
  String get jobsEmpty => 'Ningún servicio respondió.';

  @override
  String jobsServiceUnavailable(String service) {
    return '$service: sin respuesta';
  }

  @override
  String jobsServiceEmpty(String service) {
    return '$service: sin tareas';
  }

  @override
  String jobsEveryMinutes(int minutes) {
    String _temp0 = intl.Intl.pluralLogic(
      minutes,
      locale: localeName,
      other: 'Cada $minutes minutos',
      one: 'Cada minuto',
    );
    return '$_temp0';
  }

  @override
  String jobsCron(String expression) {
    return 'Cron: $expression (UTC)';
  }

  @override
  String get jobsNeverRan => 'Aún no hay ejecuciones guardadas.';

  @override
  String jobsLastSucceeded(String at) {
    return 'Última ejecución correcta: $at';
  }

  @override
  String jobsLastFailed(String at) {
    return 'Última ejecución fallida: $at';
  }

  @override
  String get jobsSelectJob => 'Elige una tarea para ver sus ejecuciones.';

  @override
  String jobsRunsHeading(String job) {
    return 'Ejecuciones: $job';
  }

  @override
  String get jobsRunsEmpty => 'La tarea no tiene ejecuciones guardadas.';

  @override
  String get jobsRunSucceeded => 'Correcta';

  @override
  String get jobsRunFailed => 'Fallida';

  @override
  String get jobsRunManual => 'Manual';

  @override
  String get jobsRunScheduled => 'Programada';

  @override
  String jobsRunTimes(String startedAt, String finishedAt) {
    return 'Inició $startedAt · terminó $finishedAt';
  }

  @override
  String jobsRunFailedItems(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count elementos quedan para la siguiente ejecución',
      one: '1 elemento queda para la siguiente ejecución',
    );
    return '$_temp0';
  }

  @override
  String jobsRunError(String error) {
    return 'Error: $error';
  }

  @override
  String get jobsRunNow => 'Ejecutar ahora';

  @override
  String get jobsRunStarted => 'La ejecución empezó; recarga para verla.';

  @override
  String get jobsRunAlreadyRunning =>
      'Ya hay una ejecución de la tarea en curso.';

  @override
  String get jobsRunUnknown => 'El servicio ya no tiene esa tarea.';

  @override
  String get navLongJobs => 'Trabajos largos';

  @override
  String get longJobsTitle => 'Trabajos largos';

  @override
  String get longJobsSubtitle =>
      'Los lotes e informes que cada servicio ejecuta durante minutos u horas, con su avance, y su cancelación.';

  @override
  String get longJobsServicesLabel => 'Servicios';

  @override
  String get longJobsSelectService =>
      'Elige un servicio para ver sus trabajos largos.';

  @override
  String get longJobsEmpty => 'El servicio no tiene trabajos largos guardados.';

  @override
  String longJobsHeading(String kind, String state) {
    return '$kind · $state';
  }

  @override
  String get longJobsQueued => 'En cola';

  @override
  String get longJobsRunning => 'En curso';

  @override
  String get longJobsSucceeded => 'Terminado';

  @override
  String get longJobsFailed => 'Fallido';

  @override
  String get longJobsCancelledState => 'Cancelado';

  @override
  String longJobsKey(String key) {
    return 'Clave: $key';
  }

  @override
  String longJobsDone(int done) {
    return '$done elementos hechos';
  }

  @override
  String longJobsProgress(int done, int total) {
    return '$done de $total elementos';
  }

  @override
  String longJobsQueuedAt(String at) {
    return 'En cola desde $at';
  }

  @override
  String longJobsTimes(String createdAt, String finishedAt) {
    return 'En cola $createdAt · terminado $finishedAt';
  }

  @override
  String longJobsAttempts(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count intentos',
      one: '1 intento',
    );
    return '$_temp0';
  }

  @override
  String get longJobsCancelRequested =>
      'Cancelación pedida; el proceso lo detiene en su próximo latido.';

  @override
  String longJobsError(String error) {
    return 'Último error: $error';
  }

  @override
  String get longJobsCancel => 'Cancelar';

  @override
  String get longJobsCancelled =>
      'El trabajo se canceló; si está en curso se detiene en su próximo latido.';

  @override
  String get longJobsAlreadyFinished => 'El trabajo ya había terminado.';

  @override
  String get navFlags => 'Feature flags';

  @override
  String get flagsTitle => 'Feature flags';

  @override
  String get flagsSubtitle =>
      'Las reglas de los flags de cada servicio, de su configuración o guardadas por un operador.';

  @override
  String get flagsServicesLabel => 'Servicios';

  @override
  String get flagsSelectService => 'Elige un servicio para ver sus flags.';

  @override
  String get flagsEditable =>
      'Este servicio guarda sus reglas en su base de datos.';

  @override
  String get flagsReadOnly =>
      'Este servicio lee sus reglas de su configuración.';

  @override
  String get flagsEmpty => 'El servicio no tiene reglas de flags.';

  @override
  String get flagsNew => 'Nueva regla';

  @override
  String get flagsEdit => 'Editar regla';

  @override
  String get flagsRemove => 'Quitar regla';

  @override
  String get flagsSaved =>
      'La regla quedó guardada; cada instancia la aplica en menos de un minuto.';

  @override
  String get flagsRemoved => 'Se quitó la regla guardada.';

  @override
  String get flagsNotFound => 'El flag no tenía regla guardada.';

  @override
  String get flagsLimitReached => 'El servicio ya guarda el máximo de reglas.';

  @override
  String get flagsOn => 'Activo';

  @override
  String get flagsOff => 'Inactivo';

  @override
  String flagsRollout(int percent) {
    return 'Despliegue: $percent%';
  }

  @override
  String get flagsStored => 'Guardada por un operador';

  @override
  String get flagsConfigured => 'De la configuración';

  @override
  String flagsTenants(String values) {
    return 'Tenants: $values';
  }

  @override
  String flagsUsers(String values) {
    return 'Usuarios: $values';
  }

  @override
  String flagsPlans(String values) {
    return 'Planes: $values';
  }

  @override
  String flagsGroups(String values) {
    return 'Grupos: $values';
  }

  @override
  String flagsVariant(String variant) {
    return 'Variante: $variant';
  }

  @override
  String get flagsFieldName => 'Flag';

  @override
  String get flagsFieldEnabled => 'Activo';

  @override
  String get flagsFieldRollout => 'Porcentaje de despliegue';

  @override
  String get flagsFieldRolloutError => 'Un número entero de 0 a 100.';

  @override
  String get flagsFieldVariant => 'Variante (opcional)';

  @override
  String get flagsFieldTenants => 'Tenants, separados por comas';

  @override
  String get flagsFieldUsers => 'Usuarios, separados por comas';

  @override
  String get flagsFieldPlans => 'Planes, separados por comas';

  @override
  String get flagsFieldGroups => 'Grupos, separados por comas';

  @override
  String flagsRuleTitle(String flag, String state) {
    return '$flag · $state';
  }

  @override
  String flagsRuleDetail(String rollout, String source) {
    return '$rollout · $source';
  }

  @override
  String get navAgreements => 'Acuerdos';

  @override
  String get agreementsTitle => 'Acuerdos';

  @override
  String get agreementsSubtitle =>
      'Términos, consentimientos y contratos que aceptan personas y empresas. Una versión publicada no cambia.';

  @override
  String get agreementsEmpty => 'No se ha publicado ningún acuerdo.';

  @override
  String get agreementsNew => 'Nuevo acuerdo';

  @override
  String get agreementsNewVersion => 'Publicar una versión';

  @override
  String get agreementsPublish => 'Publicar';

  @override
  String agreementsPublished(int version) {
    return 'Se publicó la versión $version.';
  }

  @override
  String agreementsCardTitle(String title, String key) {
    return '$title ($key)';
  }

  @override
  String agreementsCardDetail(String type, String subject, String method) {
    return '$type · lo acepta $subject · $method';
  }

  @override
  String get agreementsBlocking => 'Bloqueante';

  @override
  String get agreementsOptional => 'Opcional';

  @override
  String get agreementsRevocable => 'Se puede retirar';

  @override
  String get agreementsMajor => 'mayor';

  @override
  String get agreementsMinor => 'menor';

  @override
  String agreementsVersion(
    int version,
    String language,
    String effective,
    String change,
    String audiences,
  ) {
    return 'v$version · $language · desde $effective · $change · $audiences';
  }

  @override
  String get agreementsEveryone => 'La versión se publica para todos.';

  @override
  String get agreementsFieldKey => 'Clave';

  @override
  String get agreementsFieldTitle => 'Título';

  @override
  String get agreementsFieldType => 'Tipo';

  @override
  String get agreementsFieldSubject => 'Lo acepta';

  @override
  String get agreementsFieldMethod => 'Método de aceptación';

  @override
  String get agreementsFieldBlocking => 'Bloquea el producto hasta aceptarlo';

  @override
  String get agreementsFieldRevocable => 'Se puede retirar';

  @override
  String get agreementsFieldFile => 'Id del documento en files';

  @override
  String get agreementsFieldSha256 => 'SHA-256 del documento (base64)';

  @override
  String get agreementsFieldLanguage => 'Idioma';

  @override
  String get agreementsFieldEffective => 'Fecha de vigencia (AAAA-MM-DD, UTC)';

  @override
  String get agreementsFieldEffectiveError => 'Una fecha AAAA-MM-DD.';

  @override
  String get agreementsFieldMajor => 'Cambio mayor: todos lo aceptan de nuevo';

  @override
  String get agreementsFieldGrace => 'Días de gracia antes de bloquear';

  @override
  String agreementsFieldGraceError(int max) {
    return 'Un número entero de 0 a $max.';
  }

  @override
  String get navReconciliation => 'Conciliación';

  @override
  String get reconciliationTitle => 'Conciliación';

  @override
  String get reconciliationSubtitle =>
      'Los movimientos que cada servicio no pudo cruzar con los extractos externos, hasta que alguien los explique.';

  @override
  String reconciliationService(String service, int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count excepciones abiertas',
      one: '1 excepción abierta',
      zero: 'sin excepciones abiertas',
    );
    return '$service: $_temp0';
  }

  @override
  String reconciliationUnavailable(String service) {
    return '$service no respondió.';
  }

  @override
  String get reconciliationEmpty => 'Todo cuadró.';

  @override
  String get reconciliationInternal => 'Registro propio';

  @override
  String get reconciliationExternal => 'Línea del extracto';

  @override
  String reconciliationHeading(String side, String amount, String currency) {
    return '$side · $amount $currency';
  }

  @override
  String reconciliationMovement(String movementId) {
    return 'Movimiento $movementId';
  }

  @override
  String reconciliationReference(String reference) {
    return 'Referencia $reference';
  }

  @override
  String reconciliationDates(String movementDate, String createdAt) {
    return 'El $movementDate · abierta desde $createdAt';
  }

  @override
  String reconciliationRun(String run) {
    return 'Corrida $run';
  }

  @override
  String get reconciliationUnassigned => 'Nadie la trabaja aún';

  @override
  String reconciliationOwner(String owner) {
    return 'La trabaja $owner';
  }

  @override
  String get reconciliationAssign => 'Asignar';

  @override
  String get reconciliationAssignHelp =>
      'La persona que va a averiguar qué explica este movimiento.';

  @override
  String get reconciliationOwnerLabel => 'Responsable';

  @override
  String get reconciliationAssigned => 'Excepción asignada.';

  @override
  String get reconciliationResolve => 'Resolver';

  @override
  String get reconciliationResolveHelp =>
      'Qué explica el movimiento o cómo se corrigió. Queda guardado con la excepción.';

  @override
  String get reconciliationResolutionLabel => 'Resolución';

  @override
  String get reconciliationResolved => 'Excepción resuelta.';

  @override
  String get reconciliationNoLongerOpen => 'La excepción ya no estaba abierta.';
}

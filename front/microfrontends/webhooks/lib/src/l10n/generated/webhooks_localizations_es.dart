// ignore_for_file: deprecated_member_use

// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'webhooks_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Spanish Castilian (`es`).
class WebhooksLocalizationsEs extends WebhooksLocalizations {
  WebhooksLocalizationsEs([String locale = 'es']) : super(locale);

  @override
  String get screenTitle => 'Webhooks';

  @override
  String get detailTitle => 'Endpoint';

  @override
  String get emptyTitle => 'No hay endpoints';

  @override
  String get emptyMessage =>
      'Registra una dirección HTTPS para recibir los eventos de tu empresa.';

  @override
  String get loadError => 'No se pudieron cargar los datos.';

  @override
  String get addEndpoint => 'Agregar endpoint';

  @override
  String get formTitle => 'Nuevo endpoint';

  @override
  String get urlLabel => 'Dirección HTTPS';

  @override
  String get urlInvalid => 'Escribe una dirección que empiece por https://.';

  @override
  String get descriptionLabel => 'Descripción (opcional)';

  @override
  String get eventsLabel => 'Eventos';

  @override
  String get eventsRequired => 'Elige al menos un evento.';

  @override
  String get register => 'Registrar';

  @override
  String get endpointCreated => 'Endpoint registrado.';

  @override
  String get secretTitle => 'Secreto de firma';

  @override
  String get secretMessage =>
      'Guárdalo ahora: no se vuelve a mostrar. Con él verificas la firma de cada entrega.';

  @override
  String get copySecret => 'Copiar';

  @override
  String get secretCopied => 'Secreto copiado.';

  @override
  String get statusActive => 'Activo';

  @override
  String get statusDisabled => 'Desactivado';

  @override
  String get eventTaskCreated => 'Tarea creada';

  @override
  String get eventTaskUpdated => 'Tarea actualizada';

  @override
  String get eventTaskDeleted => 'Tarea eliminada';

  @override
  String get eventFileReady => 'Archivo listo';

  @override
  String get eventFileDeleted => 'Archivo eliminado';

  @override
  String get deliveryPending => 'Pendiente';

  @override
  String get deliveryDelivered => 'Entregada';

  @override
  String get deliveryFailed => 'Fallida';

  @override
  String createdLabel(String date) {
    return 'Creado el $date';
  }

  @override
  String rotatedLabel(String date) {
    return 'Secreto rotado el $date';
  }

  @override
  String get rotateSecret => 'Rotar secreto';

  @override
  String get rotateConfirmTitle => '¿Rotar el secreto?';

  @override
  String rotateConfirmMessage(int hours) {
    return 'El secreto anterior sigue siendo válido durante $hours horas, para que alcances a cambiarlo.';
  }

  @override
  String get enable => 'Activar';

  @override
  String get endpointEnabled => 'Endpoint activado.';

  @override
  String get delete => 'Eliminar';

  @override
  String get deleteConfirmTitle => '¿Eliminar el endpoint?';

  @override
  String get deleteConfirmMessage =>
      'Las entregas pendientes se abandonan y no se vuelven a enviar.';

  @override
  String get endpointDeleted => 'Endpoint eliminado.';

  @override
  String get disabledNotice =>
      'El endpoint está desactivado: no recibe eventos y no se pueden reenviar sus entregas.';

  @override
  String get deliveriesTitle => 'Entregas recientes';

  @override
  String get deliveriesEmpty => 'Aún no hay entregas.';

  @override
  String attemptsLabel(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count intentos',
      one: '1 intento',
    );
    return '$_temp0';
  }

  @override
  String lastAttemptLabel(String date) {
    return 'Último intento: $date';
  }

  @override
  String responseLabel(int status) {
    return 'Respuesta HTTP $status';
  }

  @override
  String get replay => 'Reenviar';

  @override
  String get deliveryReplayed => 'La entrega se enviará de nuevo.';
}

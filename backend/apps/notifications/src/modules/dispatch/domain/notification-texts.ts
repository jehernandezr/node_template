import { NotificationType, TemplateParameter } from '@contracts/notifications';

/** Title and text of a notification in the user's language. */
export interface NotificationText {
  readonly title: string;
  readonly body: string;
}

type Copy = Readonly<Record<NotificationType, NotificationText>>;

/**
 * The texts of each notification type by language, with `{reference}` replaced by the value the
 * event sends (the invoice number, the alert type). A language without texts uses Spanish.
 */
export class NotificationTexts {
  private static readonly FALLBACK = 'es';
  private static readonly COPIES: Readonly<Record<string, Copy>> = {
    es: {
      [NotificationType.SecurityAlert]: {
        title: 'Alerta de seguridad',
        body: 'Detectamos actividad en tu cuenta: {reference}. Si no fuiste tú, cambia tu contraseña.',
      },
      [NotificationType.TaskUpdated]: {
        title: 'Tarea actualizada',
        body: 'Alguien cambió una tarea que creaste: {reference}.',
      },
      [NotificationType.InvoiceIssued]: {
        title: 'Factura emitida',
        body: 'Se emitió la factura {reference}.',
      },
      [NotificationType.AccountActivity]: {
        title: 'Actividad en tu cuenta',
        body: '{reference}',
      },
    },
    en: {
      [NotificationType.SecurityAlert]: {
        title: 'Security alert',
        body: 'We noticed activity on your account: {reference}. If it was not you, change your password.',
      },
      [NotificationType.TaskUpdated]: {
        title: 'Task updated',
        body: 'Someone changed a task you created: {reference}.',
      },
      [NotificationType.InvoiceIssued]: {
        title: 'Invoice issued',
        body: 'Invoice {reference} was issued.',
      },
      [NotificationType.AccountActivity]: {
        title: 'Account activity',
        body: '{reference}',
      },
    },
  };

  private static readonly DEVICE_APPROVALS: Readonly<
    Record<string, NotificationText>
  > = {
    es: {
      title: 'Aprueba el nuevo dispositivo',
      body: 'Alguien está iniciando sesión en un dispositivo nuevo. Ábrelo para aprobarlo o rechazarlo.',
    },
    en: {
      title: 'Approve the new device',
      body: 'Someone is signing in on a new device. Open this to approve or deny it.',
    },
  };

  /**
   * The push that asks a device to approve a new one, in a locale.
   * @param locale Locale of the user; Spanish when unsupported.
   * @returns The title and body.
   */
  static deviceApproval(locale: string): NotificationText {
    return (
      NotificationTexts.localized(
        NotificationTexts.DEVICE_APPROVALS,
        locale,
      ) ?? {
        title: '',
        body: '',
      }
    );
  }

  /**
   * Renders the title and body of a notification type in a locale.
   * @param type Notification type.
   * @param locale Locale of the user; Spanish when unsupported.
   * @param parameters Values the text interpolates.
   * @returns The title and body.
   */
  static of(
    type: NotificationType,
    locale: string,
    parameters: ReadonlyMap<TemplateParameter, string>,
  ): NotificationText {
    const copies = NotificationTexts.localized(
      NotificationTexts.COPIES,
      locale,
    );
    const copy = copies?.[type] ?? { title: type, body: type };
    const reference = parameters.get(TemplateParameter.Reference) ?? '';
    return {
      title: copy.title,
      body: copy.body.replace('{reference}', reference).trim() || copy.title,
    };
  }

  private static localized<T>(
    table: Readonly<Record<string, T>>,
    locale: string,
  ): T | null {
    return (
      table[locale] ??
      table[locale.split('-')[0] ?? ''] ??
      table[NotificationTexts.FALLBACK] ??
      null
    );
  }
}

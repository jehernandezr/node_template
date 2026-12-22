/** Notification type: sets the criticality and which preferences apply. */
export enum NotificationType {
  SecurityAlert = 'security_alert',
  TaskUpdated = 'task_updated',
  InvoiceIssued = 'invoice_issued',
  AccountActivity = 'account_activity',
}

/** Channel through which a notification goes out. */
export enum NotificationChannel {
  InApp = 'in_app',
  Push = 'push',
  Email = 'email',
}

/** What a device reports about a push it received. */
export enum PushEvent {
  Delivered = 'delivered',
  Opened = 'opened',
}

/** What a push asks the app to do, carried in its data. */
export enum PushKind {
  Notification = 'notification',
  DeviceApproval = 'device_approval',
}

/** Frames the server sends over the real-time stream (SSE or Socket.IO). */
export enum NotificationFrameType {
  Notification = 'notification',
  UnreadCount = 'unread-count',
  SessionClosed = 'session-closed',
}

/** Transactional email templates. */
export enum EmailTemplate {
  VerifyEmail = 'verify_email',
  PasswordReset = 'password_reset',
  MfaCode = 'mfa_code',
  EmailChange = 'email_change',
  Invitation = 'invitation',
  EmailAlreadyRegistered = 'email_already_registered',
  MfaRecovery = 'mfa_recovery',
  AgreementCode = 'agreement_code',
}

/** Text message templates: each one carries a one-time code. */
export enum SmsTemplate {
  SignInCode = 'sign_in_code',
  PhoneVerification = 'phone_verification',
}

/** Names of the data that fill a template or the text of a notification. */
export enum TemplateParameter {
  Code = 'code',
  Link = 'link',
  DisplayName = 'display_name',
  TenantName = 'tenant_name',
  Reference = 'reference',
  AvailableAt = 'available_at',
}

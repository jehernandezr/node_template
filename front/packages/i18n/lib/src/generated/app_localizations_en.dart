// ignore_for_file: deprecated_member_use

// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'Platform';

  @override
  String get actionRetry => 'Retry';

  @override
  String get actionCancel => 'Cancel';

  @override
  String get actionSave => 'Save';

  @override
  String get actionSignIn => 'Sign in';

  @override
  String get actionSignInWithPasskey => 'Sign in with a passkey';

  @override
  String get actionSignOut => 'Sign out';

  @override
  String get menuMore => 'More';

  @override
  String get demoModeTitle => 'Demo mode';

  @override
  String get demoModeHint =>
      'You are viewing sample data. Choose a profile to sign in.';

  @override
  String get demoSignInCustomer => 'Sign in as customer';

  @override
  String get demoSignInCustomerNoAssistant =>
      'Sign in as customer without assistant';

  @override
  String get demoSignInTenantAdmin => 'Sign in as tenant administrator';

  @override
  String get demoSignInSuperAdmin => 'Sign in as super administrator';

  @override
  String get forbiddenTitle => 'Access denied';

  @override
  String get forbiddenMessage =>
      'You do not have permission to view this page.';

  @override
  String get stepUpTitle => 'Additional verification';

  @override
  String get stepUpMessage =>
      'This section requires you to confirm your identity with a second factor.';

  @override
  String get stepUpDemoVerify => 'Verify (demo)';

  @override
  String get signInEmail => 'Email';

  @override
  String get signInPassword => 'Password';

  @override
  String get mfaChooseMethod =>
      'Choose how you want to get the verification code.';

  @override
  String get mfaMethodDeviceOtp => 'Code on your trusted device';

  @override
  String get mfaMethodEmailOtp => 'Code by email';

  @override
  String get mfaMethodTotp => 'Authenticator app';

  @override
  String get mfaMethodRecoveryCode => 'Recovery code';

  @override
  String get mfaCode => 'Verification code';

  @override
  String get mfaVerify => 'Verify';

  @override
  String get signInDisplayName => 'Name';

  @override
  String get signUpTitle => 'Create account';

  @override
  String get signUpAction => 'Create account';

  @override
  String get signUpLink => 'No account yet? Create one';

  @override
  String signUpCodeMessage(String email) {
    return 'We sent a code to $email. Type it to confirm your email.';
  }

  @override
  String get signUpResend => 'Send another code';

  @override
  String get signUpResent => 'We sent you a new code.';

  @override
  String get signUpDone => 'Your email is confirmed. You can sign in now.';

  @override
  String get passwordResetTitle => 'Reset password';

  @override
  String get passwordResetLink => 'Forgot your password?';

  @override
  String get passwordResetAction => 'Send code';

  @override
  String get passwordResetCodeMessage =>
      'If the email has an account, we sent it a code. Type it with your new password.';

  @override
  String get passwordResetNewPassword => 'New password';

  @override
  String get passwordResetConfirm => 'Change password';

  @override
  String get passwordResetDone =>
      'Your password changed. Sign in with the new one.';

  @override
  String get backToSignIn => 'Back to sign in';

  @override
  String get tenantsTitle => 'Your companies';

  @override
  String get tenantsCurrent => 'Current';

  @override
  String get tenantsSwitch => 'Switch';

  @override
  String get tenantsInvitation => 'Accept an invitation';

  @override
  String get tenantsInvitationAccept => 'Accept';

  @override
  String get goHome => 'Go to home';

  @override
  String get loading => 'Loading';

  @override
  String get errorCodeLabel => 'Code';

  @override
  String get errorTraceIdLabel => 'Trace ID';

  @override
  String errorCodeLine(String code) {
    return 'Code: $code';
  }

  @override
  String errorTraceIdLine(String traceId) {
    return 'Trace ID: $traceId';
  }

  @override
  String get metaSeparator => ' · ';

  @override
  String get notFound => 'Page not found.';

  @override
  String get confirm => 'Confirm';

  @override
  String get delete => 'Delete';

  @override
  String get edit => 'Edit';

  @override
  String get close => 'Close';

  @override
  String get back => 'Back';

  @override
  String get search => 'Search';

  @override
  String get loadMore => 'Load more';

  @override
  String get emptyListTitle => 'There are no items yet.';

  @override
  String get error_platform_validation_invalid_input =>
      'Check the data. A field has an invalid format.';

  @override
  String get error_platform_validation_required =>
      'A required field is missing.';

  @override
  String get error_platform_internal_unexpected =>
      'An unexpected error occurred. Try again.';

  @override
  String get error_platform_auth_unauthenticated => 'Sign in to continue.';

  @override
  String get error_platform_auth_forbidden =>
      'You do not have permission to do this.';

  @override
  String get error_platform_rate_limit_exceeded =>
      'Too many requests. Wait a moment and try again.';

  @override
  String get error_platform_api_version_sunset =>
      'This version of the app is no longer available. Update it.';

  @override
  String get error_platform_resource_not_found =>
      'We could not find what you are looking for.';

  @override
  String get error_platform_conflict_version_mismatch =>
      'The content changed. Reload it.';

  @override
  String get error_platform_kernel_invalid_id => 'The identifier is not valid.';

  @override
  String get error_platform_sharding_key_missing =>
      'A required piece of data is missing from the request.';

  @override
  String get error_platform_sharding_cross_shard_tx =>
      'This operation cannot be completed with data stored in different places.';

  @override
  String get error_platform_sharding_tenant_migrating =>
      'We are updating your data. Try again in a few minutes.';

  @override
  String get error_platform_validation_invalid_type =>
      'A field has an invalid data type.';

  @override
  String get error_platform_validation_invalid_format =>
      'A field does not have the expected format.';

  @override
  String get error_platform_validation_invalid_enum =>
      'Choose one of the allowed options.';

  @override
  String get error_platform_validation_too_short => 'The value is too short.';

  @override
  String get error_platform_validation_too_long => 'The value is too long.';

  @override
  String get error_platform_validation_too_small =>
      'The value is below the allowed minimum.';

  @override
  String get error_platform_validation_too_large =>
      'The value is above the allowed maximum.';

  @override
  String get error_platform_validation_unknown_field =>
      'The request includes unexpected data.';

  @override
  String get error_platform_sharding_tenant_not_writable =>
      'We are doing maintenance. For now you can only view data.';

  @override
  String get error_platform_sharding_wrong_region =>
      'Your organization lives in another region. Retrying there.';

  @override
  String get error_platform_criteria_unknown_field =>
      'You cannot filter or sort by that field.';

  @override
  String get error_platform_criteria_invalid_value =>
      'The search has an invalid value.';

  @override
  String get error_platform_criteria_invalid_limit =>
      'The number of results per page is not valid.';

  @override
  String get error_platform_resilience_circuit_open =>
      'A service is not available right now. Try again in a few minutes.';

  @override
  String get error_platform_resilience_timeout =>
      'The operation took too long. Try again.';

  @override
  String get error_platform_resilience_bulkhead_full =>
      'There are many operations in progress. Try again in a moment.';

  @override
  String get error_platform_resilience_overloaded =>
      'The service is busy. Try again in a moment.';

  @override
  String get error_platform_dependency_unavailable =>
      'A service is temporarily unavailable. Try again in a moment.';

  @override
  String get error_platform_auth_token_expired =>
      'Your access expired. Refreshing the session.';

  @override
  String get error_platform_auth_origin_rejected =>
      'This request does not come from an allowed origin.';

  @override
  String get error_platform_api_unsupported_version =>
      'This version of the app is not supported. Update it.';

  @override
  String get error_platform_http_payload_too_large =>
      'What you sent is too large.';

  @override
  String get error_platform_http_unsupported_media_type =>
      'That type of content cannot be sent.';

  @override
  String get error_platform_http_malformed_body =>
      'What you sent could not be read. Try again.';

  @override
  String get error_platform_http_idempotency_key_missing =>
      'Something went wrong sending the request. Try again.';

  @override
  String get error_platform_http_idempotency_key_invalid =>
      'Something went wrong sending the request. Try again.';

  @override
  String get error_platform_http_idempotency_key_reuse =>
      'This request was already sent with different data. Start it again.';

  @override
  String get error_platform_http_idempotency_in_progress =>
      'Your previous request is still being processed. Wait a moment.';

  @override
  String get error_identity_auth_invalid_credentials =>
      'The email or password is not correct.';

  @override
  String get error_identity_mfa_token_invalid =>
      'The verification expired. Sign in again.';

  @override
  String get error_identity_mfa_code_invalid => 'The code is not correct.';

  @override
  String get error_identity_mfa_code_expired =>
      'The code expired. Request a new one.';

  @override
  String get error_identity_mfa_too_many_attempts =>
      'You used all the attempts. Request a new code.';

  @override
  String get error_identity_mfa_step_up_required =>
      'Confirm your identity to continue.';

  @override
  String get error_identity_session_revoked =>
      'Your session was closed. Sign in again.';

  @override
  String get error_identity_token_stale_permissions =>
      'Your permissions changed. Refreshing the session.';

  @override
  String get error_identity_mfa_method_unavailable =>
      'That verification method is not available. Choose another one.';

  @override
  String get error_identity_session_expired =>
      'Your session expired. Sign in again.';

  @override
  String get error_identity_session_reused =>
      'We closed your session for security. Sign in again.';

  @override
  String get error_identity_token_revoked =>
      'Your access was revoked. Sign in again.';

  @override
  String get error_identity_user_suspended =>
      'Your account is suspended. Contact support.';

  @override
  String get error_identity_tenant_suspended =>
      'Your organization is suspended. Contact support.';

  @override
  String get error_identity_auth_email_not_verified =>
      'Verify your email to continue. Check the link we sent you.';

  @override
  String get error_identity_user_email_verification_invalid =>
      'The verification link is invalid or expired. Request a new one.';

  @override
  String get error_identity_password_policy_violation =>
      'The password must be 12 to 128 characters long and different from your email.';

  @override
  String get error_identity_password_breached =>
      'That password appeared in known data leaks. Choose another one.';

  @override
  String get error_identity_password_current_invalid =>
      'The current password is not correct.';

  @override
  String get error_identity_password_reset_invalid =>
      'The password reset link is invalid or expired. Request a new one.';

  @override
  String get error_identity_device_signature_invalid =>
      'This device could not be verified.';

  @override
  String get error_identity_device_key_invalid =>
      'This device key is not valid.';

  @override
  String get error_identity_mfa_recovery_not_ready =>
      'Recovery is not available yet. Try again when the wait ends.';

  @override
  String get error_identity_mfa_factor_already_enrolled =>
      'That verification method is already active.';

  @override
  String get error_identity_mfa_factor_not_enrolled =>
      'That verification method is not active.';

  @override
  String get error_identity_passkey_verification_failed =>
      'The passkey could not be verified.';

  @override
  String get error_identity_passkey_challenge_expired =>
      'The passkey check expired. Try again.';

  @override
  String get error_identity_tenant_slug_taken =>
      'That identifier is already in use. Choose another one.';

  @override
  String get error_identity_tenant_not_member =>
      'You are not a member of that organization.';

  @override
  String get error_identity_access_last_owner =>
      'The organization must keep at least one owner.';

  @override
  String get error_identity_access_system_role_immutable =>
      'System roles cannot be changed or deleted.';

  @override
  String get error_identity_access_name_taken =>
      'A group or role with that name already exists.';

  @override
  String get error_identity_invitation_invalid =>
      'The invitation is invalid, expired or already used.';

  @override
  String get error_identity_invitation_email_mismatch =>
      'The verified email of your account does not match the invitation.';

  @override
  String get error_identity_api_key_invalid => 'The API key is not valid.';

  @override
  String get error_identity_api_key_expired => 'The API key expired.';

  @override
  String get error_identity_api_key_ip_not_allowed =>
      'The API key cannot be used from this IP address.';

  @override
  String get error_identity_api_key_permission_not_grantable =>
      'You cannot grant permissions your account does not have.';

  @override
  String get error_identity_service_account_disabled =>
      'The service account is disabled.';

  @override
  String get error_identity_customer_sign_up_closed =>
      'This business is not accepting new customer accounts.';

  @override
  String get error_identity_customer_guests_closed =>
      'This business does not sell to guests. Sign in or create an account to buy.';

  @override
  String get error_identity_customer_phone_code_invalid =>
      'The code is wrong or expired. Ask for a new one.';

  @override
  String get error_identity_customer_phone_taken =>
      'Another account of this business already uses this phone.';

  @override
  String get error_identity_customer_social_provider_unavailable =>
      'Sign-in with this provider is not available here.';

  @override
  String get error_identity_customer_social_identity_taken =>
      'This account already signs in to another account of this business.';

  @override
  String get error_identity_customer_last_sign_in_method =>
      'This is the only way left to sign in. Add a password, a phone or another account first.';

  @override
  String get error_identity_customer_password_already_set =>
      'This account already has a password. Change it with the current one.';

  @override
  String get error_identity_customer_recent_sign_in_required =>
      'Sign in again with your provider or an SMS code, then set the password.';

  @override
  String get error_identity_customer_access_permission_unknown =>
      'That permission is not in this business\'s customer permission catalog.';

  @override
  String get error_identity_customer_access_permission_in_use =>
      'A rule set or a grant still uses this permission.';

  @override
  String get error_identity_customer_access_grant_invalid =>
      'A grant must give exactly one rule set or one permission.';

  @override
  String get error_identity_customer_access_expiry_in_past =>
      'The expiry date must be in the future.';

  @override
  String get error_identity_customer_access_limit_reached =>
      'This business has reached the limit for this kind of entry.';

  @override
  String get error_identity_customer_login_same_business =>
      'That account belongs to the business you are signed in to.';

  @override
  String get error_identity_customer_login_already_joined =>
      'That account is already joined to another login. Unlink it there first.';

  @override
  String get error_identity_customer_login_not_linked =>
      'No account at that business is joined to your login.';

  @override
  String get error_identity_customer_login_limit_reached =>
      'Your login already joins the most accounts it can.';

  @override
  String get error_platform_access_feature_not_included =>
      'Your plan does not include this feature.';

  @override
  String get error_platform_access_flag_disabled =>
      'This feature is not available to you yet.';

  @override
  String get error_tasks_task_not_found => 'We could not find that task.';

  @override
  String get error_tasks_task_version_conflict =>
      'The task changed while you were editing it. Reload it.';

  @override
  String get error_tasks_search_query_too_short =>
      'Type at least two characters to search.';

  @override
  String get error_tasks_assistant_unavailable =>
      'The assistant is not available right now. Try again in a moment.';

  @override
  String get error_tasks_assistant_declined =>
      'The assistant could not answer that question.';

  @override
  String get error_tasks_assistant_user_limit_reached =>
      'You used today\'s assistant tokens. Ask again later.';

  @override
  String get error_files_file_not_found => 'We could not find that file.';

  @override
  String get error_files_file_not_ready =>
      'The file is still being uploaded. Wait a moment.';

  @override
  String get error_files_upload_missing =>
      'The file did not finish uploading. Upload it again.';

  @override
  String get error_files_upload_mismatch =>
      'The uploaded file does not match what was announced. Upload it again.';

  @override
  String get error_files_file_locked =>
      'This file is a legal record under lock: it cannot be deleted until its lock ends.';

  @override
  String get error_files_upload_malware =>
      'The security scan rejected the uploaded file. Upload another one.';

  @override
  String get error_notifications_inbox_not_found =>
      'We could not find that notification.';

  @override
  String get error_notifications_preferences_invalid_quiet_hours =>
      'Check the quiet hours: use 24-hour times and choose your time zone.';

  @override
  String get error_notifications_realtime_unauthenticated =>
      'The live connection could not be opened. Sign in again.';

  @override
  String get error_reports_run_not_found =>
      'We could not find that report run.';

  @override
  String get error_reports_run_not_ready =>
      'The report is still being generated. Wait a moment.';

  @override
  String get error_reports_run_expired =>
      'This report expired. Generate a new one.';

  @override
  String get error_reports_type_unknown => 'That report does not exist.';

  @override
  String get error_reports_params_invalid_range =>
      'Check the dates: the end must be after the start and the range cannot be too long.';

  @override
  String get error_reports_result_too_large =>
      'The report is too large. Narrow the date range.';

  @override
  String get error_agreements_agreement_not_found =>
      'That agreement does not exist.';

  @override
  String get error_agreements_agreement_conflict =>
      'That key already names a different agreement.';

  @override
  String get error_agreements_version_not_found =>
      'That version of the agreement does not exist.';

  @override
  String get error_agreements_version_not_current =>
      'There is a newer version of this agreement. Review it and accept that one.';

  @override
  String get error_agreements_version_hash_mismatch =>
      'The document you saw does not match this version. Open it again and accept.';

  @override
  String get error_agreements_version_out_of_order =>
      'A new version cannot take effect before the latest one.';

  @override
  String get error_agreements_acceptance_not_in_audience =>
      'This agreement does not apply to you or your organization.';

  @override
  String get error_agreements_acceptance_wrong_subject =>
      'This agreement is accepted for the other party: yourself or your organization.';

  @override
  String get error_agreements_acceptance_not_revocable =>
      'This agreement cannot be withdrawn.';

  @override
  String get error_agreements_acceptance_not_accepted =>
      'You have not accepted this agreement.';

  @override
  String get error_agreements_acceptance_required =>
      'Accept the pending agreements to continue.';

  @override
  String get error_agreements_code_required =>
      'This agreement is accepted with a code. Request one and enter it.';

  @override
  String get error_agreements_code_invalid =>
      'The code is wrong, expired or already used. Request a new one.';

  @override
  String get error_agreements_code_not_needed =>
      'This agreement does not need a code.';

  @override
  String get error_agreements_signature_required =>
      'This agreement is signed with your registered device. Sign it from the app.';

  @override
  String get error_agreements_signature_invalid =>
      'The signature of your device could not be verified. Try again from the app.';

  @override
  String get error_billing_subscription_not_found =>
      'Your organization does not have a subscription yet.';

  @override
  String get error_billing_subscription_not_changeable =>
      'You cannot change plans while the subscription is suspended or canceled.';

  @override
  String get error_billing_plan_not_available => 'That plan is not available.';

  @override
  String get error_billing_plan_usage_exceeds_limit =>
      'Your current usage exceeds the limits of that plan. Reduce usage or pick another plan.';

  @override
  String get error_billing_invoice_not_found =>
      'We could not find that invoice.';

  @override
  String get error_billing_invoice_invalid_state =>
      'That invoice does not allow this operation in its current state.';

  @override
  String get error_billing_invoice_amount_mismatch =>
      'The amount paid does not match the total of the invoice.';

  @override
  String get error_billing_quota_exceeded =>
      'You reached your plan limit. Change plans to continue.';

  @override
  String get error_webhooks_endpoint_not_found =>
      'That endpoint does not exist.';

  @override
  String get error_webhooks_endpoint_url_not_allowed =>
      'Use an HTTPS address on the public internet, without a user or password.';

  @override
  String get error_webhooks_endpoint_limit_reached =>
      'Your organization already has as many endpoints as it can. Remove one first.';

  @override
  String get error_webhooks_endpoint_disabled =>
      'That endpoint is disabled. Enable it first.';

  @override
  String get error_webhooks_delivery_not_found =>
      'That delivery does not exist in the endpoint.';

  @override
  String get error_webhooks_delivery_not_failed =>
      'Only a failed delivery can be sent again.';

  @override
  String get errorFallback => 'Something went wrong. Try again.';
}

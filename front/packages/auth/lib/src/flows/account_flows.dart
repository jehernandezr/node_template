import 'package:api/api.dart';
import 'package:contracts/contracts.dart';
import 'package:flutter/foundation.dart';

import '../identity_connection.dart';

/// Step of an account flow: the form, the emailed code, or done.
enum AccountStep {
  /// The first form: the account details or the email.
  form,

  /// Waiting for the code identity emailed.
  code,

  /// The flow finished; the user can sign in.
  done,
}

/// Shared state of the account flows over identity: one [step], whether a
/// call is [busy], and the code of the last error.
abstract base class AccountFlow extends ChangeNotifier {
  /// Flow over the identity routes of [client].
  AccountFlow(this.client);

  /// Client of the identity API: without a token for the public flows, the
  /// session's for [TenantsFlow].
  final ApiClient client;

  AccountStep _step = AccountStep.form;
  bool _busy = false;
  String? _errorCode;
  bool _disposed = false;

  /// Where the flow stands.
  AccountStep get step => _step;

  /// Whether a call is running.
  bool get busy => _busy;

  /// Code of the last error, or null after a call that worked.
  String? get errorCode => _errorCode;

  /// Runs [call] and moves to [next] when it works. A server error keeps the
  /// step and records its code; a request that breaks the contract records
  /// `PLATFORM.VALIDATION.INVALID_INPUT`, any other failure
  /// `PLATFORM.INTERNAL.UNEXPECTED`. Returns whether it worked.
  @protected
  Future<bool> run(Future<void> Function() call, {AccountStep? next}) async {
    if (_busy) return false;
    _busy = true;
    _errorCode = null;
    _notify();
    try {
      await call();
      if (next != null) _step = next;
      return true;
    } on ApiErrorException catch (error) {
      _errorCode = error.problem.code;
    } on ContractViolationException {
      _errorCode = PlatformErrorCode.validationInvalidInput.code;
    } on Exception {
      _errorCode = PlatformErrorCode.internalUnexpected.code;
    } finally {
      _busy = false;
      _notify();
    }
    return false;
  }

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }
}

/// Sign-up: the account details ([signUp]), then the code identity emails to
/// verify the address ([confirm]). Identity answers the same whether or not
/// the email was taken, so the flow always moves on to the code.
final class SignUpFlow extends AccountFlow {
  /// Sign-up over the public identity routes of [client].
  SignUpFlow(super.client);

  String _email = '';

  /// Email the code went to.
  String get email => _email;

  /// Registers the account and moves on to the code.
  Future<bool> signUp({
    required String email,
    required String password,
    required String displayName,
    required String locale,
  }) => run(() async {
    await client.send(
      IdentityRoutes.signUp,
      SignUpRequest(
        email: email,
        password: password,
        displayName: displayName,
        locale: locale,
      ),
    );
    _email = email;
  }, next: AccountStep.code);

  /// Verifies the address with the emailed [code].
  Future<bool> confirm(String code) => run(
    () => client.send(
      IdentityRoutes.confirmEmailVerification,
      EmailVerificationConfirmRequest(token: code),
    ),
    next: AccountStep.done,
  );

  /// Emails a new code to [email].
  Future<bool> resend() => run(
    () => client.send(
      IdentityRoutes.resendEmailVerification,
      EmailVerificationRequest(email: _email),
    ),
  );
}

/// Password reset: the email ([request]), then the emailed code with the new
/// password ([confirm]). Identity answers the same for an unknown email.
final class PasswordResetFlow extends AccountFlow {
  /// Password reset over the public identity routes of [client].
  PasswordResetFlow(super.client);

  /// Asks identity to email a reset code to [email].
  Future<bool> request(String email) => run(
    () => client.send(
      IdentityRoutes.requestPasswordReset,
      PasswordResetRequest(email: email),
    ),
    next: AccountStep.code,
  );

  /// Sets [newPassword] with the emailed [code].
  Future<bool> confirm({required String code, required String newPassword}) =>
      run(
        () => client.send(
          IdentityRoutes.confirmPasswordReset,
          PasswordResetConfirmRequest(token: code, newPassword: newPassword),
        ),
        next: AccountStep.done,
      );
}

/// The companies of the signed-in user: lists them ([load]), moves the session
/// to one ([switchTo], then the step is done) and accepts an invitation with
/// the code identity emailed ([accept]), which adds its company to the list.
final class TenantsFlow extends AccountFlow {
  /// Companies of the session of [connection].
  TenantsFlow(this._connection) : super(_connection.apiClient);

  final IdentityConnection _connection;
  List<MyTenantSummary> _tenants = const [];

  /// Companies the user belongs to, as last loaded.
  List<MyTenantSummary> get tenants => _tenants;

  /// Id of the company the session is in, or null without a session.
  String? get currentTenantId => _connection.access.value?.tenantId;

  /// Reads the companies of the user.
  Future<bool> load() => run(_read);

  /// Moves the session to [tenantId] and finishes the flow.
  Future<bool> switchTo(String tenantId) =>
      run(() => _connection.switchTenant(tenantId), next: AccountStep.done);

  /// Accepts the invitation of [code] and reads the companies again.
  Future<bool> accept(String code) => run(() async {
    await client.send(
      IdentityRoutes.acceptInvitation,
      AcceptInvitationRequest(token: code),
    );
    await _read();
  });

  Future<void> _read() async {
    final page = await client.send(
      IdentityRoutes.listMyTenants,
      const PageQuery(limit: Pagination.maxLimit),
    );
    _tenants = page.items;
  }
}

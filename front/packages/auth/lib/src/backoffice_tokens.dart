import 'dart:async';

import 'package:api/api.dart';
import 'package:contracts/contracts.dart';
import 'package:utils/utils.dart';

/// Access tokens with audience `backoffice`, the only ones the backoffice BFF
/// accepts.
///
/// Each one is exchanged with identity (`POST /v1/auth/backoffice-token`)
/// for the current session token and reused while that session token is the
/// same one and it does not expire within [refreshLead]. A refresh, a step-up,
/// a tenant switch or a new identity changes the session token, so the next
/// call exchanges again. Concurrent calls for the same session token share one
/// exchange.
final class BackofficeTokens {
  /// Tokens exchanged through [sessionClient] for the token [sessionToken]
  /// returns.
  BackofficeTokens({
    required this._sessionClient,
    required this._sessionToken,
    this._clock = systemClock,
    this.refreshLead = const Duration(seconds: 30),
  });

  final ApiClient _sessionClient;
  final AccessTokenProvider _sessionToken;
  final Clock _clock;

  /// How long before its expiry a backoffice token is exchanged again.
  final Duration refreshLead;

  ({String source, BackofficeToken token})? _cached;
  ({String source, Future<BackofficeToken> token})? _inFlight;

  /// Returns a backoffice token for the current session, or null without a
  /// session.
  ///
  /// It is the `accessToken` of the backoffice `ApiClient`. Throws
  /// [ApiErrorException] when identity refuses the exchange, for example with
  /// `IDENTITY.MFA.STEP_UP_REQUIRED` or `PLATFORM.AUTH.FORBIDDEN`.
  Future<String?> accessToken() async {
    final source = await _sessionToken();
    if (source == null) return null;
    final cached = _cached;
    if (cached != null &&
        cached.source == source &&
        _clock().isBefore(cached.token.accessExpiresAt.subtract(refreshLead))) {
      return cached.token.accessToken;
    }
    return (await _exchange(source)).accessToken;
  }

  /// Forgets the cached token, so the next call exchanges a new one.
  void invalidate() => _cached = null;

  Future<BackofficeToken> _exchange(String source) {
    final inFlight = _inFlight;
    if (inFlight != null && inFlight.source == source) return inFlight.token;
    final token = _sessionClient
        .send(IdentityRoutes.issueBackofficeToken, const Empty())
        .then((issued) {
          _cached = (source: source, token: issued);
          return issued;
        });
    _inFlight = (source: source, token: token);
    unawaited(
      token.then<void>(
        (_) => _clearInFlight(source),
        onError: (Object _) => _clearInFlight(source),
      ),
    );
    return token;
  }

  void _clearInFlight(String source) {
    if (_inFlight?.source == source) _inFlight = null;
  }
}

import 'package:api/api.dart';
import 'package:auth/auth.dart';
import 'package:shell_host/shell_host.dart' show IdentityConnectionFactory;

import 'device/platform_device_key.dart';
import 'device/platform_passkeys.dart';

/// Base URL of the API, from `--dart-define=API_BASE_URL=https://...`.
///
/// Empty means demo mode: demo sessions and the microfrontends' fakes.
const String apiBaseUrl = String.fromEnvironment('API_BASE_URL');

/// Real identity connection when [baseUrl] is set, or null in demo mode.
///
/// On the web the session token is an httpOnly cookie: the token store is
/// [CookieTokenStore] and the browser client sends credentials to the API
/// origin. The sign-in with a second factor registers the browser as a
/// device with its WebCrypto key, so it can save a push token.
IdentityConnection? webIdentityConnection([String baseUrl = apiBaseUrl]) =>
    IdentityConnectionFactory(
      baseUrl: baseUrl,
      transport: () => PackageHttpTransport(withCredentials: true),
      tokenStore: () => const CookieTokenStore(),
      deviceKeys: PlatformDeviceKey.create,
      passkeys: PlatformPasskeys.create,
    ).create();

/// The [PasskeyPort] of the platform the web shell runs on.
library;

export 'no_passkeys.dart' if (dart.library.js_interop) 'browser_passkeys.dart';

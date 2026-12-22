/// The [PushSubscriber] of the platform the app runs on.
library;

export 'unsupported_push_subscriber.dart'
    if (dart.library.js_interop) 'browser_push_subscriber.dart';
export 'push_subscriber.dart';

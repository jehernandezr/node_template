/// The [DeviceKeyPort] of the platform the web shell runs on.
library;

export 'no_device_key.dart'
    if (dart.library.js_interop) 'browser_device_key.dart';

import 'dart:convert';
import 'dart:js_interop';
import 'dart:js_interop_unsafe';
import 'dart:typed_data';

import 'package:web/web.dart' as web;

import 'push_subscriber.dart';

/// [PushSubscriber] in the browser: Web Push through the service worker
/// `push_sw.js`, which shows each push and reports its receipts to
/// [receiptsBase]. The token is the subscription as JSON, with only its
/// endpoint and keys.
final class PlatformPushSubscriber implements PushSubscriber {
  /// Subscriber whose service worker reports receipts to the API at
  /// [receiptsBase].
  const PlatformPushSubscriber({required this.receiptsBase});

  /// API origin the service worker reports receipts to.
  final Uri receiptsBase;

  static const String _worker = 'push_sw.js';
  static const String _scope = 'push/';
  static const String _granted = 'granted';

  @override
  bool get supported =>
      web.window.has('PushManager') &&
      web.window.has('Notification') &&
      web.window.navigator.has('serviceWorker');

  @override
  Future<String?> current() async {
    if (!supported || web.Notification.permission != _granted) return null;
    final registration = await _registration();
    final subscription = await registration.pushManager
        .getSubscription()
        .toDart;
    return subscription == null ? null : _tokenOf(subscription);
  }

  @override
  Future<String?> subscribe(String webPushKey) async {
    if (!supported) return null;
    final permission =
        (await web.Notification.requestPermission().toDart).toDart;
    if (permission != _granted) return null;
    final registration = await _registration();
    final subscription = await registration.pushManager
        .subscribe(
          web.PushSubscriptionOptionsInit(
            userVisibleOnly: true,
            applicationServerKey: _bytesOf(webPushKey).toJS,
          ),
        )
        .toDart;
    return _tokenOf(subscription);
  }

  Future<web.ServiceWorkerRegistration> _registration() => web
      .window
      .navigator
      .serviceWorker
      .register(
        '$_worker?api=${Uri.encodeComponent(receiptsBase.toString())}'.toJS,
        web.RegistrationOptions(scope: _scope),
      )
      .toDart;

  static String _tokenOf(web.PushSubscription subscription) {
    final json = subscription.toJSON();
    String key(String name) =>
        json.keys.getProperty<JSString>(name.toJS).toDart;
    return jsonEncode({
      'endpoint': json.endpoint,
      'keys': {'p256dh': key('p256dh'), 'auth': key('auth')},
    });
  }

  static Uint8List _bytesOf(String base64UrlKey) =>
      base64Url.decode(base64Url.normalize(base64UrlKey));
}

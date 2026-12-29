import 'dart:async';
import 'dart:js_interop';
import 'dart:js_interop_unsafe';
import 'dart:typed_data';

import 'package:auth/auth.dart';
import 'package:web/web.dart' as web;

/// The browser's device key, when the browser has WebCrypto.
abstract final class PlatformDeviceKey {
  /// A [BrowserDeviceKey], or null in a browser without WebCrypto or
  /// IndexedDB.
  static DeviceKeyPort? create() =>
      web.window.has('indexedDB') && web.window.crypto.has('subtle')
      ? BrowserDeviceKey()
      : null;
}

/// [DeviceKeyPort] with a non-extractable ECDSA P-256 key made by WebCrypto
/// and kept in IndexedDB, so the private key never leaves the browser and
/// the same key serves every visit. The public key is SPKI DER and each
/// signature is IEEE P1363, as identity verifies them.
final class BrowserDeviceKey implements DeviceKeyPort {
  static const String _database = 'device-key';
  static const String _store = 'keys';
  static const String _entry = 'device';
  static const String _idKey = 'device-key.id';

  Future<JSObject>? _pair;

  @override
  Future<List<int>> publicKey() async {
    final pair = await _keyPair();
    final spki = await web.window.crypto.subtle
        .exportKey('spki', pair.getProperty<web.CryptoKey>('publicKey'.toJS))
        .toDart;
    return (spki! as JSArrayBuffer).toDart.asUint8List();
  }

  @override
  Future<List<int>> sign(List<int> data) async {
    final pair = await _keyPair();
    final signature = await web.window.crypto.subtle
        .sign(
          {'name': 'ECDSA', 'hash': 'SHA-256'}.jsify()!,
          pair.getProperty<web.CryptoKey>('privateKey'.toJS),
          Uint8List.fromList(data).toJS,
        )
        .toDart;
    return (signature! as JSArrayBuffer).toDart.asUint8List();
  }

  /// The id lives in local storage: it is not secret, the key proves the
  /// device.
  @override
  Future<String?> deviceId() async => web.window.localStorage.getItem(_idKey);

  @override
  Future<void> rememberDeviceId(String deviceId) async =>
      web.window.localStorage.setItem(_idKey, deviceId);

  Future<JSObject> _keyPair() => _pair ??= _loadOrCreate();

  Future<JSObject> _loadOrCreate() async {
    final database = await _open();
    final stored = await _request(
      database
          .transaction(_store.toJS, 'readonly')
          .objectStore(_store)
          .get(_entry.toJS),
    );
    if (stored != null) return stored as JSObject;
    final created =
        (await web.window.crypto.subtle
                .generateKey(
                  {'name': 'ECDSA', 'namedCurve': 'P-256'}.jsify()!,
                  false,
                  ['sign', 'verify'].map((usage) => usage.toJS).toList().toJS,
                )
                .toDart)!
            as JSObject;
    await _request(
      database
          .transaction(_store.toJS, 'readwrite')
          .objectStore(_store)
          .put(created, _entry.toJS),
    );
    return created;
  }

  Future<web.IDBDatabase> _open() {
    final request = web.window.indexedDB.open(_database, 1);
    request.onupgradeneeded = ((web.Event _) {
      (request.result! as web.IDBDatabase).createObjectStore(_store);
    }).toJS;
    return _request(request).then((result) => result! as web.IDBDatabase);
  }

  static Future<JSAny?> _request(web.IDBRequest request) {
    final completer = Completer<JSAny?>();
    request
      ..onsuccess = ((web.Event _) => completer.complete(request.result)).toJS
      ..onerror = ((web.Event _) => completer.completeError(
        StateError('IndexedDB: ${request.error?.message}'),
      )).toJS;
    return completer.future;
  }
}

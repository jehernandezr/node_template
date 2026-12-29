import 'dart:convert';
import 'dart:js_interop';
import 'dart:js_interop_unsafe';

import 'package:auth/auth.dart';
import 'package:web/web.dart' as web;

/// The browser's passkeys, when it parses WebAuthn options from JSON.
abstract final class PlatformPasskeys {
  /// A [BrowserPasskeys], or null in a browser without WebAuthn or without
  /// `PublicKeyCredential.parseCreationOptionsFromJSON`.
  static PasskeyPort? create() {
    if (!web.window.has('PublicKeyCredential')) return null;
    final credential = web.window.getProperty<JSObject>(
      'PublicKeyCredential'.toJS,
    );
    return credential.has('parseCreationOptionsFromJSON') &&
            credential.has('parseRequestOptionsFromJSON')
        ? BrowserPasskeys()
        : null;
  }
}

/// [PasskeyPort] over `navigator.credentials`: the browser parses the
/// options identity sends as JSON and serializes the credential with
/// `toJSON()`, so no WebAuthn field is converted by hand; only the base64url
/// wrapping of identity's contract is undone and redone here.
final class BrowserPasskeys implements PasskeyPort {
  @override
  Future<String> create(String optionsJson) =>
      _run('create', 'parseCreationOptionsFromJSON', optionsJson);

  @override
  Future<String> get(String optionsJson) =>
      _run('get', 'parseRequestOptionsFromJSON', optionsJson);

  Future<String> _run(String method, String parser, String optionsJson) async {
    final json = web.window.getProperty<JSObject>('JSON'.toJS);
    final publicKey = web.window
        .getProperty<JSObject>('PublicKeyCredential'.toJS)
        .callMethod<JSObject>(
          parser.toJS,
          json.callMethod<JSObject>(
            'parse'.toJS,
            utf8
                .decode(base64Url.decode(base64Url.normalize(optionsJson)))
                .toJS,
          ),
        );
    final request = JSObject()..setProperty('publicKey'.toJS, publicKey);
    final JSObject? credential;
    try {
      credential = await web.window.navigator.credentials
          .callMethod<JSPromise<JSObject?>>(method.toJS, request)
          .toDart;
    } on Object {
      throw const PasskeyCancelledException();
    }
    if (credential == null) throw const PasskeyCancelledException();
    final text = json
        .callMethod<JSString>(
          'stringify'.toJS,
          credential.callMethod<JSObject>('toJSON'.toJS),
        )
        .toDart;
    return base64Url.encode(utf8.encode(text)).replaceAll('=', '');
  }
}

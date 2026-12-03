/// Returns [from] when it is an in-app absolute path, otherwise `/`.
///
/// `from` comes from the URL, so anyone can write it: an external or
/// protocol-relative target (`//host`, `https://...`, `/\host`) would turn the
/// sign-in into an open redirect. The check runs on the path of [from], the
/// part before any `?` or `#`, and on every percent-decoding of it, so
/// `/%2F%2Fhost` and `/%5Chost` are rejected too, and so is a malformed
/// encoding. The query and the fragment cannot change the target, so they are
/// kept as they came, an encoded `%` or `\` included.
String safeReturnLocation(String? from) {
  if (from == null) return '/';
  final end = from.indexOf(_queryOrFragment);
  var current = end == -1 ? from : from.substring(0, end);
  while (_isInAppPath(current)) {
    if (!current.contains('%')) return from;
    try {
      current = Uri.decodeComponent(current);
    } on ArgumentError {
      return '/';
    }
  }
  return '/';
}

final RegExp _queryOrFragment = RegExp('[?#]');

bool _isInAppPath(String location) =>
    location.startsWith('/') &&
    !location.startsWith('//') &&
    !location.contains(r'\');

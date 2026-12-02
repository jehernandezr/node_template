/// Returns [from] when it is an in-app absolute path, otherwise `/`.
///
/// `from` comes from the URL, so anyone can write it: an external or
/// protocol-relative target (`//host`, `https://...`, `/\host`) would turn the
/// sign-in into an open redirect. The check runs on [from] and on every
/// percent-decoding of it, so `/%2F%2Fhost` and `/%5Chost` are rejected too,
/// and so is a malformed encoding.
String safeReturnLocation(String? from) {
  if (from == null) return '/';
  var current = from;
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

bool _isInAppPath(String location) =>
    location.startsWith('/') &&
    !location.startsWith('//') &&
    !location.contains(r'\');

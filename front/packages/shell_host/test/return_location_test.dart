import 'package:flutter_test/flutter_test.dart';
import 'package:shell_host/shell_host.dart';

void main() {
  group('safeReturnLocation', () {
    test('keeps in-app paths and rejects external targets', () {
      expect(safeReturnLocation(null), '/');
      expect(safeReturnLocation('/tasks/t1?x=1'), '/tasks/t1?x=1');
      expect(safeReturnLocation('tasks'), '/');
      expect(safeReturnLocation('https://evil.test/x'), '/');
      expect(safeReturnLocation('//evil.test/x'), '/');
      expect(safeReturnLocation(r'/\evil.test'), '/');
    });

    test('rejects external targets written with percent-encoding', () {
      expect(safeReturnLocation('/%2F%2Fevil.test/x'), '/');
      expect(safeReturnLocation('/%2fevil.test'), '/');
      expect(safeReturnLocation('%2F%2Fevil.test'), '/');
      expect(safeReturnLocation('/%5Cevil.test'), '/');
      expect(safeReturnLocation('/%252F%252Fevil.test'), '/');
      expect(safeReturnLocation('/tasks/%E0%A4%A'), '/');
    });

    test('keeps an in-app path with encoded characters as it came', () {
      expect(
        safeReturnLocation('/tasks?q=caf%C3%A9%20bar'),
        '/tasks?q=caf%C3%A9%20bar',
      );
    });

    test('rejects a location with a control character, encoded or not', () {
      expect(safeReturnLocation('/tasks\t//evil.test'), '/');
      expect(safeReturnLocation('/tasks\n'), '/');
      expect(safeReturnLocation('/\r/evil.test'), '/');
      expect(safeReturnLocation('/tasks%0A'), '/');
      expect(safeReturnLocation('/tasks?q=a\u0000'), '/');
    });

    test('keeps a query or fragment with an encoded percent or backslash', () {
      expect(safeReturnLocation('/tasks?q=50%25'), '/tasks?q=50%25');
      expect(safeReturnLocation('/tasks?q=a%5Cb'), '/tasks?q=a%5Cb');
      expect(safeReturnLocation('/tasks#50%25'), '/tasks#50%25');
    });
  });
}

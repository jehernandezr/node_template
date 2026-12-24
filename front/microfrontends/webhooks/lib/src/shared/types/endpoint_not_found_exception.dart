/// Thrown when the tenant has no endpoint with the requested id.
final class EndpointNotFoundException implements Exception {
  /// Thrown for the endpoint [endpointId].
  const EndpointNotFoundException(this.endpointId);

  /// The id that was not found.
  final String endpointId;

  @override
  String toString() => 'EndpointNotFoundException: $endpointId';
}

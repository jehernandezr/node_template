import 'package:contracts/contracts.dart' show DeliveryView, EndpointView;

/// One endpoint with its latest deliveries, newest first.
final class EndpointDetail {
  /// Detail of [endpoint] with its [deliveries].
  const EndpointDetail({required this.endpoint, required this.deliveries});

  /// The endpoint.
  final EndpointView endpoint;

  /// Its latest deliveries, newest first.
  final List<DeliveryView> deliveries;
}

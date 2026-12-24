/// Operations of a webhooks repository, so a demo failure can target one call.
enum WebhooksOperation {
  /// Listing the endpoints, or reading one.
  listEndpoints,

  /// Registering an endpoint.
  createEndpoint,

  /// Removing an endpoint.
  deleteEndpoint,

  /// Rotating the signing secret.
  rotateSecret,

  /// Enabling a disabled endpoint.
  enableEndpoint,

  /// Listing the deliveries of an endpoint.
  listDeliveries,

  /// Sending a failed delivery again.
  replayDelivery,
}

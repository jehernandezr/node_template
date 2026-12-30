/// What `ApiClient.stream` yields for a route that streams its progress.
sealed class RouteStreamEvent<Res> {
  const RouteStreamEvent();
}

/// One progress event, decoded with the route's `decodeEvent`: match it with
/// the event type of the contract, as `RouteProgress(:final MyDelta event)`.
final class RouteProgress<Res> extends RouteStreamEvent<Res> {
  /// Progress carrying [event].
  const RouteProgress(this.event);

  /// The decoded event.
  final Object event;
}

/// The response that ends the stream.
final class RouteResult<Res> extends RouteStreamEvent<Res> {
  /// End of the stream with [response].
  const RouteResult(this.response);

  /// The decoded response.
  final Res response;
}

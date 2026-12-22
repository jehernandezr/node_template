/** Metrics the HTTP entry publishes. */
export enum HttpMetric {
  /** Counter of responses that broke the schema of their route and went out as they were, by route id. */
  ContractViolations = 'http.response.contract_violations',
  /** Counter of requests answered 503 because the instance already served `HTTP_MAX_IN_FLIGHT` requests. */
  ShedRequests = 'http.request.shed',
}

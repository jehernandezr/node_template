/** Metrics the HTTP entry publishes. */
export enum HttpMetric {
  /** Counter of responses that broke the schema of their route and went out as they were, by route id. */
  ContractViolations = 'http.response.contract_violations',
}

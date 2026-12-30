/** Stable error codes of `@platform/ai`. */
export enum AiErrorCode {
  ProviderUnavailable = 'PLATFORM.AI.PROVIDER_UNAVAILABLE',
  RequestRejected = 'PLATFORM.AI.REQUEST_REJECTED',
  Refused = 'PLATFORM.AI.REFUSED',
  InvalidOutput = 'PLATFORM.AI.INVALID_OUTPUT',
  TurnLimit = 'PLATFORM.AI.TURN_LIMIT',
  UserLimitReached = 'PLATFORM.AI.USER_LIMIT_REACHED',
}

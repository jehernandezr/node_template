import { ResilienceTimeoutError, TimeoutScope } from '@platform/resilience';
import {
  RpcOutcome,
  RpcOutcomeFactory,
  FailureClassifier,
  type RpcOutcome as Outcome,
} from '@platform/primitives';
import { InternalApiReason } from '../../contract/internal-api-reason.enum.ts';
import { InternalApiError } from '../../errors/internal-api-error.ts';
import { InternalApiErrorCode } from '../../errors/internal-api-error-code.enum.ts';
import { RpcErrorTranslator } from '../rpc-error-translator.ts';
import { RetryableOutcomeError } from '../retryable-outcome.error.ts';

function translator(): RpcErrorTranslator {
  return new RpcErrorTranslator(new RpcOutcomeFactory(new FailureClassifier()));
}

function abortedSignal(): AbortSignal {
  return AbortSignal.abort();
}

describe('RpcErrorTranslator', () => {
  it.each<
    [
      string,
      unknown,
      { started: boolean; signal?: AbortSignal },
      Outcome<unknown>,
    ]
  >([
    [
      'a retryable transient outcome',
      new RetryableOutcomeError(RpcOutcome.transientFailure('busy')),
      { started: true },
      RpcOutcome.transientFailure('busy'),
    ],
    [
      'a retryable uncertain outcome',
      new RetryableOutcomeError(RpcOutcome.uncertain('http-504')),
      { started: true },
      RpcOutcome.uncertain('http-504'),
    ],
    [
      'an aborted signal before sending',
      new Error('aborted'),
      { started: false, signal: abortedSignal() },
      RpcOutcome.transientFailure(InternalApiReason.Cancelled),
    ],
    [
      'an aborted signal after sending',
      new Error('aborted'),
      { started: true, signal: abortedSignal() },
      RpcOutcome.uncertain(InternalApiReason.Cancelled),
    ],
    [
      'an attempt timeout',
      new ResilienceTimeoutError('external-api', TimeoutScope.Attempt, 100),
      { started: true },
      RpcOutcome.uncertain(InternalApiReason.Timeout),
    ],
    [
      'a total timeout after sending',
      new ResilienceTimeoutError('external-api', TimeoutScope.Total, 100),
      { started: true },
      RpcOutcome.uncertain(InternalApiReason.Timeout),
    ],
    [
      'a total timeout before sending',
      new ResilienceTimeoutError('external-api', TimeoutScope.Total, 100),
      { started: false },
      RpcOutcome.transientFailure(InternalApiReason.DeadlineExceeded),
    ],
    [
      'a domain error of the internal API',
      new InternalApiError(InternalApiErrorCode.UnknownCall, 'Unknown'),
      { started: false },
      RpcOutcome.protocolViolation(
        InternalApiErrorCode.UnknownCall,
        InternalApiErrorCode.UnknownCall,
      ),
    ],
  ])('translates %s', (_label, error, context, expected) => {
    expect(translator().translate(error, context)).toEqual(expected);
  });
});

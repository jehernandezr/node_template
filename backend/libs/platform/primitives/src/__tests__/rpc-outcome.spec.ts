import { DomainError } from '@platform/kernel';
import {
  RpcOutcome,
  RpcOutcomeKind,
  isFinalOutcome,
  isSuccess,
} from '../rpc-outcome.ts';
import { RpcOutcomeFactory } from '../rpc-outcome-factory.ts';
import { FailureClassifier } from '../failure/failure-classifier.ts';

class OutOfStockError extends DomainError {
  override readonly code = 'SALES.STOCK.OUT_OF_STOCK';
}

function describeOutcome(outcome: RpcOutcome<number>): string {
  switch (outcome.kind) {
    case RpcOutcomeKind.Success:
      return `ok:${outcome.value}`;
    case RpcOutcomeKind.BusinessError:
      return `business:${outcome.code}`;
    case RpcOutcomeKind.ProtocolViolation:
      return `protocol:${outcome.reason}`;
    case RpcOutcomeKind.TransientFailure:
      return `transient:${outcome.retryAfterMs ?? '-'}`;
    case RpcOutcomeKind.Uncertain:
      return `uncertain:${outcome.reason}`;
  }
}

describe('RpcOutcome constructors', () => {
  it('builds each kind', () => {
    expect(RpcOutcome.success(1)).toEqual({ kind: 'success', value: 1 });
    expect(
      RpcOutcome.businessError('SALES.STOCK.OUT_OF_STOCK', {
        message: 'No stock',
        details: { sku: 'A1' },
      }),
    ).toEqual({
      kind: 'business-error',
      code: 'SALES.STOCK.OUT_OF_STOCK',
      message: 'No stock',
      details: { sku: 'A1' },
    });
    expect(RpcOutcome.businessError('A.B.C')).toEqual({
      kind: 'business-error',
      code: 'A.B.C',
    });
    expect(RpcOutcome.protocolViolation('bad output')).toEqual({
      kind: 'protocol-violation',
      reason: 'bad output',
    });
    expect(RpcOutcome.protocolViolation('bad', 'A.B.C')).toEqual({
      kind: 'protocol-violation',
      reason: 'bad',
      code: 'A.B.C',
    });
    expect(RpcOutcome.transientFailure('busy', { retryAfterMs: 500 })).toEqual({
      kind: 'transient-failure',
      reason: 'busy',
      retryAfterMs: 500,
    });
    expect(RpcOutcome.uncertain('timeout')).toEqual({
      kind: 'uncertain',
      reason: 'timeout',
    });
  });

  it('supports exhaustive switches on kind', () => {
    expect(describeOutcome(RpcOutcome.success(2))).toBe('ok:2');
    expect(describeOutcome(RpcOutcome.businessError('A.B.C'))).toBe(
      'business:A.B.C',
    );
    expect(describeOutcome(RpcOutcome.protocolViolation('x'))).toBe(
      'protocol:x',
    );
    expect(describeOutcome(RpcOutcome.transientFailure('x'))).toBe(
      'transient:-',
    );
    expect(describeOutcome(RpcOutcome.uncertain('late'))).toBe(
      'uncertain:late',
    );
  });
});

describe('guards', () => {
  it('isSuccess narrows to the success kind', () => {
    const outcome: RpcOutcome<string> = RpcOutcome.success('v');
    expect(isSuccess(outcome)).toBe(true);
    if (isSuccess(outcome)) {
      expect(outcome.value.toUpperCase()).toBe('V');
    }
    expect(isSuccess(RpcOutcome.uncertain('x'))).toBe(false);
  });

  it('isFinalOutcome accepts only success and business errors', () => {
    expect(isFinalOutcome(RpcOutcome.success(1))).toBe(true);
    expect(isFinalOutcome(RpcOutcome.businessError('A.B.C'))).toBe(true);
    expect(isFinalOutcome(RpcOutcome.protocolViolation('x'))).toBe(false);
    expect(isFinalOutcome(RpcOutcome.transientFailure('x'))).toBe(false);
    expect(isFinalOutcome(RpcOutcome.uncertain('x'))).toBe(false);
  });
});

describe('RpcOutcomeFactory.fromError', () => {
  it('maps a business error with the default classifier', () => {
    const error = new OutOfStockError('No stock', { sku: 'A1' });

    expect(
      new RpcOutcomeFactory(new FailureClassifier()).fromError(error),
    ).toEqual(expect.objectContaining({ kind: RpcOutcomeKind.BusinessError }));
  });
});

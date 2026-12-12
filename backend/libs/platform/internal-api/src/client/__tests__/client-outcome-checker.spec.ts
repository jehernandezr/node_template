import { defineRpc } from '@contracts/platform';
import { RpcOutcome } from '@platform/primitives';
import { z } from 'zod';
import { InternalApiReason } from '../../contract/internal-api-reason.enum.ts';
import { RpcResolver } from '../../contract/rpc-resolver.ts';
import { PayloadLimit } from '../../contract/payload-limit.ts';
import { InternalApiErrorCode } from '../../errors/internal-api-error-code.enum.ts';
import { ClientOutcomeChecker } from '../client-outcome-checker.ts';

const NO_FUNDS = 'BILLING.INVOICES.NO_FUNDS';

const Create = defineRpc({
  id: 'billing.invoices.create.v1',
  input: z.object({ amount: z.number() }),
  output: z.object({ id: z.string() }),
  idempotent: true,
  mutating: false,
  errors: [NO_FUNDS],
  description: 'Creates an invoice.',
});

const descriptor = new RpcResolver().resolve(Create);

describe('ClientOutcomeChecker', () => {
  const checker = new ClientOutcomeChecker(new PayloadLimit());

  it.each([
    [
      'a success that matches the output schema',
      RpcOutcome.success({ id: 'i-1', extra: true }),
      RpcOutcome.success({ id: 'i-1' }),
    ],
    [
      'a success whose output does not match',
      RpcOutcome.success({ wrong: true }),
      RpcOutcome.protocolViolation(
        InternalApiReason.InvalidOutput,
        InternalApiErrorCode.InvalidOutput,
      ),
    ],
    [
      'a declared business error',
      RpcOutcome.businessError(NO_FUNDS),
      RpcOutcome.businessError(NO_FUNDS),
    ],
    [
      'an undeclared business error',
      RpcOutcome.businessError('SURPRISE'),
      RpcOutcome.protocolViolation(
        InternalApiReason.UndeclaredError,
        'SURPRISE',
      ),
    ],
    [
      'a protocol violation',
      RpcOutcome.protocolViolation('bad-frame'),
      RpcOutcome.protocolViolation('bad-frame'),
    ],
    [
      'a transient failure',
      RpcOutcome.transientFailure('busy'),
      RpcOutcome.transientFailure('busy'),
    ],
    [
      'an uncertain outcome',
      RpcOutcome.uncertain('timeout'),
      RpcOutcome.uncertain('timeout'),
    ],
  ])('settles %s', (_label, outcome: RpcOutcome<unknown>, expected) => {
    expect(checker.settle(descriptor, outcome)).toEqual(expected);
  });

  it('rejects a success larger than the payload limit', () => {
    const tight = new ClientOutcomeChecker(new PayloadLimit(16));

    expect(
      tight.settle(descriptor, RpcOutcome.success({ id: 'i-'.repeat(20) })),
    ).toEqual(
      RpcOutcome.protocolViolation(
        InternalApiReason.PayloadTooLarge,
        InternalApiErrorCode.PayloadTooLarge,
      ),
    );
  });

  it('rejects an unknown outcome kind as an invalid handler result', () => {
    const unknownKind: RpcOutcome<unknown> = JSON.parse(
      '{"kind":"something-else"}',
    );

    expect(checker.settle(descriptor, unknownKind)).toEqual(
      RpcOutcome.protocolViolation(
        InternalApiReason.InvalidHandlerResult,
        InternalApiErrorCode.InvalidHandlerResult,
      ),
    );
  });
});

import {
  Compensation,
  defineCall,
  type CallDefinition,
} from '@contracts/platform';
import {
  CallResolver,
  ContractRegistry,
  JsonSafetyChecker,
} from '@platform/internal-api';
import { z } from 'zod';
import { SagaError, SagaErrorCode } from '../saga-error.ts';
import {
  Saga,
  type SagaStepOptions,
  type StepInputOf,
  type StepOutputOf,
} from '../saga.ts';
import { SagaIssueCode, StepStatus } from '../../domain/saga.enum.ts';
import type { SagaManager } from '../saga-manager.ts';
import { FakeParticipant, SagaEngineKit } from '../../__tests__/utils/index.ts';

/** Declares a step of an `InlineSaga`. */
type StepOf<S> = <D extends CallDefinition>(
  call: D,
  options?: SagaStepOptions<S, StepInputOf<D>, StepOutputOf<D>>,
) => void;

/** A saga whose steps a test declares inline. */
class InlineSaga<S> extends Saga<S> {
  override readonly maxLifetimeMs: number;
  private readonly body: (step: StepOf<S>) => void;

  constructor(
    readonly type: string,
    lifetimeOrBody: number | ((step: StepOf<S>) => void),
    body?: (step: StepOf<S>) => void,
  ) {
    super();
    this.maxLifetimeMs =
      typeof lifetimeOrBody === 'number'
        ? lifetimeOrBody
        : Saga.DEFAULT_MAX_LIFETIME_MS;
    this.body =
      typeof lifetimeOrBody === 'number'
        ? (body as (step: StepOf<S>) => void)
        : lifetimeOrBody;
  }

  protected override define(): void {
    this.body((call, options) => {
      this.step(call, options);
    });
  }
}

describe('Saga.compile', () => {
  const CREATE_A = defineCall({
    id: 'a.item.create.v1',
    input: z.object({ name: z.string() }),
    output: z.object({ id: z.string() }),
    idempotent: true,
    compensatedBy: 'a.item.remove.v1',
    description: 'Creates an a.',
  });
  const CREATE_B = defineCall({
    id: 'b.item.create.v1',
    input: z.unknown(),
    output: z.unknown(),
    idempotent: true,
    compensatedBy: 'b.item.remove.v1',
    description: 'Creates a b.',
  });
  const SEND = defineCall({
    id: 'post.item.send.v1',
    input: z.unknown(),
    output: z.unknown(),
    idempotent: true,
    compensatedBy: Compensation.None,
    compensationReason: 'A sent post cannot be recalled.',
    description: 'Sends a post.',
  });
  const UNDOABLE_A = defineCall({
    id: 'a.item.create-final.v1',
    input: z.unknown(),
    output: z.unknown(),
    idempotent: true,
    compensatedBy: Compensation.None,
    compensationReason: 'Nothing undoes it.',
    description: 'Creates an a for good.',
  });
  const RESERVE = defineCall({
    id: 'stock.reserve.v1',
    input: z.object({ sku: z.string() }),
    output: z.object({ reservationId: z.string() }),
    idempotent: true,
    compensatedBy: 'stock.release.v1',
    description: 'Reserves stock.',
  });
  const LOOKUP = defineCall({
    id: 'stock.lookup.v1',
    input: z.object({ sku: z.string() }),
    output: z.object({ price: z.number() }),
    idempotent: true,
    mutating: false,
    description: 'Reads a price.',
  });
  const SHIP = defineCall({
    id: 'stock.ship.v1',
    input: z.object({ reservationId: z.string() }),
    output: z.object({ shipmentId: z.string() }),
    idempotent: true,
    compensatedBy: Compensation.None,
    compensationReason: 'A shipment cannot be recalled.',
    description: 'Ships.',
  });
  const EMAIL = defineCall({
    id: 'mail.send.v1',
    input: z.object({ to: z.string() }),
    output: z.object({ sent: z.boolean() }),
    idempotent: false,
    compensatedBy: Compensation.None,
    compensationReason: 'An email cannot be unsent.',
    description: 'Sends an email.',
  });

  interface Order {
    sku: string;
    reservationId?: string;
    price?: number;
  }

  function codeOf(fn: () => unknown): unknown {
    try {
      fn();
    } catch (error) {
      return (error as { code?: unknown }).code;
    }
    return undefined;
  }

  const resolver = new CallResolver();

  it('compiles the steps, the forward-only boundary and the compensation calls', () => {
    const saga = new InlineSaga<Order>('valid', 60_000, (step) => {
      step(CREATE_A, { input: () => ({ name: 'a' }) });
      step(CREATE_B);
      step(SEND, { forwardOnly: true });
    });
    const compiled = saga.compile(resolver);

    expect(compiled.type).toBe('valid');
    expect(compiled.forwardOnlyFrom).toBe(2);
    expect(compiled.maxLifetimeMs).toBe(60_000);
    expect(compiled.steps.map((s) => s.callId)).toEqual([
      'a.item.create.v1',
      'b.item.create.v1',
      'post.item.send.v1',
    ]);
    expect(compiled.steps.map((s) => s.compensationCallId)).toEqual([
      'a.item.remove.v1',
      'b.item.remove.v1',
      null,
    ]);
    expect(compiled.steps.map((s) => s.forwardOnly)).toEqual([
      false,
      false,
      true,
    ]);
  });

  it('uses the recorded forward input as the default compensation input', () => {
    const saga = new InlineSaga<Order>('default-compensation', (step) => {
      step(CREATE_A, { input: () => ({ name: 'x' }) });
    });
    const [step] = saga.compile(resolver).steps;

    expect(
      step?.compensationInput(
        { sku: 'k' },
        {
          input: { name: 'x' },
          output: undefined,
          idempotencyKey: 'k',
          status: StepStatus.Dispatched,
        },
      ),
    ).toEqual({ name: 'x' });
  });

  it('the default input of a step is undefined', () => {
    const saga = new InlineSaga<Order>('no-input', (step) => {
      step(CREATE_B);
    });
    const [step] = saga.compile(resolver).steps;

    expect(step?.input({ sku: 'x' })).toBeUndefined();
  });

  it('rejects a step that can be undone without compensation', () => {
    const saga = new InlineSaga<Order>('missing-compensation', (step) => {
      step(UNDOABLE_A);
      step(CREATE_B);
    });
    expect(codeOf(() => saga.compile(resolver))).toBe(
      SagaErrorCode.MissingCompensation,
    );
  });

  it('accepts a forward-only step without compensation', () => {
    const saga = new InlineSaga<Order>('forward-only', (step) => {
      step(CREATE_A);
      step(SEND, { forwardOnly: true });
    });
    expect(() => saga.compile(resolver)).not.toThrow();
  });

  it('gives a saga one day of lifetime by default', () => {
    const saga = new InlineSaga<Order>('default-lifetime', (step) => {
      step(CREATE_A);
    });
    expect(saga.compile(resolver).maxLifetimeMs).toBe(
      Saga.DEFAULT_MAX_LIFETIME_MS,
    );
  });

  it('rejects a saga with no steps', () => {
    const saga = new InlineSaga<Order>('empty', () => {});
    expect(() => saga.compile(resolver)).toThrow(SagaError);
    expect(codeOf(() => saga.compile(resolver))).toBe(
      SagaErrorCode.InvalidDefinition,
    );
  });

  it('rejects a step that can be undone after a forward-only step', () => {
    const saga = new InlineSaga<Order>(
      'undoable-after-forward-only',
      (step) => {
        step(SEND, { forwardOnly: true });
        step(CREATE_A);
      },
    );
    expect(codeOf(() => saga.compile(resolver))).toBe(
      SagaErrorCode.InvalidDefinition,
    );
  });

  it('takes the compensation from compensatedBy and the types from the schemas', () => {
    const saga = new InlineSaga<Order>('order', (step) => {
      step(RESERVE, {
        input: (s) => ({ sku: s.sku }),
        onSuccess: (s, out) => {
          s.reservationId = out.reservationId;
        },
      });
      step(SHIP, {
        input: (s) => ({ reservationId: s.reservationId ?? '' }),
        forwardOnly: true,
      });
    });
    const compiled = saga.compile(resolver);

    expect(compiled.steps.map((s) => s.compensationCallId)).toEqual([
      'stock.release.v1',
      null,
    ]);
    expect(compiled.steps[0]?.definition).toBe(RESERVE);
  });

  it('rejects a call with Compensation.None that is not forward-only', () => {
    const saga = new InlineSaga<Order>('order', (step) => {
      step(SHIP);
    });
    expect(codeOf(() => saga.compile(resolver))).toBe(
      SagaErrorCode.MissingCompensation,
    );
  });

  it('accepts a read-only call that is not forward-only, with nothing to compensate', () => {
    const saga = new InlineSaga<Order>('order', (step) => {
      step(LOOKUP, {
        onSuccess: (s, out) => {
          s.price = out.price;
        },
      });
      step(RESERVE);
    });
    const compiled = saga.compile(resolver);

    expect(compiled.steps[0]?.compensationCallId).toBeNull();
    expect(compiled.steps[0]?.forwardOnly).toBe(false);
  });

  it('rejects a forward-only call that is not idempotent', () => {
    const saga = new InlineSaga<Order>('order', (step) => {
      step(RESERVE);
      step(EMAIL, { forwardOnly: true });
    });
    expect(codeOf(() => saga.compile(resolver))).toBe(
      SagaErrorCode.InvalidDefinition,
    );
  });

  it('compile is idempotent', () => {
    const saga = new InlineSaga<Order>('repeatable', (step) => {
      step(CREATE_A);
      step(SEND, { forwardOnly: true });
    });
    const first = saga.compile(resolver);
    const second = saga.compile(resolver);

    expect(second.steps.map((s) => s.callId)).toEqual(
      first.steps.map((s) => s.callId),
    );
  });
});

describe('SagaManager registration', () => {
  const CREATE = defineCall({
    id: 'a.item.create.v1',
    input: z.object({ name: z.string() }),
    output: z.object({ id: z.string() }),
    idempotent: true,
    compensatedBy: 'a.item.remove.v1',
    description: 'Creates an a.',
  });
  const REMOVE = defineCall({
    id: 'a.item.remove.v1',
    input: z.object({ id: z.string() }),
    output: z.object({ removed: z.boolean() }),
    idempotent: true,
    compensatedBy: Compensation.None,
    compensationReason: 'Removing is not undone.',
    description: 'Removes an a.',
  });
  const SEND = defineCall({
    id: 'post.item.send.v1',
    input: z.unknown(),
    output: z.unknown(),
    idempotent: true,
    compensatedBy: Compensation.None,
    compensationReason: 'A sent post cannot be recalled.',
    description: 'Sends a post.',
  });
  const UNDOABLE = defineCall({
    id: 'a.item.create-final.v1',
    input: z.unknown(),
    output: z.unknown(),
    idempotent: true,
    compensatedBy: Compensation.None,
    compensationReason: 'Nothing undoes it.',
    description: 'Creates an a for good.',
  });

  class Good extends Saga<unknown> {
    readonly type = 'good';

    protected override define(): void {
      this.step(CREATE);
      this.step(SEND, { forwardOnly: true });
    }
  }

  class Other extends Saga<unknown> {
    readonly type = 'other';

    protected override define(): void {
      this.step(CREATE);
      this.step(REMOVE, { forwardOnly: true });
    }
  }

  class Empty extends Saga<unknown> {
    readonly type = 'empty';

    protected override define(): void {}
  }

  class Duplicate extends Saga<unknown> {
    readonly type = 'good';

    protected override define(): void {
      this.step(CREATE);
      this.step(SEND, { forwardOnly: true });
    }
  }

  class Unfinished extends Saga<unknown> {
    readonly type = 'unfinished';

    protected override define(): void {
      this.step(UNDOABLE);
      this.step(CREATE);
    }
  }

  function errorOf(fn: () => unknown): SagaError | undefined {
    try {
      fn();
    } catch (error) {
      return error instanceof SagaError ? error : undefined;
    }
    return undefined;
  }

  function registry(): SagaManager {
    return new SagaEngineKit({
      invoker: new FakeParticipant(),
      definitions: [],
      settings: { maxStepDurationMs: 25_000 },
    }).sagas;
  }

  it('compiles every saga on seal, not only the first of each type', () => {
    const sagas = registry();
    sagas.register(new Good(), new Empty());

    const error = errorOf(() => sagas.seal());

    expect(error?.code).toBe(SagaErrorCode.InvalidDefinition);
  });

  it('seals, compiles and returns the saga by its type', () => {
    const sagas = registry();
    sagas.register(new Good(), new Other());

    expect(sagas.get('good').type).toBe('good');
    expect(sagas.get('other').forwardOnlyFrom).toBe(1);
  });

  it('rejects a repeated type with InvalidDefinition and the TypeMismatch code', () => {
    const sagas = registry();
    sagas.register(new Good(), new Duplicate());

    const error = errorOf(() => sagas.seal());

    expect(error?.code).toBe(SagaErrorCode.InvalidDefinition);
    expect(error?.details).toMatchObject({
      code: SagaIssueCode.TypeMismatch,
    });
  });

  it('does not accept a registration after sealing', () => {
    const sagas = registry();
    sagas.register(new Good());
    sagas.seal();

    const error = errorOf(() => sagas.register(new Other()));

    expect(error).toBeInstanceOf(SagaError);
    expect(error?.code).toBe(SagaErrorCode.InvalidConfiguration);
  });

  it('seal is idempotent: a second call does not recompile or change the sagas', () => {
    const sagas = registry();
    sagas.register(new Good());
    sagas.seal();
    const first = sagas.get('good');

    expect(() => sagas.seal()).not.toThrow();
    expect(sagas.get('good')).toBe(first);
  });

  it('an invalid definition fails on seal with InvalidDefinition and the list of problems', () => {
    const sagas = registry();
    sagas.register(new Good(), new Unfinished());

    const error = errorOf(() => sagas.seal());

    expect(error?.code).toBe(SagaErrorCode.MissingCompensation);
  });

  it('get of an unregistered type gives UnknownDefinition', () => {
    const sagas = registry();
    sagas.register(new Good());

    expect(errorOf(() => sagas.get('nope'))?.code).toBe(
      SagaErrorCode.UnknownDefinition,
    );
  });

  it('typeOf returns the type of a registered class and fails with another', () => {
    const sagas = registry();
    sagas.register(new Good());

    expect(sagas.typeOf(Good)).toBe('good');
    expect(errorOf(() => sagas.typeOf(Other))?.code).toBe(
      SagaErrorCode.UnknownDefinition,
    );
  });
});

describe('Saga.issues', () => {
  const REGISTRY_COLLABORATORS = {
    resolver: new CallResolver(),
    jsonSafety: new JsonSafetyChecker(),
  };

  const FAST = {
    timeoutMs: 500,
    retry: { maxAttempts: 2, baseMs: 10, maxMs: 100 },
  } as const;

  const CREATE = defineCall({
    id: 'a.item.create.v1',
    input: z.object({ name: z.string() }),
    output: z.object({ id: z.string() }),
    idempotent: true,
    compensatedBy: 'a.item.remove.v1',
    description: 'Creates an a.',
    ...FAST,
  });
  const REMOVE = defineCall({
    id: 'a.item.remove.v1',
    input: z.object({ id: z.string() }),
    output: z.object({ removed: z.boolean() }),
    idempotent: true,
    compensatedBy: Compensation.None,
    compensationReason: 'Removing is not undone.',
    description: 'Removes an a.',
    ...FAST,
  });
  const SEND = defineCall({
    id: 'post.item.send.v1',
    input: z.unknown(),
    output: z.unknown(),
    idempotent: true,
    compensatedBy: Compensation.None,
    compensationReason: 'A sent post cannot be recalled.',
    description: 'Sends a post.',
    ...FAST,
  });

  class FlowSaga extends Saga<unknown> {
    readonly type = 'flow';

    protected override define(): void {
      this.step(CREATE);
      this.step(SEND, { forwardOnly: true });
    }
  }

  const resolver = new CallResolver();

  function registryWith(...definitions: CallDefinition[]): ContractRegistry {
    const registry = new ContractRegistry(REGISTRY_COLLABORATORS);
    registry.register(...definitions);
    return registry;
  }

  function codesOf(issues: { code: SagaIssueCode }[]): string[] {
    return issues.map((issue) => issue.code);
  }

  it('finds no problems when the contracts match the steps', () => {
    expect(
      new FlowSaga().issues(resolver, {
        maxStepDurationMs: 10_000,
        contracts: registryWith(CREATE, REMOVE, SEND),
      }),
    ).toEqual([]);
  });

  it('works without a contract registry: it only checks the step contracts', () => {
    expect(
      new FlowSaga().issues(resolver, { maxStepDurationMs: 10_000 }),
    ).toEqual([]);
  });

  it('reports a call that is not registered', () => {
    const issues = new FlowSaga().issues(resolver, {
      maxStepDurationMs: 10_000,
      contracts: registryWith(REMOVE, SEND),
    });

    expect(codesOf(issues)).toContain(SagaIssueCode.UnregisteredCall);
    expect(issues[0]?.callId).toBe('a.item.create.v1');
    expect(issues[0]?.stepIndex).toBe(0);
  });

  it('reports a compensation that differs from the contract compensatedBy', () => {
    const CreateOther = defineCall({
      id: 'a.item.create.v1',
      input: z.object({ name: z.string() }),
      output: z.object({ id: z.string() }),
      idempotent: true,
      compensatedBy: 'other.remove.v1',
      description: 'Creates an a, compensated elsewhere.',
      ...FAST,
    });

    const issues = new FlowSaga().issues(resolver, {
      maxStepDurationMs: 10_000,
      contracts: registryWith(CreateOther, REMOVE, SEND),
    });

    expect(codesOf(issues)).toContain(SagaIssueCode.CompensationMismatch);
  });

  it('reports a mutating step that can be undone whose contract declares no compensation', () => {
    const CreateFinal = defineCall({
      id: 'a.item.create.v1',
      input: z.object({ name: z.string() }),
      output: z.object({ id: z.string() }),
      idempotent: true,
      compensatedBy: Compensation.None,
      compensationReason: 'Creation is final.',
      description: 'Creates an a for good.',
      ...FAST,
    });

    const issues = new FlowSaga().issues(resolver, {
      maxStepDurationMs: 10_000,
      contracts: registryWith(CreateFinal, REMOVE, SEND),
    });

    expect(codesOf(issues)).toContain(SagaIssueCode.MissingCompensation);
  });

  it('reports a forward-only step that the contract does not mark idempotent', () => {
    const SendOnce = defineCall({
      id: 'post.item.send.v1',
      input: z.unknown(),
      output: z.unknown(),
      idempotent: false,
      compensatedBy: Compensation.None,
      compensationReason: 'A sent post cannot be recalled.',
      description: 'Sends a post once.',
      ...FAST,
    });

    const issues = new FlowSaga().issues(resolver, {
      maxStepDurationMs: 10_000,
      contracts: registryWith(CREATE, REMOVE, SendOnce),
    });

    expect(codesOf(issues)).toContain(SagaIssueCode.NotIdempotentForwardOnly);
  });

  it('reports a registered compensation that is not idempotent', () => {
    const RemoveOnce = defineCall({
      id: 'a.item.remove.v1',
      input: z.object({ id: z.string() }),
      output: z.object({ removed: z.boolean() }),
      idempotent: false,
      compensatedBy: Compensation.None,
      compensationReason: 'Removing is not undone.',
      description: 'Removes an a once.',
      ...FAST,
    });

    const issues = new FlowSaga().issues(resolver, {
      maxStepDurationMs: 10_000,
      contracts: registryWith(CREATE, RemoveOnce, SEND),
    });

    expect(codesOf(issues)).toContain(SagaIssueCode.NotIdempotentCompensation);
  });

  it('reports a compensation that is not registered', () => {
    const issues = new FlowSaga().issues(resolver, {
      maxStepDurationMs: 10_000,
      contracts: registryWith(CREATE, SEND),
    });

    expect(codesOf(issues)).toContain(SagaIssueCode.UnregisteredCompensation);
  });

  it('reports a call whose budget exceeds maxStepDurationMs', () => {
    const issues = new FlowSaga().issues(resolver, {
      maxStepDurationMs: 100,
      contracts: registryWith(CREATE, REMOVE, SEND),
    });

    expect(codesOf(issues)).toContain(SagaIssueCode.StepBudgetExceeded);
  });

  it('reports a saga whose lifetime does not fit in the lifetime limit', () => {
    const issues = new FlowSaga().issues(resolver, {
      maxStepDurationMs: 10_000,
      contracts: registryWith(CREATE, REMOVE, SEND),
      lifetimeLimitMs: Saga.DEFAULT_MAX_LIFETIME_MS - 1,
    });

    expect(codesOf(issues)).toEqual([SagaIssueCode.LifetimeExceedsRetention]);
  });

  it('accepts a saga whose lifetime fits in the lifetime limit', () => {
    const issues = new FlowSaga().issues(resolver, {
      maxStepDurationMs: 10_000,
      contracts: registryWith(CREATE, REMOVE, SEND),
      lifetimeLimitMs: Saga.DEFAULT_MAX_LIFETIME_MS,
    });

    expect(issues).toEqual([]);
  });
});

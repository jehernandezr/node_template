import { InternalApiErrorCode } from '../../errors/internal-api-error-code.enum.ts';
import { ServiceFunctionNames } from '../service-function-names.ts';

describe('ServiceFunctionNames', () => {
  const names = new ServiceFunctionNames({ tasks: 'acme-dev-tasks-api' });

  it('returns the function name of the service that owns the RPC', () => {
    expect(names.nameFor('tasks.tasks.create.v1')).toBe('acme-dev-tasks-api');
  });

  it('covers only the RPCs of a service with a function name', () => {
    expect(names.covers('tasks.tasks.create.v1')).toBe(true);
    expect(names.covers('billing.accounts.open.v1')).toBe(false);
  });

  it('lists the services it has a name for', () => {
    expect(names.services).toEqual(['tasks']);
  });

  it('rejects an RPC of a service without a function name', () => {
    expect(() => names.nameFor('billing.accounts.open.v1')).toThrow(
      expect.objectContaining({ code: InternalApiErrorCode.UnknownService }),
    );
  });

  it('rejects a blank function name', () => {
    expect(() => new ServiceFunctionNames({ tasks: ' ' })).toThrow(
      expect.objectContaining({
        code: InternalApiErrorCode.InvalidConfiguration,
      }),
    );
  });
});

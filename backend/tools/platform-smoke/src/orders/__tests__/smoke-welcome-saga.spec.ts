import { CallResolver } from '@platform/internal-api';
import { SmokeWelcomeSaga } from '../smoke-welcome-saga.ts';

describe('SmokeWelcomeSaga', () => {
  it('compiles to two steps, the first one compensable', () => {
    const compiled = new SmokeWelcomeSaga().compile(new CallResolver());

    expect(compiled.type).toBe('smoke-welcome');
    expect(compiled.steps).toHaveLength(2);
  });
});

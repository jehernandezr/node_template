import { defineCommand, defineServiceContract } from '@contracts/platform';
import { z } from 'zod';
import { InvalidServiceDefinitionError } from '../errors/invalid-service-definition.error.ts';
import { ServiceErrorCode } from '../errors/service-error-code.enum.ts';
import type { ServiceDefinition } from '../service-definition.ts';
import { ServiceDefinitionValidator } from '../service-definition-validator.ts';
import { ServiceInternalTransport } from '../service-internal-api.ts';
import { ServiceDefinitionBuilder } from './utils/service-definition.builder.ts';

describe('ServiceDefinitionValidator', () => {
  const validator = new ServiceDefinitionValidator();
  const base = ServiceDefinitionBuilder.aDefinition('identity').build();

  const sendsToUndeclaredQueue: ServiceDefinition = {
    ...base,
    contract: defineServiceContract({
      service: 'identity',
      description: 'Test service',
      sends: [
        defineCommand({
          type: 'billing.usage.record.v1',
          payload: z.object({ tenantId: z.string() }),
          description: 'Records usage.',
        }),
      ],
    }),
  };

  const withName = (name: string): ServiceDefinition => ({
    ...base,
    name,
    contract: { ...base.contract, service: name },
  });

  it('accepts a consistent definition', () => {
    expect(() => validator.validate(base)).not.toThrow();
  });

  it('accepts the HTTP internal API when its settings are declared', () => {
    const definition: ServiceDefinition = {
      ...base,
      internalApi: {
        transport: ServiceInternalTransport.Http,
        http: () => ({ baseUrls: {}, secret: 'test-secret' }),
      },
    };

    expect(() => validator.validate(definition)).not.toThrow();
  });

  it('rejects an invalid definition with InvalidServiceDefinitionError', () => {
    expect(() => validator.validate({ ...base, name: 'other' })).toThrow(
      InvalidServiceDefinitionError,
    );
  });

  it.each<[string, ServiceDefinition]>([
    ['an empty name', withName('')],
    ['a blank name', withName('   ')],
    ['a name that differs from contract.service', { ...base, name: 'other' }],
    ['a root module that is not a class', { ...base, rootModule: {} as never }],
    [
      'a command sent to a queue no contract or peer declares',
      sendsToUndeclaredQueue,
    ],
    [
      'an HTTP internal API without settings',
      {
        ...base,
        internalApi: { transport: ServiceInternalTransport.Http },
      },
    ],
  ])(
    'rejects %s with the invalid definition code',
    async (_label, definition) => {
      await expect(
        Promise.resolve().then(() => validator.validate(definition)),
      ).rejects.toMatchObject({ code: ServiceErrorCode.InvalidDefinition });
    },
  );
});

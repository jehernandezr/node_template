import { ServiceDefinitionValidator } from '@platform/service';
import { webhooksService } from '../webhooks.service.ts';

describe('webhooksService', () => {
  it('is a valid service definition for its contract', () => {
    expect(() =>
      new ServiceDefinitionValidator().validate(webhooksService),
    ).not.toThrow();
  });
});

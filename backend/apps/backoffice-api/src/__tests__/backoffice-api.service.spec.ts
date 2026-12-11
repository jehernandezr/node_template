import { ServiceDefinitionValidator } from '@platform/service';
import { backofficeApiService } from '../backoffice-api.service.ts';

describe('backofficeApiService', () => {
  it('is a valid service definition for its contract', () => {
    expect(() =>
      new ServiceDefinitionValidator().validate(backofficeApiService),
    ).not.toThrow();
  });
});

import { ServiceDefinitionValidator } from '@platform/service';
import { sagasService } from '../sagas.service.ts';

describe('sagasService', () => {
  it('is a valid service definition for its contract', () => {
    expect(() =>
      new ServiceDefinitionValidator().validate(sagasService),
    ).not.toThrow();
  });
});

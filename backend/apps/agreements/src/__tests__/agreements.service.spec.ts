import { ServiceDefinitionValidator } from '@platform/service';
import { agreementsService } from '../agreements.service.ts';

describe('agreementsService', () => {
  it('is a valid service definition for its contract', () => {
    expect(() =>
      new ServiceDefinitionValidator().validate(agreementsService),
    ).not.toThrow();
  });
});

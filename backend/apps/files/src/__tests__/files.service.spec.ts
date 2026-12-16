import { ServiceDefinitionValidator } from '@platform/service';
import { filesService } from '../files.service.ts';

describe('filesService', () => {
  it('is a valid service definition for its contract', () => {
    expect(() =>
      new ServiceDefinitionValidator().validate(filesService),
    ).not.toThrow();
  });
});

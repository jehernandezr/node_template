import { PersistenceFeature } from '../persistence-feature.ts';
import { ProbeEntity } from './utils/probe.entity.ts';

describe('PersistenceFeature', () => {
  it('registers no entities by default', () => {
    expect(new PersistenceFeature({}).entities).toEqual([]);
  });

  it('keeps the entities it registers', () => {
    expect(
      new PersistenceFeature({ entities: [ProbeEntity] }).entities,
    ).toEqual([ProbeEntity]);
  });
});

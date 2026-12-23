import { NameMatcher } from '../screening/name-matcher.ts';

describe('NameMatcher', () => {
  it('ignores accents, case, punctuation and word order', () => {
    expect(NameMatcher.wordsOf('  Ospina-Restrepo, MARÍA ')).toEqual([
      'ospina',
      'restrepo',
      'maria',
    ]);
    expect(
      NameMatcher.score(
        'Restrepo Ospina, María Fernanda',
        'maria fernanda ospina restrepo',
      ),
    ).toBe(1);
  });

  it('scores a typo high and an unrelated name low', () => {
    expect(
      NameMatcher.score(
        'Ramiro Quinteros Bustamante',
        'Ramiro Quintero Bustamante',
      ),
    ).toBeGreaterThan(0.95);
    expect(
      NameMatcher.score('Carolina Méndez', 'Ramiro Quintero Bustamante'),
    ).toBeLessThan(0.7);
  });

  it('scores a name with only some of the words lower than the whole name', () => {
    const partial = NameMatcher.score(
      'Ramiro Quintero',
      'Ramiro Alfonso Quintero Bustamante',
    );

    expect(partial).toBeGreaterThan(0.85);
    expect(partial).toBeLessThan(0.97);
    expect(NameMatcher.score('Ramiro', 'Ramiro Quintero')).toBeLessThan(0.85);
  });

  it('compares document numbers by their letters and digits only', () => {
    expect(NameMatcher.documentOf('nit 900.555.111-3')).toBe(
      NameMatcher.documentOf('NIT 9005551113'),
    );
  });

  it('scores an empty name as zero', () => {
    expect(NameMatcher.score('---', 'Ramiro')).toBe(0);
  });
});

import { FixedClock } from '@platform/kernel/test-utils';
import { ComplianceErrorCode } from '../errors/compliance-error-code.enum.ts';
import { ScreeningVerdict } from '../screening/screening-verdict.enum.ts';
import { SubjectScreening } from '../screening/subject-screening.ts';
import { WatchlistScreeningProvider } from '../screening/watchlist-screening-provider.ts';
import { WatchlistSamples } from './utils/samples/watchlist-samples.ts';

const subject = (name: string) => ({
  name,
  documentNumber: null,
  birthDate: null,
  country: null,
});

describe('SubjectScreening', () => {
  const clock = new FixedClock();
  const lists = WatchlistSamples.entries();
  const screening = new SubjectScreening(
    new WatchlistScreeningProvider(lists.all),
    clock,
  );

  it('clears a name on no list', async () => {
    await expect(screening.screen(subject('Carolina Méndez'))).resolves.toEqual(
      {
        verdict: ScreeningVerdict.Clear,
        matches: [],
        screenedAt: clock.now(),
      },
    );
  });

  it('matches a listed name written another way', async () => {
    const result = await screening.screen(
      subject('BUSTAMANTE, Ramiro Alfonso Quintero'),
    );

    expect(result.verdict).toBe(ScreeningVerdict.Match);
    expect(result.matches[0]).toMatchObject({
      entry: lists.person,
      score: 1,
      documentMatch: false,
    });
  });

  it('sends a partial name to review', async () => {
    const result = await screening.screen(subject('Maria Ospina Restrepo'));

    expect(result.verdict).toBe(ScreeningVerdict.PossibleMatch);
    expect(result.matches.map((match) => match.entry.id)).toEqual([
      lists.pep.id,
    ]);
  });

  it('matches the document number whatever the name', async () => {
    const result = await screening.screen({
      ...subject('APH SAS'),
      documentNumber: '900555111-3',
    });

    expect(result.verdict).toBe(ScreeningVerdict.Match);
    expect(result.matches[0]).toMatchObject({
      entry: lists.company,
      documentMatch: true,
    });
  });

  it('rules out an entry born on another date', async () => {
    await expect(
      screening.screen({
        ...subject('Ramiro Alfonso Quintero Bustamante'),
        birthDate: '1990-01-01',
      }),
    ).resolves.toMatchObject({ verdict: ScreeningVerdict.Clear });
  });

  it.each([
    subject(' - '),
    { ...subject('Ramiro'), birthDate: '14/03/1971' },
    { ...subject('Ramiro'), country: 'col' },
    { ...subject('Ramiro'), documentNumber: '--' },
  ])('refuses a malformed subject', async (bad) => {
    await expect(screening.screen(bad)).rejects.toMatchObject({
      code: ComplianceErrorCode.InvalidSubject,
    });
  });
});

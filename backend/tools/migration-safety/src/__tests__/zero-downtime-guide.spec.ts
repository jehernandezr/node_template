import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DestructiveSqlDetector } from '../destructive-sql-detector.ts';
import { DestructiveStatement } from '../destructive-statement.enum.ts';

const GUIDE = join(
  __dirname,
  '..',
  '..',
  '..',
  '..',
  '..',
  '.claude',
  'skills',
  'backend-persistence-typeorm',
  'references',
  'zero-downtime-migrations.md',
);
const CONTRACT = 'MigrationPhase.Contract';
const CLAUSE = /^(?:ADD|ALTER|DROP|SET|VALIDATE)\b/i;
const CONSTRAINT = /^(?:CHECK|UNIQUE|FOREIGN|PRIMARY)\b/i;
const UNIQUE_INDEX = /^CREATE\s+UNIQUE\s+INDEX\b(?![^`]*\bON\b)/i;

/** A code span of the guide as a whole statement on an existing table `t`, so the detector reads it as `up` would. */
const statementOf = (span: string): string => {
  if (UNIQUE_INDEX.test(span)) {
    return `${span} ON "t" ("c")`;
  }
  if (CONSTRAINT.test(span)) {
    return `ALTER TABLE "t" ADD ${span}`;
  }
  return CLAUSE.test(span) ? `ALTER TABLE "t" ${span}` : span;
};

describe('zero-downtime migrations guide', () => {
  const detector = new DestructiveSqlDetector();
  const text = readFileSync(GUIDE, 'utf8');
  const operations = text
    .slice(
      text.indexOf('## Operation by operation'),
      text.indexOf('## Expand and contract'),
    )
    .split('\n')
    .filter((line) => line.startsWith('- '));

  it('names every tightening the check rejects', () => {
    const tightenings = Object.values(DestructiveStatement).filter(
      (statement) => detector.tightens(statement),
    );

    for (const statement of tightenings) {
      expect(text).toContain(`\`${statement}\``);
    }
  });

  it('puts every safe step that the check would reject in a contract migration', () => {
    const unsafe = operations.filter((line) => {
      const safe = line.slice(line.indexOf('safe:'));
      const spans = [...safe.matchAll(/`([^`]+)`/g)].map((match) =>
        statementOf(match[1] ?? ''),
      );
      return (
        spans.some((sql) => detector.find(sql).length > 0) &&
        !safe.includes(CONTRACT)
      );
    });

    expect(operations.length).toBeGreaterThan(0);
    expect(unsafe).toEqual([]);
  });
});

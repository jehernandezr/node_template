import { MigrationPhase } from '@platform/persistence';
import ts from 'typescript';
import type { ScannedMigration } from './scanned-migration.type.js';

/**
 * Reads migration classes from TypeScript source with the compiler parser: each class with an `up` method, its
 * `phase` and the SQL literals its `up` writes. SQL built in another file is not seen.
 */
export class MigrationSourceScanner {
  private static readonly UP = 'up';
  private static readonly PHASE = 'phase';
  private static readonly PHASE_ENUM = 'MigrationPhase';
  private static readonly SUBSTITUTION = '?';

  /**
   * The migration classes of one source file.
   * @param fileName Name of the file, for the parser.
   * @param source Its TypeScript text.
   * @returns Every class that has an `up` method, in source order.
   */
  scan(fileName: string, source: string): ScannedMigration[] {
    const file = ts.createSourceFile(
      fileName,
      source,
      ts.ScriptTarget.Latest,
      true,
    );
    const migrations: ScannedMigration[] = [];
    const visit = (node: ts.Node): void => {
      if (ts.isClassLike(node)) {
        const up = node.members.find(
          (member): member is ts.MethodDeclaration =>
            ts.isMethodDeclaration(member) &&
            this.nameOf(member) === MigrationSourceScanner.UP,
        );
        if (up !== undefined) {
          migrations.push({
            className: node.name?.text ?? '',
            phase: this.phaseOf(node),
            upSql: this.literalsOf(up),
          });
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(file);
    return migrations;
  }

  private phaseOf(node: ts.ClassLikeDeclaration): MigrationPhase {
    const initializer = node.members
      .filter(ts.isPropertyDeclaration)
      .find(
        (member) => this.nameOf(member) === MigrationSourceScanner.PHASE,
      )?.initializer;
    if (
      initializer === undefined ||
      !ts.isPropertyAccessExpression(initializer) ||
      initializer.expression.getText() !== MigrationSourceScanner.PHASE_ENUM
    ) {
      return MigrationPhase.Expand;
    }
    const member = initializer.name.text;
    return (
      Object.entries(MigrationPhase).find(([key]) => key === member)?.[1] ??
      MigrationPhase.Expand
    );
  }

  private literalsOf(up: ts.MethodDeclaration): string[] {
    const literals: string[] = [];
    const visit = (node: ts.Node): void => {
      if (
        ts.isStringLiteral(node) ||
        ts.isNoSubstitutionTemplateLiteral(node)
      ) {
        literals.push(node.text);
        return;
      }
      if (ts.isTemplateExpression(node)) {
        literals.push(
          [
            node.head.text,
            ...node.templateSpans.map((span) => span.literal.text),
          ].join(MigrationSourceScanner.SUBSTITUTION),
        );
      }
      ts.forEachChild(node, visit);
    };
    if (up.body !== undefined) visit(up.body);
    return literals;
  }

  private nameOf(member: ts.ClassElement): string | undefined {
    return member.name !== undefined &&
      (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name))
      ? member.name.text
      : undefined;
  }
}

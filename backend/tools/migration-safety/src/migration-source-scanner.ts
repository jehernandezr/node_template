import { MigrationPhase } from '@platform/persistence';
import ts from 'typescript';
import type { ScannedMigration } from './scanned-migration.type.js';

/**
 * Reads migration classes from TypeScript source with the compiler parser: each class with an `up` method, its
 * `phase`, and the SQL literals and method calls its `up` reaches in the same file, following the constants and
 * functions of the file and the members of its class that it uses. SQL that helpers in other files build is not
 * seen.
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
    const bindings = this.bindingsOf(file);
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
            ...this.reachedFrom(up, node, bindings),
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

  private bindingsOf(file: ts.SourceFile): Map<string, ts.Node[]> {
    const bindings = new Map<string, ts.Node[]>();
    const bind = (name: string, node: ts.Node): void => {
      bindings.set(name, [...(bindings.get(name) ?? []), node]);
    };
    const visit = (node: ts.Node): void => {
      if (
        ts.isVariableDeclaration(node) &&
        ts.isIdentifier(node.name) &&
        node.initializer !== undefined &&
        ts.isVariableDeclarationList(node.parent) &&
        (node.parent.flags & ts.NodeFlags.Const) !== 0
      ) {
        bind(node.name.text, node.initializer);
      }
      if (
        ts.isFunctionDeclaration(node) &&
        node.name !== undefined &&
        node.body !== undefined
      ) {
        bind(node.name.text, node.body);
      }
      ts.forEachChild(node, visit);
    };
    visit(file);
    return bindings;
  }

  private reachedFrom(
    up: ts.MethodDeclaration,
    owner: ts.ClassLikeDeclaration,
    bindings: ReadonlyMap<string, readonly ts.Node[]>,
  ): Pick<ScannedMigration, 'upSql' | 'upCalls'> {
    const upSql: string[] = [];
    const upCalls: string[] = [];
    const seen = new Set<ts.Node>();
    const follow = (nodes: readonly (ts.Node | undefined)[]): void => {
      for (const node of nodes) {
        if (node !== undefined && !seen.has(node)) {
          seen.add(node);
          visit(node);
        }
      }
    };
    const visit = (node: ts.Node): void => {
      if (
        ts.isStringLiteral(node) ||
        ts.isNoSubstitutionTemplateLiteral(node)
      ) {
        upSql.push(node.text);
        return;
      }
      if (ts.isTemplateExpression(node)) {
        upSql.push(
          [
            node.head.text,
            ...node.templateSpans.map((span) => span.literal.text),
          ].join(MigrationSourceScanner.SUBSTITUTION),
        );
      }
      if (ts.isIdentifier(node)) {
        follow(bindings.get(node.text) ?? []);
        return;
      }
      if (ts.isPropertyAccessExpression(node)) {
        if (this.isOwner(node.expression, owner)) {
          follow(this.membersNamed(owner, node.name.text));
          return;
        }
        if (
          ts.isCallExpression(node.parent) &&
          node.parent.expression === node
        ) {
          upCalls.push(node.name.text);
        }
        visit(node.expression);
        return;
      }
      ts.forEachChild(node, visit);
    };
    follow([up.body]);
    return { upSql, upCalls };
  }

  private isOwner(
    expression: ts.Expression,
    owner: ts.ClassLikeDeclaration,
  ): boolean {
    return (
      expression.kind === ts.SyntaxKind.ThisKeyword ||
      (ts.isIdentifier(expression) &&
        owner.name !== undefined &&
        expression.text === owner.name.text)
    );
  }

  private membersNamed(
    owner: ts.ClassLikeDeclaration,
    name: string,
  ): (ts.Node | undefined)[] {
    return owner.members
      .filter((member) => this.nameOf(member) === name)
      .map((member) =>
        ts.isMethodDeclaration(member) || ts.isGetAccessor(member)
          ? member.body
          : ts.isPropertyDeclaration(member)
            ? member.initializer
            : undefined,
      );
  }

  private nameOf(member: ts.ClassElement): string | undefined {
    return member.name !== undefined &&
      (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name))
      ? member.name.text
      : undefined;
  }
}

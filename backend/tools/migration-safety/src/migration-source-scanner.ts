import { MigrationPhase } from '@platform/persistence';
import ts from 'typescript';
import type { ScannedMigration } from './scanned-migration.type.js';

/**
 * Reads migration classes from TypeScript source with the compiler: each class with an `up` method, its `phase`, and
 * the SQL text and method calls its `up` reaches in the same file. It follows the constants and functions of the file
 * that `up` names, resolved by scope with the type checker, and the members of its class that it uses. Concatenated
 * literals and templates whose parts are constants are joined before they are read. SQL that helpers in other files
 * build is not seen.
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
    const checker = this.checkerOf(file);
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
            ...this.reachedFrom(up, node, checker),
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

  private checkerOf(file: ts.SourceFile): ts.TypeChecker {
    const options: ts.CompilerOptions = { noLib: true, noResolve: true };
    const host: ts.CompilerHost = {
      ...ts.createCompilerHost(options),
      getSourceFile: (name) => (name === file.fileName ? file : undefined),
      fileExists: (name) => name === file.fileName,
      readFile: () => undefined,
    };
    return ts
      .createProgram({ rootNames: [file.fileName], options, host })
      .getTypeChecker();
  }

  /** What a name refers to, by scope: the initializer of a constant or the body of a function, nothing otherwise. */
  private targetsOf(node: ts.Identifier, checker: ts.TypeChecker): ts.Node[] {
    const symbol =
      ts.isShorthandPropertyAssignment(node.parent) && node.parent.name === node
        ? checker.getShorthandAssignmentValueSymbol(node.parent)
        : checker.getSymbolAtLocation(node);
    return (symbol?.declarations ?? []).flatMap((declaration): ts.Node[] => {
      if (
        ts.isVariableDeclaration(declaration) &&
        declaration.initializer !== undefined &&
        ts.isVariableDeclarationList(declaration.parent) &&
        (declaration.parent.flags & ts.NodeFlags.Const) !== 0
      ) {
        return [declaration.initializer];
      }
      return ts.isFunctionDeclaration(declaration) &&
        declaration.body !== undefined
        ? [declaration.body]
        : [];
    });
  }

  /** Whether an identifier only names what its parent declares, such as a variable or an object key. */
  private isDeclaredName(node: ts.Identifier): boolean {
    return (
      !ts.isShorthandPropertyAssignment(node.parent) &&
      (node.parent as ts.NamedDeclaration).name === node
    );
  }

  /** The text of a string expression with its constant parts joined; a part that is not constant reads as `?`. */
  private textOf(
    node: ts.Node,
    checker: ts.TypeChecker,
    resolving: ReadonlySet<ts.Node> = new Set(),
  ): string {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      return node.text;
    }
    if (ts.isParenthesizedExpression(node)) {
      return this.textOf(node.expression, checker, resolving);
    }
    if (ts.isTemplateExpression(node)) {
      return [
        node.head.text,
        ...node.templateSpans.map(
          (span) =>
            this.textOf(span.expression, checker, resolving) +
            span.literal.text,
        ),
      ].join('');
    }
    if (this.isConcatenation(node)) {
      return (
        this.textOf(node.left, checker, resolving) +
        this.textOf(node.right, checker, resolving)
      );
    }
    if (ts.isIdentifier(node)) {
      const [target] = this.targetsOf(node, checker);
      if (
        target !== undefined &&
        ts.isExpression(target) &&
        !resolving.has(target)
      ) {
        return this.textOf(target, checker, new Set([...resolving, target]));
      }
    }
    return MigrationSourceScanner.SUBSTITUTION;
  }

  private isConcatenation(node: ts.Node): node is ts.BinaryExpression {
    return (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.PlusToken
    );
  }

  private reachedFrom(
    up: ts.MethodDeclaration,
    owner: ts.ClassLikeDeclaration,
    checker: ts.TypeChecker,
  ): Pick<ScannedMigration, 'upSql' | 'upCalls'> {
    const upSql: string[] = [];
    const upCalls: string[] = [];
    const seen = new Set<ts.Node>();
    const follow = (nodes: readonly (ts.Node | undefined)[]): void => {
      for (const node of nodes) {
        if (node !== undefined) visit(node);
      }
    };
    const visit = (node: ts.Node): void => {
      if (seen.has(node)) return;
      seen.add(node);
      if (
        ts.isStringLiteral(node) ||
        ts.isNoSubstitutionTemplateLiteral(node)
      ) {
        upSql.push(node.text);
        return;
      }
      if (
        ts.isTemplateExpression(node) ||
        (this.isConcatenation(node) && !this.isConcatenation(node.parent))
      ) {
        upSql.push(this.textOf(node, checker));
      }
      if (ts.isIdentifier(node)) {
        if (!this.isDeclaredName(node)) follow(this.targetsOf(node, checker));
        return;
      }
      if (
        ts.isElementAccessExpression(node) &&
        ts.isCallExpression(node.parent) &&
        node.parent.expression === node &&
        ts.isStringLiteralLike(node.argumentExpression)
      ) {
        upCalls.push(node.argumentExpression.text);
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

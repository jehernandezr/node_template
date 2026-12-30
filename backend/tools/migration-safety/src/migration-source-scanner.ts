import { MigrationPhase } from '@platform/persistence';
import ts from 'typescript';

/** A migration class as its source declares it. */
export interface ScannedMigration {
  /** How the check names the class in a report; empty for an anonymous class. */
  readonly className: string;
  /** Its `phase` property, or `MigrationPhase.Expand` when it declares none. */
  readonly phase: MigrationPhase;
  /**
   * Text of every string and template literal its `up` method reaches in the same file: inside `up`, in the
   * constants and functions it names, resolved by scope, and in the members of its class it uses through `this` or
   * the class name. Text built from parts (`+`, `concat`, a template, `join` over an array literal, or a `let` through
   * its assignments) also reads as one text with its constant parts joined; a part that is not constant reads as `?`.
   */
  readonly upSql: readonly string[];
  /**
   * Names of the methods called on an object other than `this` along the same code, such as `dropColumn`, also
   * through element access with a key that is constant.
   */
  readonly upCalls: readonly string[];
}

/**
 * Reads migration classes from TypeScript source with the compiler: each class with an `up` method, its `phase`, and
 * the SQL text and method calls its `up` reaches in the same file. It follows the constants and functions of the file
 * that `up` names, resolved by scope with the type checker, and the members of its class that it uses. Text built
 * from constant parts is read whole: concatenation with `+` and `concat`, templates, `join` over an array literal, a
 * `let` or `var` read where it is used through the `=` and `+=` assignments before that use, and a method name in
 * element access.
 * Its limits: SQL that a helper in another file builds, text known only at run time, other string or array methods
 * (such as `replace`, `map` or `String.raw`), and branches or loops, whose assignments are read as if each ran once in
 * source order.
 */
export class MigrationSourceScanner {
  private static readonly UP = 'up';
  private static readonly PHASE = 'phase';
  private static readonly PHASE_ENUM = 'MigrationPhase';
  private static readonly SUBSTITUTION = '?';
  private static readonly CONCAT = 'concat';
  private static readonly JOIN = 'join';
  private static readonly JOIN_SEPARATOR = ',';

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
    if (this.isStringMethodCall(node, MigrationSourceScanner.CONCAT)) {
      return [node.expression.expression, ...node.arguments]
        .map((part) => this.textOf(part, checker, resolving))
        .join('');
    }
    if (this.isStringMethodCall(node, MigrationSourceScanner.JOIN)) {
      const elements = this.elementsOf(
        node.expression.expression,
        checker,
        resolving,
      );
      if (elements !== null) {
        const [separator] = node.arguments;
        return elements.join(
          separator === undefined
            ? MigrationSourceScanner.JOIN_SEPARATOR
            : this.textOf(separator, checker, resolving),
        );
      }
    }
    if (ts.isIdentifier(node)) {
      const mutable = this.mutableDeclarationOf(node, checker);
      if (mutable !== null) {
        return resolving.has(node)
          ? MigrationSourceScanner.SUBSTITUTION
          : this.valueAt(mutable, node, checker, new Set([...resolving, node]));
      }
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

  /** The texts of the elements of an array literal, directly or through a constant; nothing for any other array. */
  private elementsOf(
    node: ts.Node,
    checker: ts.TypeChecker,
    resolving: ReadonlySet<ts.Node>,
  ): string[] | null {
    if (ts.isParenthesizedExpression(node)) {
      return this.elementsOf(node.expression, checker, resolving);
    }
    if (ts.isArrayLiteralExpression(node)) {
      return node.elements.map((element) =>
        this.textOf(element, checker, resolving),
      );
    }
    if (ts.isIdentifier(node)) {
      const [target] = this.targetsOf(node, checker);
      if (target !== undefined && !resolving.has(target)) {
        return this.elementsOf(
          target,
          checker,
          new Set([...resolving, target]),
        );
      }
    }
    return null;
  }

  private isStringMethodCall(
    node: ts.Node,
    method: string,
  ): node is ts.CallExpression & { expression: ts.PropertyAccessExpression } {
    return (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === method
    );
  }

  /** The `let` or `var` declaration a name refers to, by scope, or `null`. */
  private mutableDeclarationOf(
    node: ts.Identifier,
    checker: ts.TypeChecker,
  ): ts.VariableDeclaration | null {
    return (
      checker
        .getSymbolAtLocation(node)
        ?.declarations?.find(
          (declaration): declaration is ts.VariableDeclaration =>
            ts.isVariableDeclaration(declaration) &&
            ts.isVariableDeclarationList(declaration.parent) &&
            (declaration.parent.flags & ts.NodeFlags.Const) === 0,
        ) ?? null
    );
  }

  /**
   * The text a `let` or `var` holds where a reference reads it: its initializer, then the `=` and `+=` assignments
   * that end before the reference, in source order. `=` replaces the text and `+=` appends to it.
   */
  private valueAt(
    declaration: ts.VariableDeclaration,
    reference: ts.Node,
    checker: ts.TypeChecker,
    resolving: ReadonlySet<ts.Node>,
  ): string {
    const symbol = checker.getSymbolAtLocation(declaration.name);
    let value =
      declaration.initializer === undefined
        ? ''
        : this.textOf(declaration.initializer, checker, resolving);
    const visit = (node: ts.Node): void => {
      if (node.pos >= reference.pos) return;
      if (
        ts.isBinaryExpression(node) &&
        node.end <= reference.pos &&
        ts.isIdentifier(node.left) &&
        checker.getSymbolAtLocation(node.left) === symbol
      ) {
        const right = this.textOf(node.right, checker, resolving);
        if (node.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
          value = right;
        } else if (node.operatorToken.kind === ts.SyntaxKind.PlusEqualsToken) {
          value += right;
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(declaration.getSourceFile());
    return value;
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
    const follow = (nodes: readonly (ts.Node | null)[]): void => {
      for (const node of nodes) {
        if (node !== null) visit(node);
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
      if (
        this.isStringMethodCall(node, MigrationSourceScanner.CONCAT) ||
        this.isStringMethodCall(node, MigrationSourceScanner.JOIN)
      ) {
        upSql.push(this.textOf(node, checker));
      }
      if (ts.isIdentifier(node)) {
        if (this.isDeclaredName(node)) return;
        if (this.mutableDeclarationOf(node, checker) !== null) {
          upSql.push(this.textOf(node, checker));
        }
        follow(this.targetsOf(node, checker));
        return;
      }
      if (
        ts.isElementAccessExpression(node) &&
        ts.isCallExpression(node.parent) &&
        node.parent.expression === node
      ) {
        const method = this.textOf(node.argumentExpression, checker);
        if (!method.includes(MigrationSourceScanner.SUBSTITUTION)) {
          upCalls.push(method);
        }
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
    follow([up.body ?? null]);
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
  ): (ts.Node | null)[] {
    return owner.members
      .filter((member) => this.nameOf(member) === name)
      .map((member) =>
        ts.isMethodDeclaration(member) || ts.isGetAccessor(member)
          ? (member.body ?? null)
          : ts.isPropertyDeclaration(member)
            ? (member.initializer ?? null)
            : null,
      );
  }

  private nameOf(member: ts.ClassElement): string | null {
    return member.name !== undefined &&
      (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name))
      ? member.name.text
      : null;
  }
}

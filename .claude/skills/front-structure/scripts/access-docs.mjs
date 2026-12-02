import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * Keeps the docs in step with the access rules of the microfrontends: each rule is a static member of one
 * `abstract final class <Name>Access`, so a doc that names `<Name>Access.<member>` must name a member that exists,
 * and a doc that names a lower camel case `<name>Rule` names a top-level rule that no longer exists.
 */
export class AccessDocs {
  static MICROFRONTENDS = 'front/microfrontends';
  static CONSTANTS = 'lib/src/shared/constants';
  static DOCS = ['docs/ARCHITECTURE.md'];
  static README = 'README.md';
  static CLASS = /abstract\s+final\s+class\s+([A-Z][A-Za-z0-9]*Access)\b/;
  static MEMBER =
    /static\s+(?:final|const)\s+AccessRule\s+([a-z][A-Za-z0-9]*)/g;
  static REFERENCE = /\b([A-Z][A-Za-z0-9]*Access)\.([a-z][A-Za-z0-9]*)\b/g;
  static TOP_LEVEL_RULE =
    /`([a-z][A-Za-z0-9]*Rule)`|\baccess:\s*([a-z][A-Za-z0-9]*Rule)\b/g;

  /**
   * @param {string} root Repository root.
   */
  constructor(root) {
    this.root = root;
  }

  /**
   * The access classes of every microfrontend and the rules each declares.
   * @returns {Map<string, Set<string>>} Class name to its member names.
   */
  declared() {
    const classes = new Map();
    for (const folder of this.microfrontends()) {
      const constants = join(folder, AccessDocs.CONSTANTS);
      if (!existsSync(constants)) continue;
      for (const file of readdirSync(constants).filter((name) =>
        name.endsWith('_access.dart'),
      )) {
        const text = readFileSync(join(constants, file), 'utf8');
        const name = AccessDocs.CLASS.exec(text)?.[1];
        if (name === undefined) continue;
        classes.set(
          name,
          new Set(
            [...text.matchAll(AccessDocs.MEMBER)].map((match) => match[1]),
          ),
        );
      }
    }
    return classes;
  }

  /**
   * The docs that describe access rules: the architecture guide and the README of every microfrontend.
   * @returns {string[]} Absolute paths of the docs that exist.
   */
  documents() {
    return [
      ...AccessDocs.DOCS.map((file) => join(this.root, file)),
      ...this.microfrontends().map((folder) => join(folder, AccessDocs.README)),
    ].filter((file) => existsSync(file));
  }

  /**
   * Every doc reference to an access rule that does not exist.
   * @returns {string[]} One `<doc>: <reference>` line per problem.
   */
  problems() {
    const classes = this.declared();
    return this.documents().flatMap((file) => {
      const text = readFileSync(file, 'utf8');
      const doc = relative(this.root, file);
      const missing = [...text.matchAll(AccessDocs.REFERENCE)]
        .filter(
          ([, name, member]) =>
            classes.has(name) && !classes.get(name).has(member),
        )
        .map(
          ([reference]) => `${doc}: ${reference} is not a declared access rule`,
        );
      const topLevel = [...text.matchAll(AccessDocs.TOP_LEVEL_RULE)].map(
        (match) =>
          `${doc}: ${match[1] ?? match[2]} names a top-level rule; use <Name>Access.<member>`,
      );
      return [...missing, ...topLevel];
    });
  }

  /**
   * The microfrontend folders.
   * @returns {string[]} Absolute paths.
   */
  microfrontends() {
    const base = join(this.root, AccessDocs.MICROFRONTENDS);
    return readdirSync(base, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => join(base, entry.name))
      .sort();
  }
}

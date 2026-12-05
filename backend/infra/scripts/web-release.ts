import { readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { TfvarsValues } from './tfvars-values.ts';

/** Cache-Control of the files of a web release in the web bucket. */
export class WebCacheControl {
  static IMMUTABLE = 'public,max-age=31536000,immutable';
  static NO_CACHE = 'no-cache';
}

/**
 * How a Flutter web build reaches the web bucket (ADR 0045). A file whose name carries a content hash is immutable;
 * every other file, among them `index.html`, `flutter_bootstrap.js`, `main.dart.js` and the deferred `.part.js` files,
 * is `no-cache`, so a browser revalidates it on every load. Source maps are never published. Nothing is deleted on
 * publish: the files of earlier releases that the new one no longer has are tagged stale, and the bucket lifecycle
 * removes them 30 days later.
 */
export class WebRelease {
  static #SOURCE_MAP = /\.map$/;
  static #CONTENT_HASH = /[.-][0-9a-f]{16,}\.[A-Za-z0-9]+$/;
  static #ENTRY_POINTS = new Set([
    'index.html',
    'flutter_bootstrap.js',
    'flutter.js',
    'flutter_service_worker.js',
    'version.json',
    'manifest.json',
  ]);

  /**
   * The files of a build folder, as bucket keys.
   * @param dir Build folder, such as front/apps/web/build/web.
   * @returns Every file under it, with `/` separators, sorted.
   */
  static filesOf(dir: string): string[] {
    return readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) =>
        relative(dir, join(entry.parentPath, entry.name)).split(sep).join('/'),
      )
      .sort();
  }

  /**
   * The Cache-Control a file is published with.
   * @param key Bucket key of the file.
   * @returns Its Cache-Control, or null for a source map, which is not published.
   */
  cacheControlOf(key: string): string | null {
    if (WebRelease.#SOURCE_MAP.test(key)) return null;
    return WebRelease.#CONTENT_HASH.test(key)
      ? WebCacheControl.IMMUTABLE
      : WebCacheControl.NO_CACHE;
  }

  /**
   * The uploads of a release, in order: immutable files, then the other files, then the entry points a browser loads
   * first, so a new entry point never names a file that is not there yet.
   * @param files Bucket keys of the build.
   * @returns The non-empty groups, each uploaded with one Cache-Control.
   */
  uploads(files: string[]): { cacheControl: string; keys: string[] }[] {
    const published = files.filter((key) => this.cacheControlOf(key) !== null);
    const isEntryPoint = (key: string): boolean =>
      WebRelease.#ENTRY_POINTS.has(key);
    return [
      {
        cacheControl: WebCacheControl.IMMUTABLE,
        keys: published.filter(
          (key) => this.cacheControlOf(key) === WebCacheControl.IMMUTABLE,
        ),
      },
      {
        cacheControl: WebCacheControl.NO_CACHE,
        keys: published.filter(
          (key) =>
            this.cacheControlOf(key) === WebCacheControl.NO_CACHE &&
            !isEntryPoint(key),
        ),
      },
      {
        cacheControl: WebCacheControl.NO_CACHE,
        keys: published.filter(isEntryPoint),
      },
    ].filter((group) => group.keys.length > 0);
  }

  /**
   * The objects of the bucket that the release does not have and that are not source maps: they are tagged stale.
   * @param files Bucket keys of the build.
   * @param keys Keys in the bucket.
   * @returns The keys to tag, sorted.
   */
  stale(files: string[], keys: string[]): string[] {
    const built = new Set(files);
    return keys
      .filter((key) => !built.has(key) && !WebRelease.#SOURCE_MAP.test(key))
      .sort();
  }

  /**
   * The source maps an earlier release left in the bucket, which are removed.
   * @param keys Keys in the bucket.
   * @returns The source map keys, sorted.
   */
  sourceMaps(keys: string[]): string[] {
    return keys.filter((key) => WebRelease.#SOURCE_MAP.test(key)).sort();
  }

  /**
   * The copy source of an object for `aws s3api copy-object`, with the key URL-encoded segment by segment.
   * @param bucket Bucket name.
   * @param key Object key.
   * @returns `<bucket>/<encoded key>`.
   */
  copySource(bucket: string, key: string): string {
    return `${bucket}/${key.split('/').map(encodeURIComponent).join('/')}`;
  }
}

/** The API base URL a web build of an environment is compiled with: that of the environment's main region. */
export class WebBuildSettings {
  #terraformRoot: string;
  #tfvars: TfvarsValues;

  /**
   * @param terraformRoot Folder with `environments/<environment>/common.tfvars`.
   * @param tfvars Reads tfvars values through Terraform.
   */
  constructor(
    terraformRoot: string,
    tfvars: TfvarsValues = new TfvarsValues(),
  ) {
    this.#terraformRoot = terraformRoot;
    this.#tfvars = tfvars;
  }

  /**
   * The `api_base_url` of the main region in the environment's `common.tfvars`, the URL its identity issues tokens for.
   * @param environment Environment name, such as dev.
   * @returns The URL, with https.
   * @throws {Error} If the main region has no https `api_base_url`.
   */
  apiBaseUrl(environment: string): string {
    const file = join(
      this.#terraformRoot,
      'environments',
      environment,
      'common.tfvars',
    );
    const { main_region: mainRegion, regions } = this.#tfvars.read<{
      main_region: string;
      regions: Record<string, { api_base_url?: unknown }> | null;
    }>(file, ['main_region', 'regions']);
    const url = regions?.[mainRegion]?.api_base_url;
    if (typeof url !== 'string' || !/^https:\/\/[^/\s]+$/.test(url)) {
      throw new Error(
        `${file} has no https api_base_url for its main region ${mainRegion}`,
      );
    }
    return url;
  }
}

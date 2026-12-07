import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { WebCacheControl, WebRelease } from '../web-release.ts';
import { CommandStubs } from './utils/command-stubs.ts';
import { ScriptRunner } from './utils/script-runner.ts';

const ACCOUNT = '111111111111';
const BUCKET = `nt-dev-web-${ACCOUNT}`;
const HASHED = 'assets/packages/ui/logo.0123456789abcdef.png';
const BUILD = [
  'index.html',
  'flutter_bootstrap.js',
  'flutter.js',
  'flutter_service_worker.js',
  'version.json',
  'manifest.json',
  'main.dart.js',
  'main.dart.js_1.part.js',
  'main.dart.js.map',
  'main.dart.js_1.part.js.map',
  'assets/AssetManifest.bin.json',
  'assets/FontManifest.json',
  'assets/fonts/MaterialIcons-Regular.otf',
  'canvaskit/canvaskit.wasm',
  'icons/Icon-192.png',
  HASHED,
];
const ENTRY_POINTS = [
  'flutter.js',
  'flutter_bootstrap.js',
  'flutter_service_worker.js',
  'index.html',
  'manifest.json',
  'version.json',
];

describe('WebRelease', () => {
  const release = new WebRelease();

  it('publishes code, entry points, manifests and unhashed assets no-cache, hashed files immutable, and no source map', () => {
    const expected = {
      'index.html': WebCacheControl.NO_CACHE,
      'flutter_bootstrap.js': WebCacheControl.NO_CACHE,
      'main.dart.js': WebCacheControl.NO_CACHE,
      'main.dart.js_1.part.js': WebCacheControl.NO_CACHE,
      'flutter_service_worker.js': WebCacheControl.NO_CACHE,
      'version.json': WebCacheControl.NO_CACHE,
      'assets/AssetManifest.bin.json': WebCacheControl.NO_CACHE,
      'assets/fonts/MaterialIcons-Regular.otf': WebCacheControl.NO_CACHE,
      'canvaskit/canvaskit.wasm': WebCacheControl.NO_CACHE,
      [HASHED]: 'public,max-age=31536000,immutable',
      'main.dart.js.map': null,
      'main.dart.js_1.part.js.map': null,
    };
    for (const [key, cacheControl] of Object.entries(expected)) {
      assert.equal(release.cacheControlOf(key), cacheControl, key);
    }
    assert.equal(WebCacheControl.NO_CACHE, 'no-cache');
  });

  it('uploads immutable files first and the entry points last, without source maps', () => {
    const groups = release.uploads(BUILD);
    assert.deepEqual(
      groups.map((group) => group.cacheControl),
      [
        WebCacheControl.IMMUTABLE,
        WebCacheControl.NO_CACHE,
        WebCacheControl.NO_CACHE,
      ],
    );
    assert.deepEqual(groups[0].keys, [HASHED]);
    assert.deepEqual([...groups[2].keys].sort(), ENTRY_POINTS);
    assert.ok(groups[1].keys.includes('main.dart.js_1.part.js'));
    assert.ok(
      groups.every((group) => group.keys.every((key) => !key.endsWith('.map'))),
    );
    assert.equal(
      groups.flatMap((group) => group.keys).length,
      BUILD.length - 2,
    );
  });

  it('tags as stale only what the release no longer has, leaving source maps to their removal', () => {
    assert.deepEqual(
      release.stale(BUILD, [
        'index.html',
        'main.dart.js_7.part.js',
        'old.map',
        'assets/old logo.png',
      ]),
      ['assets/old logo.png', 'main.dart.js_7.part.js'],
    );
    assert.deepEqual(release.sourceMaps(['a.js', 'a.js.map']), ['a.js.map']);
  });

  it('encodes the copy source segment by segment', () => {
    assert.equal(
      release.copySource(BUCKET, 'assets/old logo+1.png'),
      `${BUCKET}/assets/old%20logo%2B1.png`,
    );
  });
});

describe('publish-web.sh dry run', () => {
  let stubs: CommandStubs;
  beforeEach(() => {
    stubs = new CommandStubs();
    for (const key of BUILD) stubs.write(join('web', key), key);
  });
  afterEach(() => stubs.remove());

  const run = () =>
    stubs.run('publish-web.sh', ['dev'], {
      NAME_PREFIX: 'nt-dev',
      WEB_BUILD_DIR: join(stubs.dir, 'web'),
    });

  it('uploads each file type with its Cache-Control, entry points last, never with --delete', () => {
    stubs
      .on('aws', '^sts get-caller-identity', `${ACCOUNT}\n`)
      .on('aws', '^s3api list-objects-v2', '[]\n')
      .on('aws', '^cloudfront list-distributions', 'E123\n');

    const { status, stderr, log } = run();

    assert.equal(status, 0, stderr);
    const uploads = log.filter((line) => line.startsWith('+ aws s3 cp '));
    assert.equal(uploads.length, 3);
    assert.ok(
      uploads[0].endsWith(
        `--include ${HASHED} --cache-control public,max-age=31536000,immutable`,
      ),
      uploads[0],
    );
    assert.match(uploads[1], /--include main\.dart\.js /);
    assert.match(uploads[1], /--include main\.dart\.js_1\.part\.js /);
    assert.match(uploads[1], /--cache-control no-cache$/);
    for (const entry of ENTRY_POINTS) {
      assert.ok(uploads[2].includes(`--include ${entry} `), entry);
      assert.ok(!uploads[1].includes(`--include ${entry} `), entry);
    }
    assert.match(uploads[2], /--cache-control no-cache$/);
    for (const upload of uploads) {
      assert.match(
        upload,
        new RegExp(` s3://${BUCKET} --recursive --exclude '\\*' --include `),
      );
      assert.doesNotMatch(upload, /\.map\b/);
    }
    assert.ok(!log.some((line) => /--delete/.test(line)));
    assert.equal(
      log.at(-1),
      "+ aws cloudfront create-invalidation --distribution-id E123 --paths '/*'",
    );
  });

  it('tags what the release dropped as stale once, and removes the source maps an earlier release left', () => {
    stubs
      .on('aws', '^sts get-caller-identity', `${ACCOUNT}\n`)
      .on(
        'aws',
        '^s3api list-objects-v2',
        `${JSON.stringify(['index.html', 'main.dart.js_7.part.js', 'old.js', 'main.dart.js.map'])}\n`,
      )
      .on('aws', '^s3api get-object-tagging .*--key old\\.js ', 'stale\n')
      .on('aws', '^s3api get-object-tagging', 'None\n')
      .on('aws', '^cloudfront list-distributions', 'None\n');

    const { status, stderr, log } = run();

    assert.equal(status, 0, stderr);
    const writes = log.filter(
      (line) => line.startsWith('+ ') && !line.startsWith('+ aws s3 cp '),
    );
    assert.deepEqual(writes, [
      `+ aws s3 rm s3://${BUCKET}/main.dart.js.map`,
      `+ aws s3api copy-object --bucket ${BUCKET} --key main.dart.js_7.part.js --copy-source ${BUCKET}/main.dart.js_7.part.js --metadata-directive COPY --tagging-directive REPLACE --tagging web-release=stale`,
    ]);
  });

  it('stops before any upload when the build is missing', () => {
    stubs.on('aws', '^sts get-caller-identity', `${ACCOUNT}\n`);

    const { status, log } = stubs.run('publish-web.sh', ['dev'], {
      NAME_PREFIX: 'nt-dev',
      WEB_BUILD_DIR: join(stubs.dir, 'missing'),
    });

    assert.equal(status, 1);
    assert.deepEqual(log, []);
  });
});

describe('build-web.sh dry run', () => {
  const runner = new ScriptRunner();
  const terraformRoot = resolve(ScriptRunner.scriptsDir, '../terraform');
  const build = (
    environment: string,
    root: string = terraformRoot,
  ): ReturnType<ScriptRunner['run']> =>
    runner.run('build-web.sh', [environment], {
      TF_ROOT: root,
      HOME: process.env.HOME ?? '',
      ...(process.env.TERRAFORM_BIN === undefined
        ? {}
        : { TERRAFORM_BIN: process.env.TERRAFORM_BIN }),
    });

  it('compiles each environment against its own API, without source maps', () => {
    const urls = {
      dev: 'https://api.dev.example.com',
      staging: 'https://api.staging.example.com',
      prod: 'https://api.example.com',
    };
    for (const [environment, url] of Object.entries(urls)) {
      const { status, stderr, lines } = build(environment);
      assert.equal(status, 0, stderr);
      assert.deepEqual(lines, [
        `+ flutter build web --release --dart-define=API_BASE_URL=${url}`,
      ]);
    }
  });

  it('refuses an environment without an https API', () => {
    const root = mkdtempSync(join(tmpdir(), 'web-release-'));
    mkdirSync(join(root, 'environments', 'plain'), { recursive: true });
    writeFileSync(
      join(root, 'environments', 'plain', 'common.tfvars'),
      [
        'main_region = "us"',
        'regions = {',
        '  us = { aws_region = "us-east-1", api_base_url = "http://localhost:3000", issuer = "http://localhost:3000" }',
        '}',
      ].join('\n'),
    );

    try {
      const { status, stderr, lines } = build('plain', root);
      assert.equal(status, 1);
      assert.match(stderr, /no https api_base_url/);
      assert.deepEqual(lines, []);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

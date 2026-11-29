import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The artifacts of one commit (ADR 0043): per service, the digest of its image tagged sha-<commit> and the SHA-256
 * of its Lambda package lambda/<service>/<commit>.zip. It names no account, so the same manifest checks the dev
 * artifacts and their copies in staging and prod.
 */
export class ArtifactManifest {
  static #COMMIT = /^[0-9a-f]{7,40}$/;
  static #DIGEST = /^sha256:[0-9a-f]{64}$/;
  static #SHA256 = /^[0-9a-f]{64}$/;
  static #SERVICE = /^[a-z0-9][a-z0-9-]*$/;

  #commit;
  #services;

  /**
   * @param {{ commit: string, services: Record<string, { digest: string, sha256: string }> }} document The manifest.
   * @throws {Error} If the commit, a service name, a digest or a hash is malformed, or there is no service.
   */
  constructor(document) {
    if (!ArtifactManifest.#COMMIT.test(document?.commit ?? '')) {
      throw new Error('The manifest has no valid commit');
    }
    const services = Object.entries(document.services ?? {});
    if (services.length === 0) throw new Error('The manifest has no service');
    for (const [service, entry] of services) {
      if (
        !ArtifactManifest.#SERVICE.test(service) ||
        !ArtifactManifest.#DIGEST.test(entry?.digest ?? '') ||
        !ArtifactManifest.#SHA256.test(entry?.sha256 ?? '')
      ) {
        throw new Error(`The manifest entry of ${service} is not valid`);
      }
    }
    this.#commit = document.commit;
    this.#services = Object.fromEntries(
      services
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([service, entry]) => [
          service,
          { digest: entry.digest, sha256: entry.sha256 },
        ]),
    );
  }

  /**
   * Builds the manifest from the <service>.json files that publish-service.sh or promote-service.sh write.
   * @param {string} commit Commit of the artifacts.
   * @param {string} dir Folder with one { digest, sha256 } file per service.
   * @returns {ArtifactManifest} The manifest of every service in the folder.
   */
  static fromEntries(commit, dir) {
    const services = existsSync(dir)
      ? readdirSync(dir)
          .filter((file) => file.endsWith('.json'))
          .map((file) => [
            file.slice(0, -'.json'.length),
            JSON.parse(readFileSync(join(dir, file), 'utf8')),
          ])
      : [];
    return new ArtifactManifest({
      commit,
      services: Object.fromEntries(services),
    });
  }

  /**
   * Commit whose build produced these artifacts, which names their image tag and package key.
   * @returns {string} The commit SHA.
   */
  get commit() {
    return this.#commit;
  }

  /**
   * Services the deploy checks and plans with these artifacts.
   * @returns {string[]} Sorted service names.
   */
  services() {
    return Object.keys(this.#services);
  }

  /**
   * The artifacts of one service.
   * @param {string} service Service folder name.
   * @returns {{ digest: string, sha256: string }} Its image digest and package hash.
   * @throws {Error} If the manifest has no such service.
   */
  entry(service) {
    const entry = this.#services[service];
    if (entry === undefined) {
      throw new Error(`The manifest has no artifacts for ${service}`);
    }
    return { ...entry };
  }

  /**
   * The Terraform variables of the service stack in one account.
   * @param {string} service Service folder name.
   * @param {object} target The account: registry host (registry), repository prefix (ecrPrefix), artifacts bucket (bucket) and version of the package object (objectVersion), empty while a promotion has not copied it yet.
   * @returns {{ TF_VAR_image: string, TF_VAR_lambda_package: string }} The image pinned by digest and the package pinned by object version when there is one.
   */
  variables(service, target) {
    const entry = this.entry(service);
    return {
      TF_VAR_image: `${target.registry}/${target.ecrPrefix}/${service}@${entry.digest}`,
      TF_VAR_lambda_package: JSON.stringify({
        s3_bucket: target.bucket,
        s3_key: this.packageKey(service),
        ...(target.objectVersion === ''
          ? {}
          : { s3_object_version: target.objectVersion }),
      }),
    };
  }

  /**
   * Key of the Lambda package of a service in an artifacts bucket.
   * @param {string} service Service folder name.
   * @returns {string} lambda/<service>/<commit>.zip.
   */
  packageKey(service) {
    return `lambda/${service}/${this.#commit}.zip`;
  }

  /**
   * The JSON document.
   * @returns {{ commit: string, services: Record<string, { digest: string, sha256: string }> }} The manifest.
   */
  toJSON() {
    return { commit: this.#commit, services: this.#services };
  }
}

import { SmokeAccountGenerator } from './smoke-account.mjs';

/** Command line of SmokeAccountGenerator: prints one fresh SMOKE_ACCOUNT value for deploy-environment.sh. */
export class SmokeAccountCli {
  /**
   * Prints a new account as JSON.
   * @param {import('node:stream').Writable} out Stream that receives the JSON.
   * @returns {number} 0.
   */
  static main(out) {
    out.write(`${JSON.stringify(new SmokeAccountGenerator().generate())}\n`);
    return 0;
  }
}

process.exitCode = SmokeAccountCli.main(process.stdout);

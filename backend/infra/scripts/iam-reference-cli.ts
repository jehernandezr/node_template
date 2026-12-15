import { CliExit } from './cli-command-line.ts';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  DeployActions,
  IamReference,
  type ServiceReference,
} from './aws-actions.ts';

const USAGE =
  'Usage: iam-reference-cli.ts [recorded.json]\nRewrites backend/infra/emulator/iam-reference.json from the AWS service authorization reference, for every action of deploy-actions.json and of the recorded calls the emulator-deploy job uploads.';

/** Command line that extracts the resource types of the deploy actions from the AWS service authorization reference. */
export class IamReferenceCli {
  static ROOT = fileURLToPath(new URL('../../..', import.meta.url));

  /**
   * Downloads the reference of every IAM prefix the deploy actions use and writes the extract.
   * @param argv Arguments after the script name: at most the path of a recorded.json.
   * @param download The HTTP client.
   * @returns The exit code: 0 when written, 1 on a failure, 2 on bad arguments.
   */
  static async main(
    argv: string[],
    download: typeof fetch = fetch,
  ): Promise<number> {
    if (argv.length > 1) {
      console.error(USAGE);
      return CliExit.Usage;
    }
    const actions = [
      ...DeployActions.read(IamReferenceCli.ROOT, argv[0]).all().keys(),
    ];
    const prefixes = [
      ...new Set(actions.map((action) => action.split(':')[0])),
    ];
    const services: Record<string, ServiceReference> = {};
    for (const prefix of prefixes) {
      const response = await download(
        `${IamReference.SOURCE}/${prefix}/${prefix}.json`,
      );
      if (!response.ok) {
        console.error(`${prefix}: HTTP ${response.status}`);
        return CliExit.Failed;
      }
      services[prefix] = (await response.json()) as ServiceReference;
    }
    const reference = IamReference.extract(services, actions);
    writeFileSync(
      `${IamReferenceCli.ROOT}${IamReference.FILE}`,
      `${JSON.stringify(reference.document, null, 2)}\n`,
    );
    console.log(
      `Wrote ${Object.keys(reference.document.actions).length} actions.`,
    );
    return CliExit.Success;
  }
}

process.exitCode = await IamReferenceCli.main(process.argv.slice(2));

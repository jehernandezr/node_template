import type { JsonObject } from '../../json.type.ts';
import { WorkingSourceTree } from '../../working-source-tree.ts';
import { InMemoryFileSystem } from './in-memory-file-system.ts';

/** Exported contracts and a topology of one version, as an in-memory `backend/` tree. */
export class ContractTrees {
  private static readonly ROOT = '/backend';

  /**
   * A tree with one `contract.json` per contract and, when given, a `topology.json`.
   * @param contracts Exported contracts, each with its `service`.
   * @param topology Exported topology.
   * @returns The tree.
   */
  static of(
    contracts: readonly JsonObject[],
    topology?: JsonObject,
  ): WorkingSourceTree {
    const files: Record<string, string> = {};
    for (const contract of contracts) {
      files[
        `${ContractTrees.ROOT}/libs/contracts/${String(contract['service'])}/export/contract.json`
      ] = JSON.stringify(contract);
    }
    if (topology !== undefined) {
      files[`${ContractTrees.ROOT}/infra/terraform/topology.json`] =
        JSON.stringify(topology);
    }
    return new WorkingSourceTree(
      new InMemoryFileSystem(files),
      ContractTrees.ROOT,
    );
  }
}

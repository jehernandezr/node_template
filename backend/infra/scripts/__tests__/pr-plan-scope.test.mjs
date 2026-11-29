import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PrPlanScope } from '../pr-plan-scope.mjs';

const scope = new PrPlanScope(['tasks', 'identity', 'notifications']);
const T = 'backend/infra/terraform';

describe('PrPlanScope', () => {
  it('plans a shared stack whose code or dev values change', () => {
    assert.deepEqual(
      scope.targets([
        `${T}/stacks/data/main.tf`,
        `${T}/environments/dev/network/terraform.tfvars`,
        `${T}/environments/staging/platform/terraform.tfvars`,
      ]),
      [['network'], ['data']],
    );
  });

  it('never plans edge, whatever changes', () => {
    for (const files of [
      [`${T}/stacks/edge/main.tf`],
      [`${T}/environments/dev/edge/terraform.tfvars`],
      [`${T}/modules/cloudfront-waf/main.tf`],
      [`${T}/environments/dev/common.tfvars`],
    ]) {
      assert.ok(
        scope.targets(files).every(([stack]) => stack !== 'edge'),
        files[0],
      );
    }
  });

  it('plans the service-base of a service whose base values change', () => {
    assert.deepEqual(
      scope.targets([
        `${T}/environments/dev/services/tasks/base/terraform.tfvars`,
        `${T}/environments/dev/services/identity/terraform.tfvars`,
      ]),
      [['service-base', 'tasks']],
    );
  });

  it('plans every service-base when its code changes, and no service stack', () => {
    assert.deepEqual(scope.targets([`${T}/stacks/service-base/main.tf`]), [
      ['service-base', 'identity'],
      ['service-base', 'notifications'],
      ['service-base', 'tasks'],
    ]);
    assert.deepEqual(scope.targets([`${T}/stacks/service/main.tf`]), []);
  });

  it('plans every stack it may when a module, the common values or the topology change', () => {
    const all = [
      ['global'],
      ['network'],
      ['platform'],
      ['data'],
      ['messaging'],
      ['service-base', 'identity'],
      ['service-base', 'notifications'],
      ['service-base', 'tasks'],
    ];
    for (const file of [
      `${T}/modules/kms-key/main.tf`,
      `${T}/environments/dev/common.tfvars`,
      `${T}/topology.json`,
    ]) {
      assert.deepEqual(scope.targets([file]), all, file);
    }
  });

  it('plans nothing for a change outside the Terraform tree', () => {
    assert.deepEqual(scope.targets(['backend/apps/tasks/src/main.ts']), []);
  });
});

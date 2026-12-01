import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ScriptRunner } from './utils/script-runner.mjs';

const ROOT = resolve(ScriptRunner.scriptsDir, '../../..');
const TERRAFORM_VERSION = 'backend/infra/terraform/.terraform-version';
const runbook = readFileSync(join(ROOT, 'docs/runbooks/emulator.md'), 'utf8');
const ec2 = runbook.slice(
  runbook.indexOf('### On a small EC2'),
  runbook.indexOf('\n## ', runbook.indexOf('### On a small EC2')),
);

describe('emulator runbook', () => {
  it('installs on the EC2 the Terraform release that .terraform-version pins, for the arm64 instance', () => {
    assert.ok(existsSync(join(ROOT, TERRAFORM_VERSION)));
    assert.match(ec2, /`t4g`/);
    assert.ok(
      ec2.includes(
        `v=$(cat ${TERRAFORM_VERSION}) && curl -fsSLo /tmp/terraform.zip https://releases.hashicorp.com/terraform/$v/terraform_\${v}_linux_arm64.zip`,
      ),
    );
    assert.ok(
      ec2.includes(
        'sudo unzip -o /tmp/terraform.zip terraform -d /usr/local/bin && terraform version',
      ),
    );
  });
});

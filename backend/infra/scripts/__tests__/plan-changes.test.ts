import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PlanChanges, type TerraformPlan } from '../plan-changes.ts';

function plan(changes: Record<string, string[]>): TerraformPlan {
  return {
    resource_changes: Object.entries(changes).map(([address, actions]) => ({
      address,
      change: { actions },
    })),
  };
}

describe('PlanChanges', () => {
  it('keeps only the addresses a plan changes, sorted', () => {
    const changes = PlanChanges.fromPlan(
      plan({
        'aws_s3_bucket.b': ['update'],
        'aws_s3_bucket.a': ['no-op'],
        'data.aws_region.current': ['read'],
        'aws_iam_role.r': ['create'],
      }),
    );

    assert.deepEqual(changes.changes, [
      { address: 'aws_iam_role.r', actions: ['create'] },
      { address: 'aws_s3_bucket.b', actions: ['update'] },
    ]);
  });

  it('counts deletes and both replacement orders as destroys', () => {
    const changes = PlanChanges.fromPlan(
      plan({
        'aws_a.deleted': ['delete'],
        'aws_a.replaced': ['delete', 'create'],
        'aws_a.created_first': ['create', 'delete'],
        'aws_a.updated': ['update'],
      }),
    );

    assert.deepEqual(changes.destroyed(), [
      'aws_a.created_first',
      'aws_a.deleted',
      'aws_a.replaced',
    ]);
  });

  it('lists the destroys the preview did not list', () => {
    const preview = PlanChanges.fromPlan(plan({ 'aws_a.known': ['delete'] }));
    const deploy = PlanChanges.fromPlan(
      plan({
        'aws_a.known': ['delete'],
        'aws_a.surprise': ['delete', 'create'],
        'aws_a.new': ['create'],
      }),
    );

    assert.deepEqual(deploy.unlistedDestroys(preview), ['aws_a.surprise']);
  });

  it('accepts a plan that destroys only what its preview listed', () => {
    const preview = PlanChanges.fromPlan(
      plan({ 'aws_a.known': ['create', 'delete'] }),
    );
    const deploy = PlanChanges.fromPlan(plan({ 'aws_a.known': ['delete'] }));

    assert.deepEqual(deploy.unlistedDestroys(preview), []);
  });

  it('round-trips through its JSON document', () => {
    const changes = PlanChanges.fromPlan(plan({ 'aws_a.x': ['update'] }));

    assert.deepEqual(
      PlanChanges.fromJSON(JSON.parse(JSON.stringify(changes))).changes,
      changes.changes,
    );
  });

  it('writes a Markdown section per stack', () => {
    assert.equal(
      PlanChanges.fromPlan(plan({ 'aws_a.x': ['delete', 'create'] })).markdown(
        'network',
      ),
      '### network\n\n- `aws_a.x`: delete, create\n',
    );
    assert.equal(
      PlanChanges.fromPlan(plan({})).markdown('edge'),
      '### edge\n\nNo changes.\n',
    );
  });
});

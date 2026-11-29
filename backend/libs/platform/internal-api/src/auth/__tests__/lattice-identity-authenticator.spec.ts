import { InternalApiErrorCode } from '../../errors/internal-api-error-code.enum.js';
import { InternalHeader } from '../../transport/internal-header.enum.js';
import { LatticeIdentityAuthenticator } from '../lattice-identity-authenticator.js';
import type { SignableRequest } from '../signable-request.js';

const ACCOUNT = '123456789012';

function from(identity: string | undefined): SignableRequest {
  return {
    method: 'POST',
    path: '/internal/operations/identity.access.check.v1',
    body: { input: {} },
    headers: { [InternalHeader.LatticeIdentity]: identity },
  };
}

function assumedRole(role: string): string {
  return `Principal=arn:aws:sts::${ACCOUNT}:assumed-role/${role}/7f1c2a; PrincipalOrgID=o-abc123; SessionName=7f1c2a; Type=AWS_IAM`;
}

describe('LatticeIdentityAuthenticator', () => {
  const authenticator = new LatticeIdentityAuthenticator({
    rolePrefix: 'nt-dev',
    callers: ['tasks', 'order_history'],
  });

  it.each([
    ['the task role of a Fargate component', 'nt-dev-tasks-api-task', 'tasks'],
    ['the role of a Lambda function', 'nt-dev-tasks-consumer-events', 'tasks'],
    [
      'a service whose name has an underscore',
      'nt-dev-order-history-jobs-task',
      'order_history',
    ],
  ])('names the caller service from %s', async (_label, role, service) => {
    await expect(
      authenticator.authenticate(from(assumedRole(role))),
    ).resolves.toEqual({ service });
  });

  it.each([
    ['sts', 'sts'],
    ['iam, as the Lattice event documentation shows it', 'iam'],
  ])(
    'reads the role of an assumed-role session under %s',
    async (_label, namespace) => {
      await expect(
        authenticator.authenticate(
          from(
            `Principal=arn:aws:${namespace}::${ACCOUNT}:assumed-role/nt-dev-tasks-api-task/7f1c2a; Type=AWS_IAM`,
          ),
        ),
      ).resolves.toEqual({ service: 'tasks' });
    },
  );

  it('reads the role of an IAM role ARN with a path', async () => {
    await expect(
      authenticator.authenticate(
        from(
          `Principal=arn:aws:iam::${ACCOUNT}:role/service/nt-dev-tasks-api-task; Type=AWS_IAM`,
        ),
      ),
    ).resolves.toEqual({ service: 'tasks' });
  });

  it.each([
    [
      'a role of a service that is not a caller',
      assumedRole('nt-dev-billing-api-task'),
    ],
    ['a role of another environment', assumedRole('nt-prod-tasks-api-task')],
    [
      'a principal that is not a role',
      `Principal=arn:aws:iam::${ACCOUNT}:user/nt-dev-tasks-api-task; Type=AWS_IAM`,
    ],
    ['an identity without a principal', 'Type=AWS_IAM'],
    ['an empty identity', ''],
  ])('rejects %s as unauthenticated', async (_label, identity) => {
    await expect(
      authenticator.authenticate(from(identity)),
    ).rejects.toMatchObject({ code: InternalApiErrorCode.Unauthenticated });
  });

  it('rejects a call without the identity header as unauthenticated', async () => {
    await expect(
      authenticator.authenticate(from(undefined)),
    ).rejects.toMatchObject({ code: InternalApiErrorCode.Unauthenticated });
  });
});

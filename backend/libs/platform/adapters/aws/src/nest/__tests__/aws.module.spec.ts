import { Eventually } from '@platform/kernel/test-utils';
import { KernelModule } from '@platform/kernel/nest';
import { PublishCommand } from '@aws-sdk/client-sns';
import { GetQueueUrlCommand } from '@aws-sdk/client-sqs';
import type { DynamicModule } from '@nestjs/common';
import type { TestingModule } from '@nestjs/testing';
import { Test } from '@nestjs/testing';
import { MessagingErrorCode, topologyFromContracts } from '@platform/messaging';
import { FakeLambdaClient } from '../../__tests__/utils/doubles/fake-lambda-client.ts';
import { FakeSesClient } from '../../__tests__/utils/doubles/fake-ses-client.ts';
import { FakeSnsClient } from '../../__tests__/utils/doubles/fake-sns-client.ts';
import { FakeSqsClient } from '../../__tests__/utils/doubles/fake-sqs-client.ts';
import {
  ledgerContract,
  reportsContract,
  TaskClosed,
  tasksContract,
} from '../../__tests__/utils/samples/test-contracts.ts';
import { ElastiCacheIamAuthTokenProvider } from '../../elasticache-iam-auth-token-provider.ts';
import { RdsIamDatabaseTokenProvider } from '../../rds/rds-iam-database-token-provider.ts';
import { SnsSqsMessageBus } from '../../sns-sqs-message-bus.ts';
import { SqsLambdaHandler } from '../../sqs-lambda-handler.ts';
import { SqsPoller } from '../../sqs-poller.ts';
import { AwsModule } from '../aws.module.ts';
import { SesEmailClient } from '../../ses/ses-email-client.ts';
import {
  LAMBDA_CLIENT,
  SES_CLIENT,
  SNS_CLIENT,
  SQS_CLIENT,
} from '../aws.tokens.ts';
import { LambdaFunctionInvoker } from '../../lambda/lambda-function-invoker.ts';
import { InvokeCommand } from '@aws-sdk/client-lambda';
import { SqsConsumerModule } from '../sqs-consumer.module.ts';
import { AwsTestPlatformModule } from './utils/aws-test-platform.module.ts';

const topology = topologyFromContracts([
  tasksContract,
  reportsContract,
  ledgerContract,
]);

describe('AwsModule and SqsConsumerModule', () => {
  let fakeSns: FakeSnsClient;
  let fakeSqs: FakeSqsClient;
  let fakeSes: FakeSesClient;
  let fakeLambda: FakeLambdaClient;
  let apps: TestingModule[];

  beforeEach(() => {
    fakeSns = new FakeSnsClient();
    fakeSqs = new FakeSqsClient();
    fakeSes = new FakeSesClient();
    fakeLambda = new FakeLambdaClient();
    apps = [];
  });

  afterEach(async () => {
    for (const app of apps) {
      await app.close();
    }
  });

  async function appWith(imports: DynamicModule[]) {
    const moduleRef = await Test.createTestingModule({
      imports: [KernelModule, AwsTestPlatformModule, ...imports],
    })
      .overrideProvider(SNS_CLIENT)
      .useValue(fakeSns)
      .overrideProvider(SQS_CLIENT)
      .useValue(fakeSqs)
      .overrideProvider(SES_CLIENT)
      .useValue(fakeSes)
      .overrideProvider(LAMBDA_CLIENT)
      .useValue(fakeLambda)
      .compile();
    apps.push(moduleRef);
    await moduleRef.init();
    return moduleRef;
  }

  it('closes the SNS, SQS, SES and Lambda clients when the application closes', async () => {
    const app = await appWith([AwsModule.forRoot()]);

    await app.close();
    apps.splice(apps.indexOf(app), 1);

    expect(fakeSns.closes).toBe(1);
    expect(fakeSqs.closes).toBe(1);
    expect(fakeSes.closes).toBe(1);
    expect(fakeLambda.closes).toBe(1);
  });

  it('invokes functions through the module Lambda client', async () => {
    const app = await appWith([AwsModule.forRoot()]);

    await app
      .get(LambdaFunctionInvoker, { strict: false })
      .invoke('acme-dev-tasks-api', '{}');

    expect(fakeLambda.sentOf(InvokeCommand)).toHaveLength(1);
  });

  it('provides the SES email client over the module SES client', async () => {
    const app = await appWith([AwsModule.forRoot()]);

    await app.get(SesEmailClient, { strict: false }).send({
      from: 'noreply@example.test',
      to: 'user@example.test',
      subject: 'Subject',
      text: 'Text',
      html: '<p>Html</p>',
    });

    expect(fakeSes.sentEmails()).toHaveLength(1);
  });

  it('stops the poller before the clients are closed', async () => {
    fakeSqs.on(GetQueueUrlCommand, (input) => ({
      QueueUrl: `https://sqs.local/${input.QueueName}`,
    }));
    const app = await appWith([
      AwsModule.forRoot(),
      SqsConsumerModule.forRoot({
        topology,
        queue: 'reports-work',
        consumer: { errorDelayMs: 0 },
      }),
    ]);
    await Eventually.until(() => fakeSqs.pendingReceives === 1);

    await app.close();
    apps.splice(apps.indexOf(app), 1);

    expect(fakeSqs.pendingReceivesAtClose).toBe(0);
    expect(fakeSqs.closes).toBe(1);
  });

  it('exposes the lambda handler and the poller only when they are composed', async () => {
    const withoutConsumer = await appWith([AwsModule.forRoot()]);
    expect(() =>
      withoutConsumer.get(SqsLambdaHandler, { strict: false }),
    ).toThrow();

    const lambdaOnly = await appWith([
      AwsModule.forRoot(),
      SqsConsumerModule.forRoot({
        topology,
        queue: 'reports-work',
        poll: false,
      }),
    ]);
    expect(lambdaOnly.get(SqsLambdaHandler, { strict: false })).toBeInstanceOf(
      SqsLambdaHandler,
    );
    expect(() => lambdaOnly.get(SqsPoller, { strict: false })).toThrow();
  });

  it('publishes through the bus of AwsModule with the physical topic name', async () => {
    const app = await appWith([
      AwsModule.forRoot({ messaging: { topology, source: '/tasks' } }),
    ]);

    await app.get(SnsSqsMessageBus, { strict: false }).publish(TaskClosed, {
      taskId: 't-1',
    });

    expect(fakeSns.sentOf(PublishCommand)[0]?.input).toMatchObject({
      TopicArn: 'arn:aws:sns:us-east-1:000000000000:test-tasks-events',
    });
  });

  it('issues an ElastiCache IAM token signed with the SDK credentials', async () => {
    const app = await appWith([AwsModule.forRoot({ elastiCache: true })]);

    const token = await app
      .get(ElastiCacheIamAuthTokenProvider, { strict: false })
      .token({ userId: 'svc', cacheName: 'cache-1', serverless: true });

    expect(token).toMatch(/^cache-1\/\?/);
    expect(token).toContain(FakeSqsClient.CREDENTIALS.accessKeyId);
  });

  it('issues an RDS IAM token signed with the SDK credentials', async () => {
    const app = await appWith([AwsModule.forRoot({ rdsIam: true })]);

    const token = await app
      .get(RdsIamDatabaseTokenProvider, { strict: false })
      .token({ host: 'proxy.test', port: 5432, user: 'svc_app' });

    expect(token).toMatch(
      /^proxy\.test:5432\/\?Action=connect&DBUser=svc_app&/,
    );
    expect(token).toContain(FakeSqsClient.CREDENTIALS.accessKeyId);
  });

  it('registers no RDS signer unless asked', async () => {
    const app = await appWith([AwsModule.forRoot()]);

    expect(() =>
      app.get(RdsIamDatabaseTokenProvider, { strict: false }),
    ).toThrow();
  });

  it('refuses a queue that is not in the topology', async () => {
    await expect(
      Promise.resolve().then(() =>
        Test.createTestingModule({
          imports: [
            KernelModule,
            AwsTestPlatformModule,
            AwsModule.forRoot(),
            SqsConsumerModule.forRoot({ topology, queue: 'missing' }),
          ],
        }).compile(),
      ),
    ).rejects.toMatchObject({ code: MessagingErrorCode.UnknownQueue });
  });

  it('refuses consumer settings out of range', async () => {
    await expect(
      Promise.resolve().then(() =>
        Test.createTestingModule({
          imports: [
            KernelModule,
            AwsTestPlatformModule,
            AwsModule.forRoot(),
            SqsConsumerModule.forRoot({
              topology,
              queue: 'reports-work',
              consumer: { batchSize: 0 },
            }),
          ],
        }).compile(),
      ),
    ).rejects.toMatchObject({ code: MessagingErrorCode.InvalidOptions });
  });
});

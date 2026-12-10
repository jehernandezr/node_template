import { FixedTraceContextRestorer } from '@platform/observability/test-utils';
import { TestDispatcherParts } from '@platform/messaging/test-utils';
import { SNSClient } from '@aws-sdk/client-sns';
import { ReceiveMessageCommand, SQSClient } from '@aws-sdk/client-sqs';
import {
  SystemClock,
  SystemRandomSource,
  UuidV7IdGenerator,
} from '@platform/kernel';
import { ContainerRuntime } from '@platform/kernel/test-utils';
import {
  MessageDispatcher,
  MessagingErrorCode,
  OutboxRelay,
  PermanentMessageError,
} from '@platform/messaging';
import {
  InMemoryOutboxStore,
  InMemoryProcessedMessageStore,
} from '@platform/messaging/test-utils';
import { BackoffStrategy, RetryPolicy } from '@platform/primitives';
import {
  GenericContainer,
  type StartedTestContainer,
  Wait,
} from 'testcontainers';
import { AwsErrorTranslator } from '../aws-error-translator.ts';
import { AwsMessagingNames } from '../aws-messaging-names.ts';
import { DeadLetterAttribute } from '../dead-letter-attribute.enum.ts';
import { SnsSqsEnvelopePublisher } from '../sns-sqs-envelope-publisher.ts';
import { SnsSqsMessageBus } from '../sns-sqs-message-bus.ts';
import { SqsConsumerConfig } from '../sqs-consumer-config.ts';
import { SqsDeadLetterRedriver } from '../sqs-dead-letter-redriver.ts';
import { SqsDeliveryProcessor } from '../sqs-delivery-processor.ts';
import { SqsVisibilityExtender } from '../sqs-visibility-extender.ts';
import { SqsPoller } from '../sqs-poller.ts';
import { LocalStackProvisioner } from './utils/localstack-provisioner.ts';
import { PollUntil } from './utils/poll-until.ts';
import { RecordingLogger } from './utils/recording-logger.ts';
import {
  GenerateReport,
  LedgerPosted,
  RenderReport,
  TaskClosed,
  TaskReopened,
} from './utils/test-contracts.ts';
import { TestTopology } from './utils/test-topology.ts';

jest.setTimeout(180_000);

const IMAGE = process.env['LOCALSTACK_IMAGE'] ?? 'localstack/localstack:4';
const REGION = 'us-east-1';
const ACCOUNT = '000000000000';
const PREFIX = 'it';
const SLOW_HANDLER_MS = 1_500;
const SLOW_BATCH_RECEIVE_SECONDS = 4;
const TRACEPARENT = '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01';

const runtime = new ContainerRuntime(process.env);

runtime.describeIfAvailable('SNS and SQS over LocalStack', () => {
  let container: StartedTestContainer;
  let sns: SNSClient;
  let sqs: SQSClient;
  let names: AwsMessagingNames;
  const topology = TestTopology.topology;

  beforeAll(async () => {
    container = await new GenericContainer(IMAGE)
      .withAutoCleanup(runtime.autoCleanup())
      .withEnvironment({ SERVICES: 'sns,sqs' })
      .withExposedPorts(4566)
      .withWaitStrategy(
        Wait.forHttp('/_localstack/health', 4566).forStatusCode(200),
      )
      .withStartupTimeout(120_000)
      .start();
    const options = {
      region: REGION,
      endpoint: `http://${container.getHost()}:${container.getMappedPort(4566)}`,
      credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
    };
    sns = new SNSClient(options);
    sqs = new SQSClient(options);
    names = new AwsMessagingNames(
      {
        AWS_REGION: REGION,
        AWS_ACCOUNT_ID: ACCOUNT,
        MESSAGING_NAME_PREFIX: PREFIX,
      },
      sqs,
      new AwsErrorTranslator(),
    );
    await new LocalStackProvisioner(sns, sqs, names).provision(
      topology.toJSON(),
    );
  });

  afterAll(async () => {
    sns?.destroy();
    sqs?.destroy();
    await container?.stop();
  });

  function wire(queue: string) {
    const errors = new AwsErrorTranslator();
    const logger = new RecordingLogger();
    const queueDef = TestTopology.queue(queue);
    const publisher = new SnsSqsEnvelopePublisher(sns, sqs, names, errors);
    const bus = new SnsSqsMessageBus({
      clock: new SystemClock(),
      ids: new UuidV7IdGenerator(new SystemClock(), new SystemRandomSource()),
      topology,
      publisher,
      source: '/services/it',
      restorer: new FixedTraceContextRestorer(TRACEPARENT),
    });
    const dispatcher = new MessageDispatcher(
      {
        clock: new SystemClock(),
        consumer: queue,
        processed: new InMemoryProcessedMessageStore(),
        topology,
      },
      TestDispatcherParts.with(new SystemRandomSource()),
    );
    const processor = new SqsDeliveryProcessor(
      sqs,
      names,
      dispatcher,
      queueDef,
      new SqsDeadLetterRedriver(sqs, names, queueDef, logger, errors),
      new SqsVisibilityExtender(
        sqs,
        names,
        queueDef,
        new SystemClock(),
        logger,
        errors,
      ),
      logger,
      errors,
    );
    const poller = new SqsPoller(
      sqs,
      names,
      processor,
      queueDef,
      new SqsConsumerConfig({ waitTimeSeconds: 1 }),
      logger,
      errors,
      new SystemClock(),
    );
    return { publisher, bus, dispatcher, poller };
  }

  async function receiveRaw(queueName: string, fifo: boolean) {
    const output = await sqs.send(
      new ReceiveMessageCommand({
        QueueUrl: await names.queueUrl(names.queueName(queueName, fifo)),
        MaxNumberOfMessages: 10,
        WaitTimeSeconds: 1,
      }),
    );
    return output.Messages ?? [];
  }

  it('publishes to SNS and delivers through the body filter of the subscription', async () => {
    const { bus, dispatcher, poller } = wire('reports-work');
    const seen: { taskId: string; traceId?: string }[] = [];
    dispatcher.register(TaskClosed, (data, envelope) => {
      seen.push({ taskId: data.taskId, traceId: envelope.traceparent });
    });

    await bus.publish(TaskReopened, { taskId: 'filtered-out' });
    await bus.publish(TaskClosed, { taskId: 't-1' });

    await PollUntil.run(poller, () => seen.length > 0);
    expect(seen).toEqual([{ taskId: 't-1', traceId: TRACEPARENT }]);
    expect(await receiveRaw('reports-work', false)).toEqual([]);
  });

  it('retries with ChangeMessageVisibility and processes on a later receive', async () => {
    const { bus, dispatcher, poller } = wire('reports-work');
    let attempts = 0;
    dispatcher.register(GenerateReport, () => {
      attempts++;
      if (attempts === 1) {
        throw Object.assign(new Error('database down'), { retryable: true });
      }
    });

    await bus.send(GenerateReport, { reportId: 'r-1' });
    await PollUntil.run(poller, () => attempts >= 2);
    expect(attempts).toBe(2);
  });

  it('keeps a slow batch invisible, so no message of it is received again before its turn', async () => {
    const { bus, dispatcher, poller } = wire('reports-slow');
    const rendered: string[] = [];
    let batchStarted: () => void = () => undefined;
    const started = new Promise<void>((resolve) => {
      batchStarted = resolve;
    });
    dispatcher.register(RenderReport, async (data) => {
      batchStarted();
      await new Promise((resolve) => setTimeout(resolve, SLOW_HANDLER_MS));
      rendered.push(data.reportId);
    });
    const ids = ['s-1', 's-2', 's-3'];
    for (const reportId of ids) {
      await bus.send(RenderReport, { reportId });
    }

    const batch = poller.pollOnce();
    await started;
    const meanwhile = await sqs.send(
      new ReceiveMessageCommand({
        QueueUrl: await names.queueUrl(names.queueName('reports-slow', false)),
        MaxNumberOfMessages: 10,
        WaitTimeSeconds: SLOW_BATCH_RECEIVE_SECONDS,
      }),
    );

    expect(meanwhile.Messages ?? []).toEqual([]);
    expect(await batch).toEqual({
      received: ids.length,
      acknowledged: ids.length,
      redelivered: 0,
    });
    expect(rendered).toEqual(ids);
    expect(await receiveRaw('reports-slow', false)).toEqual([]);
  });

  it('copies a permanent failure to the DLQ with its reason and removes it from the queue', async () => {
    const { bus, dispatcher, poller } = wire('reports-work');
    let handled = 0;
    dispatcher.register(GenerateReport, () => {
      handled++;
      throw new PermanentMessageError('template missing');
    });

    await bus.send(GenerateReport, { reportId: 'r-2' });
    await PollUntil.run(poller, () => handled > 0);

    const dead = await sqs.send(
      new ReceiveMessageCommand({
        QueueUrl: await names.queueUrl(
          names.deadLetterQueueName('reports-work', false),
        ),
        MaxNumberOfMessages: 10,
        WaitTimeSeconds: 2,
        MessageAttributeNames: ['All'],
      }),
    );
    expect(dead.Messages).toHaveLength(1);
    expect(
      dead.Messages?.[0]?.MessageAttributes?.[DeadLetterAttribute.ErrorCode]
        ?.StringValue,
    ).toBe(MessagingErrorCode.PermanentError);
    expect(JSON.parse(dead.Messages?.[0]?.Body ?? '{}')).toMatchObject({
      type: GenerateReport.type,
      data: { reportId: 'r-2' },
    });
    expect(await receiveRaw('reports-work', false)).toEqual([]);
  });

  it('keeps the order of a FIFO group from topic to queue', async () => {
    const { bus, dispatcher, poller } = wire('ledger-projection');
    const amounts: number[] = [];
    dispatcher.register(LedgerPosted, (data) => {
      amounts.push(data.amount);
    });

    for (const amount of [1, 2, 3, 4]) {
      await bus.publish(
        LedgerPosted,
        { accountId: 'acc-1', amount },
        { groupId: 'acc-1' },
      );
    }
    await PollUntil.run(poller, () => amounts.length >= 4);
    expect(amounts).toEqual([1, 2, 3, 4]);
  });

  it('gives a FIFO message behind a retried one its own attempts, so it does not reach the DLQ early', async () => {
    const { bus, dispatcher, poller } = wire('ledger-projection');
    const failuresLeft = new Map([
      [10, 2],
      [20, 1],
    ]);
    const processed: number[] = [];
    dispatcher.register(LedgerPosted, (data) => {
      const left = failuresLeft.get(data.amount) ?? 0;
      if (left > 0) {
        failuresLeft.set(data.amount, left - 1);
        throw Object.assign(new Error('projection store busy'), {
          retryable: true,
        });
      }
      processed.push(data.amount);
    });

    for (const amount of [10, 20]) {
      await bus.publish(
        LedgerPosted,
        { accountId: 'acc-retry', amount },
        { groupId: 'acc-retry' },
      );
    }
    await PollUntil.run(poller, () => processed.length >= 2, 40);

    expect(processed).toEqual([10, 20]);
    const dead = await sqs.send(
      new ReceiveMessageCommand({
        QueueUrl: await names.queueUrl(
          names.deadLetterQueueName('ledger-projection', true),
        ),
        MaxNumberOfMessages: 10,
        WaitTimeSeconds: 1,
      }),
    );
    expect(dead.Messages ?? []).toEqual([]);
  });

  it('publishes outbox records through the relay', async () => {
    const { publisher, dispatcher, poller } = wire('reports-work');
    const reports: string[] = [];
    dispatcher.register(GenerateReport, (data) => {
      reports.push(data.reportId);
    });
    const store = new InMemoryOutboxStore();
    const relay = new OutboxRelay({
      clock: new SystemClock(),
      ids: new UuidV7IdGenerator(new SystemClock(), new SystemRandomSource()),
      random: new SystemRandomSource(),
      store,
      publisher,
      topology,
      retryPolicy: new RetryPolicy(5, 100, 1_000, BackoffStrategy.None),
    });
    const outbox = new SnsSqsMessageBus({
      clock: new SystemClock(),
      ids: new UuidV7IdGenerator(new SystemClock(), new SystemRandomSource()),
      topology,
      publisher: {
        publish: (envelope, _target, options) => {
          store.add(envelope, { groupId: options.groupId });
          return Promise.resolve();
        },
      },
      source: '/services/it',
      restorer: new FixedTraceContextRestorer(),
    });
    await outbox.send(GenerateReport, { reportId: 'from-outbox' });

    expect(await relay.relayOnce()).toMatchObject({ published: 1 });
    await PollUntil.run(poller, () => reports.length > 0);
    expect(reports).toEqual(['from-outbox']);
  });
});

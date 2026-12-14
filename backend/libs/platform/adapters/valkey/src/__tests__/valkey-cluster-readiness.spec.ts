import { Eventually, FixedClock } from '@platform/kernel/test-utils';
import { PlatformErrorCode } from '@contracts/platform';
import { TimerScheduler } from '@platform/primitives';
import { Cluster, type Command } from 'iovalkey';
import { ValkeyClientStatus } from '../valkey-client-status.enum.ts';
import { ValkeyClusterCommandRunner } from '../valkey-cluster-command-runner.ts';
import { ValkeyClusterReadiness } from '../valkey-cluster-readiness.ts';
import { ValkeyClusterSubscriber } from '../valkey-cluster-subscriber.ts';
import { ValkeyCommand } from '../valkey-command.enum.ts';

/** A cluster client that never connects, whose state the test sets, and that answers every command it is sent. */
class ScriptedCluster extends Cluster {
  readonly sent: string[] = [];
  private dropsNext = false;

  constructor() {
    super([{ host: '127.0.0.1', port: 1 }], {
      lazyConnect: true,
      enableOfflineQueue: false,
    });
  }

  /**
   * Moves the client to a state, and emits `ready` when it becomes ready.
   * @param status The new state.
   */
  become(status: ValkeyClientStatus): void {
    Object.assign(this, { status });
    if (status === ValkeyClientStatus.Ready) {
      this.emit('ready');
    }
  }

  /** Loses the cluster while the next command is on its way, so the client refuses it unsent, as iovalkey does. */
  dropNext(): void {
    this.dropsNext = true;
  }

  override sendCommand(command: Command): unknown {
    if (this.dropsNext) {
      this.dropsNext = false;
      this.become(ValkeyClientStatus.Reconnecting);
      command.reject(
        new Error(
          "Cluster isn't ready and enableOfflineQueue options is false",
        ),
      );
      return command.promise;
    }
    this.sent.push(command.name);
    command.resolve('OK');
    return command.promise;
  }
}

const BOUND_MS = 50;
const CLOCK = new FixedClock();
const unavailable = { code: PlatformErrorCode.DependencyUnavailable };

describe('ValkeyClusterReadiness', () => {
  it('sends a command at once while the client is ready', async () => {
    const cluster = new ScriptedCluster();
    cluster.become(ValkeyClientStatus.Ready);
    const runner = new ValkeyClusterCommandRunner(
      cluster,
      new ValkeyClusterReadiness(cluster, BOUND_MS, CLOCK),
    );

    await expect(runner.call(ValkeyCommand.Get, ['svc:a'])).resolves.toBe('OK');
    expect(cluster.sent).toEqual(['GET']);
  });

  it('holds every command sent while the client reconnects and sends them once it is ready', async () => {
    const cluster = new ScriptedCluster();
    cluster.become(ValkeyClientStatus.Reconnecting);
    const runner = new ValkeyClusterCommandRunner(
      cluster,
      new ValkeyClusterReadiness(cluster, 60_000, CLOCK),
    );

    const burst = Array.from({ length: 20 }, (_, index) =>
      runner.call(ValkeyCommand.Set, [`svc:${index}`, '1']),
    );
    await Promise.resolve();
    expect(cluster.sent).toEqual([]);
    cluster.become(ValkeyClientStatus.Ready);

    await expect(Promise.all(burst)).resolves.toHaveLength(20);
    expect(cluster.sent).toHaveLength(20);
  });

  it('refuses a command as unavailable without ever sending it when the client is not ready within the bound', async () => {
    const cluster = new ScriptedCluster();
    cluster.become(ValkeyClientStatus.Reconnecting);
    const runner = new ValkeyClusterCommandRunner(
      cluster,
      new ValkeyClusterReadiness(cluster, BOUND_MS, CLOCK),
    );

    await expect(
      runner.call(ValkeyCommand.Set, ['svc:late', '1']),
    ).rejects.toMatchObject(unavailable);
    cluster.become(ValkeyClientStatus.Ready);

    expect(cluster.sent).toEqual([]);
  });

  it('refuses a command at once when the client is closed for good', async () => {
    const cluster = new ScriptedCluster();
    cluster.become(ValkeyClientStatus.End);
    const runner = new ValkeyClusterCommandRunner(
      cluster,
      new ValkeyClusterReadiness(cluster, 60_000, CLOCK),
    );

    await expect(
      runner.call(ValkeyCommand.Get, ['svc:a']),
    ).rejects.toMatchObject(unavailable);
    expect(cluster.sent).toEqual([]);
  });

  it('sends a command again once the client is ready when the client lost the cluster while the command was on its way', async () => {
    const cluster = new ScriptedCluster();
    cluster.become(ValkeyClientStatus.Ready);
    cluster.dropNext();
    const runner = new ValkeyClusterCommandRunner(
      cluster,
      new ValkeyClusterReadiness(cluster, 60_000, CLOCK),
    );

    const sending = runner.call(ValkeyCommand.Set, ['svc:a', '1']);
    await Eventually.until(
      () => cluster.status === ValkeyClientStatus.Reconnecting,
    );
    cluster.become(ValkeyClientStatus.Ready);

    await expect(sending).resolves.toBe('OK');
    expect(cluster.sent).toEqual(['SET']);
  });

  it('passes on any other failure of the client without sending the command again', async () => {
    const cluster = new ScriptedCluster();
    cluster.become(ValkeyClientStatus.Ready);
    const failure = new Error('Connection is closed.');
    const readiness = new ValkeyClusterReadiness(cluster, 60_000, CLOCK);
    let attempts = 0;

    await expect(
      readiness.run(ValkeyCommand.Get, async () => {
        attempts += 1;
        throw failure;
      }),
    ).rejects.toBe(failure);
    expect(attempts).toBe(1);
  });

  it('refuses a command dropped on its way when the client is not ready again within the bound', async () => {
    const cluster = new ScriptedCluster();
    cluster.become(ValkeyClientStatus.Ready);
    cluster.dropNext();
    const runner = new ValkeyClusterCommandRunner(
      cluster,
      new ValkeyClusterReadiness(cluster, BOUND_MS, CLOCK),
    );

    await expect(
      runner.call(ValkeyCommand.Set, ['svc:a', '1']),
    ).rejects.toMatchObject(unavailable);
    cluster.become(ValkeyClientStatus.Ready);
    expect(cluster.sent).toEqual([]);
  });

  it('refuses unsent a command dropped on its way once one bound from the call has passed, even when the client is ready again later', async () => {
    const cluster = new ScriptedCluster();
    const clock = new FixedClock();
    cluster.become(ValkeyClientStatus.Reconnecting);
    const runner = new ValkeyClusterCommandRunner(
      cluster,
      new ValkeyClusterReadiness(cluster, 200, clock),
    );
    const after = (ms: number): Promise<void> => {
      clock.advance(ms);
      return new Promise((resolve) => {
        TimerScheduler.armDetached(ms, resolve);
      });
    };

    const calling = runner.call(ValkeyCommand.Set, ['svc:a', '1']);
    const refused = expect(calling).rejects.toMatchObject(unavailable);
    await after(120);
    cluster.dropNext();
    cluster.become(ValkeyClientStatus.Ready);
    await after(140);
    cluster.become(ValkeyClientStatus.Ready);

    await refused;
    expect(cluster.sent).toEqual([]);
  });

  it('holds a subscription while the client reconnects, and refuses it unsent when the client stays down', async () => {
    const cluster = new ScriptedCluster();
    cluster.become(ValkeyClientStatus.Reconnecting);
    const subscriber = new ValkeyClusterSubscriber(
      cluster,
      new ValkeyClusterReadiness(cluster, BOUND_MS, CLOCK),
    );

    await expect(subscriber.subscribe('svc:changes')).rejects.toMatchObject(
      unavailable,
    );
    await expect(subscriber.unsubscribe('svc:changes')).rejects.toMatchObject(
      unavailable,
    );
    expect(cluster.sent).toEqual([]);

    const subscribing = subscriber.subscribe('svc:changes');
    cluster.become(ValkeyClientStatus.Ready);
    await expect(subscribing).resolves.toBe('OK');
    expect(cluster.sent).toEqual(['subscribe']);
  });

  it('hands the messages of the cluster client to a listener until it stops hearing them', () => {
    const cluster = new ScriptedCluster();
    const subscriber = new ValkeyClusterSubscriber(
      cluster,
      new ValkeyClusterReadiness(cluster, BOUND_MS, CLOCK),
    );
    const heard: string[] = [];
    const listener = (channel: string, message: string): void => {
      heard.push(`${channel}:${message}`);
    };

    subscriber.on('message', listener);
    cluster.emit('message', 'svc:changes', 'one');
    subscriber.off('message', listener);
    cluster.emit('message', 'svc:changes', 'two');

    expect(heard).toEqual(['svc:changes:one']);
  });
});

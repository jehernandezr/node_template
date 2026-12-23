import { Permission, PlanFeature } from '@contracts/identity';
import { PlatformErrorCode, type RouteDefinition } from '@contracts/platform';
import {
  TaskStatus,
  tasksContract,
  TasksErrorCode,
  TasksRoute,
} from '@contracts/tasks';
import type { HttpTestClient } from '@platform/http/test-utils';
import {
  ContainerRuntime,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { RouteAccessMatrix } from '@platform/service/test-utils';
import { TasksTestApp } from './utils/index.ts';

const ids = new SequentialIdGenerator();

const ANA = ids.next().toString();
const ROUTES: readonly RouteDefinition[] = Object.values(tasksContract.routes);
const TENANT = TasksTestApp.TENANT_A;

interface TaskBody {
  readonly id: string;
  readonly title: string;
  readonly status: TaskStatus;
  readonly version: number;
}

interface TaskPage {
  readonly items: readonly TaskBody[];
}

/** A valid body per route, so the response depends only on access. */
const BODIES: Partial<Record<string, unknown>> = {
  [TasksRoute.CreateTask]: { title: 'Review access' },
  [TasksRoute.UpdateTask]: { title: 'Access reviewed' },
  [TasksRoute.AskAssistant]: { question: 'What is open?' },
};

new ContainerRuntime(process.env).describeIfAvailable(
  'tasks routes over HTTP',
  () => {
    jest.setTimeout(300_000);
    const app = new TasksTestApp();
    let ana: HttpTestClient;

    beforeAll(async () => {
      await app.start();
      ana = await app.clientOf({ userId: ANA, tenantId: TENANT });
    });

    afterAll(async () => {
      await app.stop();
    });

    const create = async (title: string): Promise<TaskBody> => {
      const response = await ana.post('/v1/tasks', { body: { title } });
      expect(response.status).toBe(201);
      return response.body as TaskBody;
    };

    const call = async (client: HttpTestClient, route: RouteDefinition) => {
      const task = await create(`For ${route.id}`);
      return client.send(
        route.method,
        route.path.replace('{taskId}', task.id),
        { body: BODIES[route.id] },
      );
    };

    new RouteAccessMatrix({
      routes: ROUTES,
      anonymous: () => app.anonymous(),
      memberWith: (userId, permissions) =>
        app.clientOf({
          userId,
          tenantId: TENANT,
          permissions: Object.values(Permission).filter((permission) =>
            permissions.includes(permission),
          ),
          features: [PlanFeature.AiAssistant],
        }),
      call,
    }).describe();

    it('creates, reads, lists, changes and deletes a task', async () => {
      const created = await create('Prepare the meeting');

      const read = await ana.get(`/v1/tasks/${created.id}`);
      const listed = await ana.get('/v1/tasks');
      const changed = await ana.patch(`/v1/tasks/${created.id}`, {
        body: { status: TaskStatus.Done, expectedVersion: created.version },
      });
      const deleted = await ana.delete(`/v1/tasks/${created.id}`);
      const afterDelete = await ana.get(`/v1/tasks/${created.id}`);

      expect(read.body).toMatchObject({
        id: created.id,
        title: 'Prepare the meeting',
        status: TaskStatus.Open,
      });
      expect((listed.body as TaskPage).items.map((task) => task.id)).toContain(
        created.id,
      );
      expect(changed.body).toMatchObject({
        status: TaskStatus.Done,
        version: created.version + 1,
      });
      expect(deleted.status).toBe(204);
      expect(afterDelete.status).toBe(404);
      expect(afterDelete.body).toMatchObject({
        code: TasksErrorCode.TaskNotFound,
      });
    });

    it('answers through the assistant only when the plan includes it', async () => {
      const withoutFeature = await app.clientOf({
        userId: ids.next().toString(),
        tenantId: TENANT,
        permissions: [Permission.TasksRead],
      });
      const withFeature = await app.clientOf({
        userId: ids.next().toString(),
        tenantId: TENANT,
        permissions: [Permission.TasksRead],
        features: [PlanFeature.AiAssistant],
      });
      const body = { question: 'What is open?' };

      const refused = await withoutFeature.post('/v1/assistant/answers', {
        body,
      });
      const answered = await withFeature.post('/v1/assistant/answers', {
        body,
      });

      expect(refused.status).toBe(403);
      expect(refused.body).toMatchObject({
        code: PlatformErrorCode.AccessFeatureNotIncluded,
      });
      expect(answered.status).toBe(200);
      expect(answered.body).toEqual({ answer: '', taskIds: [] });
    });

    it('finds a task by the stem of a Spanish word', async () => {
      const task = await create('Pagar las facturas pendientes');

      const found = await ana.get('/v1/tasks?q=factura%20pendiente');

      expect(found.status).toBe(200);
      expect((found.body as TaskPage).items.map((item) => item.id)).toContain(
        task.id,
      );
    });

    it('rejects with 409 a change based on an old version', async () => {
      const task = await create('Close the month');
      await ana.patch(`/v1/tasks/${task.id}`, {
        body: {
          title: 'Close the month of March',
          expectedVersion: task.version,
        },
      });

      const stale = await ana.patch(`/v1/tasks/${task.id}`, {
        body: { title: 'Other', expectedVersion: task.version },
      });

      expect(stale.status).toBe(409);
      expect(stale.body).toMatchObject({
        code: TasksErrorCode.TaskVersionConflict,
      });
    });

    it('answers 400 to a task without a title', async () => {
      const response = await ana.post('/v1/tasks', { body: { title: '' } });

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({
        code: PlatformErrorCode.ValidationInvalidInput,
      });
    });
  },
);

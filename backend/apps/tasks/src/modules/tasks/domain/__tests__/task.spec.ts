import { DurationMs } from '@platform/kernel';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { TaskField, TaskStatus, TasksErrorCode } from '@contracts/tasks';
import { Task } from '../task.ts';

const ids = new SequentialIdGenerator();
const ID = ids.next().toString();

const NOW = new FixedClock().now();
const LATER = new Date(NOW.getTime() + DurationMs.Hour);
const ANA = {
  userId: ids.next().toString(),
  homeTenantId: ids.next().toString(),
};

const aSavedTask = (version = 3): Task =>
  Task.rehydrate({
    ...Task.create({
      id: ID,
      title: 'Send the invoice',
      description: '',
      createdBy: ANA,
      now: NOW,
    }).snapshot(),
    version,
  });

describe('Task', () => {
  it('starts open, authored by its creator', () => {
    const task = Task.create({
      id: ID,
      title: 'Send the invoice',
      description: 'For March',
      createdBy: ANA,
      now: NOW,
    });

    expect(task.snapshot()).toMatchObject({
      status: TaskStatus.Open,
      createdBy: ANA,
      createdAt: NOW,
      updatedAt: NOW,
    });
  });

  describe('when it changes', () => {
    it('reports only the fields whose value changed and the status transition', () => {
      const task = aSavedTask();

      const change = task.change(
        { title: 'Send the invoice', status: TaskStatus.Done },
        undefined,
        LATER,
      );

      expect(change).toEqual({
        changedFields: [TaskField.Status],
        statusBefore: TaskStatus.Open,
        statusAfter: TaskStatus.Done,
      });
      expect(task.snapshot().updatedAt).toEqual(LATER);
    });

    it('reports nothing and keeps its state when no value differs', () => {
      const task = aSavedTask();

      const change = task.change({ title: 'Send the invoice' }, 3, LATER);

      expect(change).toBeNull();
      expect(task.snapshot().updatedAt).toEqual(NOW);
    });

    it('rejects a change based on a version that is no longer current', () => {
      const task = aSavedTask(3);

      expect(() => task.change({ title: 'Another' }, 2, LATER)).toThrow(
        expect.objectContaining({ code: TasksErrorCode.TaskVersionConflict }),
      );
    });
  });

  it('records when it was deleted', () => {
    const task = aSavedTask();

    task.delete(LATER);

    expect(task.snapshot().deletedAt).toEqual(LATER);
  });
});

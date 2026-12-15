import {
  InvocationType,
  InvokeCommand,
  type InvokeCommandInput,
  ServiceException,
  TooManyRequestsException,
} from '@aws-sdk/client-lambda';
import { FunctionReplyKind } from '@platform/internal-api';
import { FakeLambdaClient } from '../../__tests__/utils/doubles/fake-lambda-client.ts';
import { LambdaFunctionInvoker } from '../lambda-function-invoker.ts';

const FUNCTION_NAME = 'acme-dev-tasks-api';

describe('LambdaFunctionInvoker', () => {
  it('invokes the function synchronously with the payload and the abort signal', async () => {
    const client = new FakeLambdaClient();
    const controller = new AbortController();

    await new LambdaFunctionInvoker(client).invoke(
      FUNCTION_NAME,
      '{"a":1}',
      controller.signal,
    );

    const input = client.sentOf(InvokeCommand)[0]?.input as InvokeCommandInput;
    expect(input).toMatchObject({
      FunctionName: FUNCTION_NAME,
      InvocationType: InvocationType.RequestResponse,
    });
    expect(new TextDecoder().decode(input.Payload as Uint8Array)).toBe(
      '{"a":1}',
    );
    expect(client.sendOptions[0]).toEqual({ abortSignal: controller.signal });
  });

  it('returns the payload of a function that returned', async () => {
    const client = new FakeLambdaClient().on(InvokeCommand, () => ({
      StatusCode: 200,
      Payload: new TextEncoder().encode('{"outcome":{}}'),
    }));

    await expect(
      new LambdaFunctionInvoker(client).invoke(FUNCTION_NAME, '{}'),
    ).resolves.toEqual({
      kind: FunctionReplyKind.Returned,
      payload: '{"outcome":{}}',
    });
  });

  it('reports a function that failed while running', async () => {
    const client = new FakeLambdaClient().on(InvokeCommand, () => ({
      StatusCode: 200,
      FunctionError: 'Unhandled',
      Payload: new TextEncoder().encode('{"errorMessage":"boom"}'),
    }));

    await expect(
      new LambdaFunctionInvoker(client).invoke(FUNCTION_NAME, '{}'),
    ).resolves.toEqual({ kind: FunctionReplyKind.Failed, error: 'Unhandled' });
  });

  it('reports a throttled invocation as rejected', async () => {
    const client = new FakeLambdaClient().on(InvokeCommand, () => {
      throw new TooManyRequestsException({
        message: 'Rate exceeded',
        $metadata: {},
      });
    });

    await expect(
      new LambdaFunctionInvoker(client).invoke(FUNCTION_NAME, '{}'),
    ).resolves.toEqual({
      kind: FunctionReplyKind.Rejected,
      error: 'TooManyRequestsException',
    });
  });

  it('propagates any other error of the SDK', async () => {
    const error = new ServiceException({
      message: 'Internal error',
      $metadata: {},
    });
    const client = new FakeLambdaClient().on(InvokeCommand, () => {
      throw error;
    });

    await expect(
      new LambdaFunctionInvoker(client).invoke(FUNCTION_NAME, '{}'),
    ).rejects.toBe(error);
  });
});

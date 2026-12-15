import {
  InvocationType,
  InvokeCommand,
  type InvokeCommandOutput,
  type LambdaClient,
} from '@aws-sdk/client-lambda';
import {
  FunctionInvoker,
  FunctionReplyKind,
  type FunctionReply,
} from '@platform/internal-api';

/**
 * `FunctionInvoker` over AWS Lambda: a synchronous `Invoke` of the function. The client comes from
 * `AwsClientFactory.lambda()` and whoever created it closes it.
 */
export class LambdaFunctionInvoker extends FunctionInvoker {
  private static readonly REJECTIONS: ReadonlySet<string> = new Set([
    'TooManyRequestsException',
    'EC2ThrottledException',
    'ResourceNotReadyException',
    'ResourceConflictException',
    'SnapStartNotReadyException',
  ]);

  constructor(private readonly client: LambdaClient) {
    super();
  }

  /**
   * Sends `Invoke` with `InvocationType` `RequestResponse` and the payload, and aborts the request with `signal`.
   * - A response with `FunctionError` is `failed` with that error: the function ran and did not finish.
   * - Any other response is `returned` with its payload as text.
   * - An SDK error that says Lambda did not run the function (throttling, or a function not ready yet) is `rejected`
   *   with the error name.
   * Any other error propagates: the resilience registry classifies it.
   */
  override async invoke(
    functionName: string,
    payload: string,
    signal?: AbortSignal,
  ): Promise<FunctionReply> {
    let response: InvokeCommandOutput;
    try {
      response = await this.client.send(
        new InvokeCommand({
          FunctionName: functionName,
          InvocationType: InvocationType.RequestResponse,
          Payload: new TextEncoder().encode(payload),
        }),
        signal === undefined ? {} : { abortSignal: signal },
      );
    } catch (error) {
      const name = error instanceof Error ? error.name : '';
      if (LambdaFunctionInvoker.REJECTIONS.has(name)) {
        return { kind: FunctionReplyKind.Rejected, error: name };
      }
      throw error;
    }
    if (response.FunctionError !== undefined) {
      return { kind: FunctionReplyKind.Failed, error: response.FunctionError };
    }
    return {
      kind: FunctionReplyKind.Returned,
      payload: new TextDecoder().decode(response.Payload),
    };
  }
}

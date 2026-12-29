/** SDK operation that failed, for the error message. */
export enum AwsOperation {
  Publish = 'sns:Publish',
  SendMessage = 'sqs:SendMessage',
  GetQueueUrl = 'sqs:GetQueueUrl',
  ReceiveMessage = 'sqs:ReceiveMessage',
  DeleteMessage = 'sqs:DeleteMessage',
  DeleteMessageBatch = 'sqs:DeleteMessageBatch',
  ChangeMessageVisibility = 'sqs:ChangeMessageVisibility',
  ChangeMessageVisibilityBatch = 'sqs:ChangeMessageVisibilityBatch',
  ListQueues = 'sqs:ListQueues',
  GetQueueAttributes = 'sqs:GetQueueAttributes',
  StartMessageMoveTask = 'sqs:StartMessageMoveTask',
  SendEmail = 'ses:SendEmail',
  PublishSms = 'sns:Publish:sms',
}

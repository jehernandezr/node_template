/** OpenTelemetry GenAI semantic convention attributes of a model call span. */
export enum GenAiAttribute {
  OperationName = 'gen_ai.operation.name',
  ProviderName = 'gen_ai.provider.name',
  RequestModel = 'gen_ai.request.model',
  RequestMaxTokens = 'gen_ai.request.max_tokens',
  ResponseModel = 'gen_ai.response.model',
  ResponseFinishReasons = 'gen_ai.response.finish_reasons',
  InputTokens = 'gen_ai.usage.input_tokens',
  OutputTokens = 'gen_ai.usage.output_tokens',
  CacheReadTokens = 'gen_ai.usage.cache_read.input_tokens',
  CacheWriteTokens = 'gen_ai.usage.cache_creation.input_tokens',
}

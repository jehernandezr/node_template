/** Which model provider a service uses: the Claude API, or a scripted one for local runs without a key. */
export enum AiProviderKind {
  Anthropic = 'anthropic',
  Scripted = 'scripted',
}

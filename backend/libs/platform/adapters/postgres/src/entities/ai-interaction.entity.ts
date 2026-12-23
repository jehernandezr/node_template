import { AuditedEntity } from '@platform/persistence';
import { Column, Entity, Index } from 'typeorm';

/** `ai_interactions`: the model calls of the tenant, with their texts redacted, until the retention deletes them. */
@Entity({ name: 'ai_interactions' })
@Index('ai_interactions_tenant_created_idx', ['tenantId', 'createdAt'])
@Index('ai_interactions_user_idx', ['userId'])
export class AiInteractionEntity extends AuditedEntity {
  @Column({ type: 'varchar', length: 64, name: 'user_id', nullable: true })
  userId!: string | null;

  @Column({ type: 'varchar', length: 120, name: 'purpose', nullable: false })
  purpose!: string;

  @Column({ type: 'varchar', length: 100, name: 'model', nullable: false })
  model!: string;

  @Column({ type: 'text', name: 'input', nullable: false })
  input!: string;

  @Column({ type: 'text', name: 'output', nullable: false })
  output!: string;

  @Column({ type: 'text', name: 'tool_calls', array: true, nullable: false })
  toolCalls!: string[];

  @Column({ type: 'varchar', length: 20, name: 'stop_reason', nullable: false })
  stopReason!: string;

  @Column({ type: 'integer', name: 'input_tokens', nullable: false })
  inputTokens!: number;

  @Column({ type: 'integer', name: 'output_tokens', nullable: false })
  outputTokens!: number;

  @Column({ type: 'integer', name: 'cache_read_tokens', nullable: false })
  cacheReadTokens!: number;

  @Column({ type: 'integer', name: 'cache_write_tokens', nullable: false })
  cacheWriteTokens!: number;
}

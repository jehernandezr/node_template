import { TimestampColumn } from '@platform/persistence';
import { Column, Entity, PrimaryColumn } from 'typeorm';

/** `agreements`, in the catalog: the stable part of each agreement. */
@Entity({ name: 'agreements' })
export class AgreementEntity {
  @PrimaryColumn({ type: 'uuid', name: 'id' })
  id!: string;

  @Column({ type: 'varchar', length: 64, name: 'key', nullable: false })
  key!: string;

  @Column({ type: 'varchar', length: 32, name: 'type', nullable: false })
  type!: string;

  @Column({ type: 'varchar', length: 8, name: 'subject', nullable: false })
  subject!: string;

  @Column({ type: 'varchar', length: 16, name: 'requirement', nullable: false })
  requirement!: string;

  @Column({ type: 'boolean', name: 'revocable', nullable: false })
  revocable!: boolean;

  @Column({ type: 'varchar', length: 200, name: 'title', nullable: false })
  title!: string;

  @Column({ type: 'varchar', length: 32, name: 'method', nullable: false })
  method!: string;

  @TimestampColumn.required('created_at')
  createdAt!: Date;
}

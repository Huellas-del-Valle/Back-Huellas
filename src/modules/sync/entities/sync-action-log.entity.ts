import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

export enum SyncActionStatus {
  PROCESSED = 'PROCESSED',
  CONFLICT = 'CONFLICT',
}

@Entity('sync_action_logs')
@Index('idx_sync_action_logs_idempotency_key', ['idempotencyKey'], { unique: true })
@Index('idx_sync_action_logs_action_type', ['actionType'])
export class SyncActionLog {
  @ApiProperty({ example: 'd290f1ee-6c54-4b01-90e6-d701748f0851' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'idempotency_key', type: 'varchar', length: 128, unique: true })
  idempotencyKey: string;

  @Column({ name: 'action_type', type: 'varchar', length: 64 })
  actionType: string;

  @Column({ name: 'entity_type', type: 'varchar', length: 64, nullable: true })
  entityType: string | null;

  @Column({ name: 'entity_id', type: 'varchar', length: 36, nullable: true })
  entityId: string | null;

  @Column({ name: 'local_timestamp', type: 'datetime', precision: 6 })
  localTimestamp: Date;

  @Column({ type: 'varchar', length: 20 })
  status: SyncActionStatus;

  @Column({ name: 'conflict_reason', type: 'varchar', length: 255, nullable: true })
  conflictReason: string | null;

  @Column({ type: 'json' })
  payload: Record<string, unknown>;

  @Column({ name: 'user_id', type: 'varchar', length: 36, nullable: true })
  userId: string | null;

  @CreateDateColumn({ name: 'synced_at', type: 'datetime', precision: 6 })
  syncedAt: Date;
}


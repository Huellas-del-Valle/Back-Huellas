import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { CashSessionStatus } from '../enums/billing.enums';

@Entity('cash_register_sessions')
@Index('idx_cash_sessions_status', ['status'])
export class CashRegisterSession {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'opened_by_id', type: 'varchar', length: 36 })
  openedById: string;

  @Column({ name: 'closed_by_id', type: 'varchar', length: 36, nullable: true })
  closedById: string | null;

  @Column({ name: 'opening_balance', type: 'decimal', precision: 12, scale: 2 })
  openingBalance: number;

  @Column({ name: 'expected_balance', type: 'decimal', precision: 12, scale: 2, default: 0 })
  expectedBalance: number;

  @Column({ name: 'declared_balance', type: 'decimal', precision: 12, scale: 2, nullable: true })
  declaredBalance: number | null;

  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true })
  discrepancy: number | null;

  @Column({
    type: 'enum',
    enum: CashSessionStatus,
    default: CashSessionStatus.ABIERTA,
  })
  status: CashSessionStatus;

  @Column({ type: 'varchar', length: 255, nullable: true })
  notes: string | null;

  @CreateDateColumn({ name: 'opened_at', type: 'datetime', precision: 6 })
  openedAt: Date;

  @Column({ name: 'closed_at', type: 'datetime', precision: 6, nullable: true })
  closedAt: Date | null;
}

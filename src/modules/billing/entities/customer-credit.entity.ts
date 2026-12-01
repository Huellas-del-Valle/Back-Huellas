import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { CreditStatus } from '../enums/billing.enums';

@Entity('customer_credits')
@Index('idx_customer_credits_client_id', ['clientId'])
@Index('idx_customer_credits_invoice_id', ['invoiceId'])
@Index('idx_customer_credits_status', ['status'])
export class CustomerCredit {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'client_id', type: 'varchar', length: 36 })
  clientId: string;

  @Column({ name: 'invoice_id', type: 'varchar', length: 36 })
  invoiceId: string;

  @Column({ name: 'initial_amount', type: 'decimal', precision: 12, scale: 2 })
  initialAmount: number;

  @Column({ name: 'paid_amount', type: 'decimal', precision: 12, scale: 2, default: 0 })
  paidAmount: number;

  @Column({ type: 'decimal', precision: 12, scale: 2 })
  balance: number;

  @Column({
    type: 'enum',
    enum: CreditStatus,
    default: CreditStatus.PENDIENTE,
  })
  status: CreditStatus;

  @Column({ name: 'due_date', type: 'datetime', precision: 6, nullable: true })
  dueDate: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 6 })
  updatedAt: Date;
}

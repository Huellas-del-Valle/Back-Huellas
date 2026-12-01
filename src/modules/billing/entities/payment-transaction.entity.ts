import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { PaymentMethod } from '../enums/billing.enums';
import { Invoice } from './invoice.entity';

@Entity('payment_transactions')
@Index('idx_payment_tx_invoice_id', ['invoiceId'])
@Index('idx_payment_tx_credit_id', ['creditId'])
@Index('idx_payment_tx_cash_session_id', ['cashSessionId'])
export class PaymentTransaction {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'invoice_id', type: 'varchar', length: 36, nullable: true })
  invoiceId: string | null;

  @ManyToOne(() => Invoice, (invoice) => invoice.payments, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'invoice_id' })
  invoice?: Invoice | null;

  @Column({ name: 'credit_id', type: 'varchar', length: 36, nullable: true })
  creditId: string | null;

  @Column({ name: 'cash_session_id', type: 'varchar', length: 36, nullable: true })
  cashSessionId: string | null;

  @Column({ type: 'enum', enum: PaymentMethod })
  method: PaymentMethod;

  @Column({ type: 'decimal', precision: 12, scale: 2 })
  amount: number;

  @Column({ type: 'varchar', length: 100, nullable: true })
  reference: string | null;

  @Column({ name: 'recorded_by_id', type: 'varchar', length: 36, nullable: true })
  recordedById: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 })
  createdAt: Date;
}

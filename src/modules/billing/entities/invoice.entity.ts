import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../../users/entities/user.entity';
import { Client } from '../../clients/entities/client.entity';
import { InvoiceStatus } from '../enums/billing.enums';
import { InvoiceItem } from './invoice-item.entity';
import { PaymentTransaction } from './payment-transaction.entity';

@Entity('invoices')
@Index('idx_invoices_number', ['invoiceNumber'], { unique: true })
@Index('idx_invoices_client_id', ['clientId'])
export class Invoice {
  @ApiProperty({ example: 'uuid-v4-inv' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'FAC-2026-0001' })
  @Column({ name: 'invoice_number', type: 'varchar', length: 30, unique: true })
  invoiceNumber: string;

  @Column({ name: 'client_id', type: 'varchar', length: 36 })
  clientId: string;

  @ManyToOne(() => Client, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'client_id' })
  client: Client;

  @Column({ name: 'issued_by_id', type: 'varchar', length: 36, nullable: true })
  issuedById: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'issued_by_id' })
  issuedBy?: User | null;

  @Column({ name: 'cash_session_id', type: 'varchar', length: 36, nullable: true })
  cashSessionId: string | null;

  @ApiProperty({ example: 90000 })
  @Column({ type: 'decimal', precision: 12, scale: 2 })
  total: number;

  @Column({ name: 'paid_amount', type: 'decimal', precision: 12, scale: 2, default: 0 })
  paidAmount: number;

  @Column({ name: 'credit_amount', type: 'decimal', precision: 12, scale: 2, default: 0 })
  creditAmount: number;

  @ApiProperty({ enum: InvoiceStatus, example: InvoiceStatus.PAGADA })
  @Column({ type: 'enum', enum: InvoiceStatus, default: InvoiceStatus.PAGADA })
  status: InvoiceStatus;

  @OneToMany(() => InvoiceItem, (item) => item.invoice, { cascade: true })
  items: InvoiceItem[];

  @OneToMany(() => PaymentTransaction, (payment) => payment.invoice)
  payments: PaymentTransaction[];

  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 6 })
  updatedAt: Date;
}

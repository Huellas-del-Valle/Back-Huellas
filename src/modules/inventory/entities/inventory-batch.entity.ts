import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Product } from '../../billing/entities/product.entity';

@Entity('inventory_batches')
@Index('idx_inventory_batches_expiration_date', ['expirationDate'])
@Index('idx_inventory_batches_product_id', ['productId'])
export class InventoryBatch {
  @ApiProperty({ example: 'uuid-v4-batch' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'product_id', type: 'varchar', length: 36 })
  productId: string;

  @ManyToOne(() => Product, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @ApiProperty({ example: 'LOTE-123' })
  @Column({ name: 'batch_number', type: 'varchar', length: 100 })
  batchNumber: string;

  @ApiProperty({ example: 20 })
  @Column({ type: 'int', default: 0 })
  quantity: number;

  @ApiProperty({ example: '2026-11-15' })
  @Column({ name: 'expiration_date', type: 'date' })
  expirationDate: Date | string;

  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 6 })
  updatedAt: Date;
}

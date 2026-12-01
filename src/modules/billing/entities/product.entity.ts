import { ApiProperty } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('products')
@Index('idx_products_sku', ['sku'], { unique: true })
export class Product {
  @ApiProperty({ example: 'uuid-v4-prod' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: 'VAC-RAB-001' })
  @Column({ type: 'varchar', length: 64, unique: true })
  sku: string;

  @ApiProperty({ example: 'Vacuna Antirrábica Canina' })
  @Column({ type: 'varchar', length: 150 })
  name: string;

  @ApiProperty({ example: 45000 })
  @Column({ name: 'unit_price', type: 'decimal', precision: 12, scale: 2 })
  unitPrice: number;

  @ApiProperty({ example: 25 })
  @Column({ type: 'int', default: 0 })
  stock: number;

  @ApiProperty({ example: 5 })
  @Column({ name: 'min_stock', type: 'int', default: 0 })
  minStock: number;

  @ApiProperty({ example: true })
  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 6 })
  updatedAt: Date;
}

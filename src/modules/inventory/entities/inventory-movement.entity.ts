import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Product } from '../../billing/entities/product.entity';
import { InventoryMovementType } from '../enums/inventory-movement-type.enum';
import { Supplier } from './supplier.entity';

@Entity('inventory_movements')
@Index('idx_inventory_movements_product_id', ['productId'])
@Index('idx_inventory_movements_type', ['type'])
@Index('idx_inventory_movements_created_at', ['createdAt'])
export class InventoryMovement {
  @ApiProperty({ example: 'uuid-v4-movement' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'product_id', type: 'varchar', length: 36 })
  productId: string;

  @ManyToOne(() => Product, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @Column({ name: 'supplier_id', type: 'varchar', length: 36, nullable: true })
  supplierId: string | null;

  @ManyToOne(() => Supplier, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'supplier_id' })
  supplier?: Supplier | null;

  @ApiProperty({ enum: InventoryMovementType, example: InventoryMovementType.ENTRADA })
  @Column({ type: 'enum', enum: InventoryMovementType })
  type: InventoryMovementType;

  @ApiProperty({ example: 50 })
  @Column({ type: 'int' })
  quantity: number;

  @ApiProperty({ example: 80 })
  @Column({ name: 'resulting_stock', type: 'int' })
  resultingStock: number;

  @ApiProperty({ example: 'Compra según factura proveedor' })
  @Column({ type: 'varchar', length: 255 })
  reason: string;

  @ApiPropertyOptional({ example: 'LOTE-552', nullable: true })
  @Column({ name: 'batch_number', type: 'varchar', length: 100, nullable: true })
  batchNumber: string | null;

  @Column({ name: 'registered_by_id', type: 'varchar', length: 36, nullable: true })
  registeredById: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 })
  createdAt: Date;
}

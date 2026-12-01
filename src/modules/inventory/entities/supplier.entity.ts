import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('suppliers')
@Index('idx_suppliers_tax_id', ['taxId'], { unique: true })
@Index('idx_suppliers_name', ['name'])
export class Supplier {
  @ApiProperty({ example: 'uuid-v4-supplier' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ example: '900123456-1' })
  @Column({ name: 'tax_id', type: 'varchar', length: 50, unique: true })
  taxId: string;

  @ApiProperty({ example: 'Distribuidora Veterinaria del Valle S.A.S.' })
  @Column({ type: 'varchar', length: 150 })
  name: string;

  @ApiPropertyOptional({ example: 'Carlos Gómez' })
  @Column({ name: 'contact_name', type: 'varchar', length: 120, nullable: true })
  contactName: string | null;

  @ApiProperty({ example: '3001234567' })
  @Column({ type: 'varchar', length: 30 })
  phone: string;

  @ApiPropertyOptional({ example: 'ventas@distvet.com' })
  @Column({ type: 'varchar', length: 255, nullable: true })
  email: string | null;

  @ApiPropertyOptional({ example: 'Calle 10 # 20-30, Cali' })
  @Column({ type: 'varchar', length: 255, nullable: true })
  address: string | null;

  @ApiProperty({ example: true })
  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 6 })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 6 })
  updatedAt: Date;
}

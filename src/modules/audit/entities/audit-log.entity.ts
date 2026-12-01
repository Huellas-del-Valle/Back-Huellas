import { ForbiddenException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  BeforeRemove,
  BeforeSoftRemove,
  BeforeUpdate,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('audit_logs')
@Index('idx_audit_logs_user_id', ['userId'])
@Index('idx_audit_logs_action', ['action'])
@Index('idx_audit_logs_created_at', ['createdAt'])
export class AuditLog {
  @ApiProperty({ example: 'd290f1ee-6c54-4b01-90e6-d701748f0851' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiPropertyOptional({
    example: '550e8400-e29b-41d4-a716-446655440000',
    nullable: true,
    description: 'ID del usuario autenticado que ejecutó la operación',
  })
  @Column({ name: 'user_id', type: 'varchar', length: 36, nullable: true, update: false })
  userId: string | null;

  @ApiProperty({ example: 'POST', description: 'Método HTTP o acción ejecutada' })
  @Column({ type: 'varchar', length: 20, update: false })
  action: string;

  @ApiProperty({ example: '/api/v1/clients', description: 'Endpoint invocado' })
  @Column({ type: 'varchar', length: 255, update: false })
  endpoint: string;

  @ApiPropertyOptional({
    description: 'Payload de la petición (sanitizado)',
    nullable: true,
  })
  @Column({ name: 'request_payload', type: 'json', nullable: true, update: false })
  requestPayload: Record<string, unknown> | null;

  @ApiPropertyOptional({
    example: '127.0.0.1',
    nullable: true,
    description: 'Dirección IP de origen',
  })
  @Column({ name: 'ip_address', type: 'varchar', length: 45, nullable: true, update: false })
  ipAddress: string | null;

  @ApiProperty({ description: 'Fecha y hora exacta de registro (Inmutable)' })
  @CreateDateColumn({
    name: 'created_at',
    type: 'datetime',
    precision: 6,
    update: false,
  })
  createdAt: Date;

  @BeforeUpdate()
  preventUpdate(): void {
    throw new ForbiddenException(
      'Violación de integridad (RNF-15): Los registros de auditoría son inmutables y no pueden ser modificados.',
    );
  }

  @BeforeRemove()
  @BeforeSoftRemove()
  preventDelete(): void {
    throw new ForbiddenException(
      'Violación de integridad (RNF-15): Los registros de auditoría no pueden ser eliminados.',
    );
  }
}


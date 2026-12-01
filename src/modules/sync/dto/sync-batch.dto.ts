import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

export class PendingActionDto {
  @ApiProperty({
    example: 'CREATE_CONSULTATION',
    description: 'Tipo de acción ejecutada offline (ej. CREATE_CONSULTATION, UPDATE_APPOINTMENT_STATUS)',
  })
  @IsString()
  @IsNotEmpty()
  actionType: string;

  @ApiProperty({
    example: '2026-10-21T18:00:00Z',
    description: 'Marca de tiempo local en la que se registró la acción offline (ISO-8601)',
  })
  @IsDateString()
  localTimestamp: string;

  @ApiProperty({
    example: {
      petId: 'uuid-v4-pet',
      diagnosis: 'Diagnóstico de contingencia',
      treatment: 'Tratamiento de soporte',
    },
    description: 'Datos asociados a la operación offline',
  })
  @IsObject()
  payload: Record<string, unknown>;

  @ApiPropertyOptional({
    example: 'offline-act-001',
    description: 'Clave opcional de idempotencia generada por el cliente',
  })
  @IsOptional()
  @IsString()
  idempotencyKey?: string;
}

export class SyncBatchDto {
  @ApiProperty({
    type: [PendingActionDto],
    description: 'Lote de acciones pendientes registradas durante contingencia offline',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PendingActionDto)
  pendingActions: PendingActionDto[];
}


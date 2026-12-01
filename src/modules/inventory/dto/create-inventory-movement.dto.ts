import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { InventoryMovementType } from '../enums/inventory-movement-type.enum';

export class CreateInventoryMovementDto {
  @ApiProperty({ example: 'uuid-v4-prod' })
  @IsUUID()
  productId: string;

  @ApiPropertyOptional({ example: 'uuid-v4-supplier' })
  @IsOptional()
  @IsUUID()
  supplierId?: string;

  @ApiProperty({
    enum: InventoryMovementType,
    example: InventoryMovementType.ENTRADA,
  })
  @IsEnum(InventoryMovementType)
  type: InventoryMovementType;

  @ApiProperty({ example: 50, minimum: 1 })
  @IsInt()
  @Min(1)
  quantity: number;

  @ApiProperty({ example: 'Compra según factura proveedor' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  reason: string;

  @ApiPropertyOptional({ example: 'LOTE-552' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  batchNumber?: string;

  @ApiPropertyOptional({ example: '2027-05-30' })
  @IsOptional()
  @IsDateString()
  expirationDate?: string;
}

export class MovementActorDto {
  @ApiProperty({ example: 'uuid-v4-user' })
  id: string;

  @ApiProperty({ example: 'user ejemplo' })
  fullName: string;
}

export class InventoryMovementResponseDto {
  @ApiProperty({ example: 'uuid-v4-movement' })
  id: string;

  @ApiProperty({ example: 'uuid-v4-prod' })
  productId: string;

  @ApiProperty({
    enum: InventoryMovementType,
    example: InventoryMovementType.ENTRADA,
  })
  type: InventoryMovementType;

  @ApiProperty({ example: 50 })
  quantity: number;

  @ApiProperty({ example: 80 })
  resultingStock: number;

  @ApiPropertyOptional({ type: MovementActorDto, nullable: true })
  registeredBy: MovementActorDto | null;

  @ApiProperty({ example: '2026-10-21T11:30:00.000Z' })
  createdAt: string;
}

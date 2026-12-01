import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class InventoryAlertsQueryDto {
  @ApiPropertyOptional({
    example: 30,
    default: 30,
    minimum: 1,
    maximum: 365,
    description: 'Ventana de días para alertar lotes próximos a vencer',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  daysThreshold?: number = 30;
}

export class InventoryAlertsSummaryDto {
  @ApiProperty({ example: 2 })
  totalLowStock: number;

  @ApiProperty({ example: 1 })
  totalNearExpiration: number;
}

export class LowStockProductDto {
  @ApiProperty({ example: 'uuid-v4-prod1' })
  productId: string;

  @ApiProperty({ example: 'Medicamento ejemplo A' })
  name: string;

  @ApiProperty({ example: 3 })
  currentStock: number;

  @ApiProperty({ example: 10 })
  minStock: number;
}

export class NearExpirationBatchDto {
  @ApiProperty({ example: 'uuid-v4-prod2' })
  productId: string;

  @ApiProperty({ example: 'Vacuna ejemplo B' })
  name: string;

  @ApiProperty({ example: 'LOTE-123' })
  batchNumber: string;

  @ApiProperty({ example: '2026-11-15' })
  expirationDate: string;

  @ApiProperty({ example: 26 })
  daysLeft: number;
}

export class InventoryAlertsDto {
  @ApiProperty({ type: InventoryAlertsSummaryDto })
  summary: InventoryAlertsSummaryDto;

  @ApiProperty({ type: [LowStockProductDto] })
  lowStock: LowStockProductDto[];

  @ApiProperty({ type: [NearExpirationBatchDto] })
  nearExpiration: NearExpirationBatchDto[];
}

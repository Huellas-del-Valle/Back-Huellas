import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';
import { CashSessionStatus } from '../enums/billing.enums';

export class OpenCashRegisterDto {
  @ApiProperty({ example: 200000, minimum: 0 })
  @IsNumber()
  @Min(0)
  openingBalance: number;

  @ApiPropertyOptional({ example: 'Apertura turno mañana' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  notes?: string;
}

export class CloseCashRegisterDto {
  @ApiPropertyOptional({ description: 'ID de sesión de caja a cerrar (si se omite, cierra la sesión abierta actual)' })
  @IsOptional()
  @IsUUID()
  sessionId?: string;

  @ApiProperty({ example: 290000, minimum: 0 })
  @IsNumber()
  @Min(0)
  declaredBalance: number;

  @ApiPropertyOptional({ example: 'Cierre sin novedades' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  notes?: string;
}

export class CashSessionResponseDto {
  @ApiProperty({ example: 'uuid-v4-session' })
  sessionId: string;

  @ApiProperty({ enum: CashSessionStatus })
  status: CashSessionStatus;

  @ApiProperty({ example: 200000 })
  openingBalance: number;

  @ApiProperty({ example: 290000 })
  expectedBalance: number;

  @ApiPropertyOptional({ example: 290000, nullable: true })
  declaredBalance: number | null;

  @ApiPropertyOptional({ example: 0, nullable: true })
  discrepancy: number | null;

  @ApiProperty({ example: '2026-10-21T08:00:00.000Z' })
  openedAt: string;

  @ApiPropertyOptional({ example: '2026-10-21T18:00:00.000Z', nullable: true })
  closedAt: string | null;
}

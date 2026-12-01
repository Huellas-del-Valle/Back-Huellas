import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { InvoiceStatus } from '../enums/billing.enums';

export class IssuedByDto {
  @ApiProperty({ example: 'uuid-v4-user' })
  id: string;

  @ApiProperty({ example: 'user ejemplo' })
  fullName: string;
}

export class InvoiceResponseDto {
  @ApiProperty({ example: 'uuid-v4-inv' })
  invoiceId: string;

  @ApiProperty({ example: 'FAC-2026-0001' })
  invoiceNumber: string;

  @ApiProperty({ example: 90000 })
  total: number;

  @ApiProperty({ enum: InvoiceStatus, example: InvoiceStatus.PAGADA })
  status: InvoiceStatus;

  @ApiPropertyOptional({ type: IssuedByDto, nullable: true })
  issuedBy: IssuedByDto | null;

  @ApiProperty({ example: '2026-10-21T12:00:00.000Z' })
  createdAt: string;
}

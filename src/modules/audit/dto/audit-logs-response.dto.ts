import { ApiProperty } from '@nestjs/swagger';
import { AuditLog } from '../entities/audit-log.entity';

export class AuditLogsMetaDto {
  @ApiProperty({ example: 42 })
  total: number;

  @ApiProperty({ example: 1 })
  page: number;

  @ApiProperty({ example: 20 })
  limit: number;

  @ApiProperty({ example: 3 })
  totalPages: number;
}

export class PaginatedAuditLogsResponseDto {
  @ApiProperty({ type: [AuditLog] })
  data: AuditLog[];

  @ApiProperty({ type: AuditLogsMetaDto })
  meta: AuditLogsMetaDto;
}


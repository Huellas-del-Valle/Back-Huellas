import { ApiProperty } from '@nestjs/swagger';

export class SyncBatchResponseDto {
  @ApiProperty({ example: 1 })
  processedCount: number;

  @ApiProperty({ example: 0 })
  conflictsCount: number;

  @ApiProperty({ example: 'COMPLETED' })
  status: 'COMPLETED' | 'COMPLETED_WITH_CONFLICTS';

  @ApiProperty({ example: '2026-10-21T18:05:00Z' })
  syncedAt: string;
}


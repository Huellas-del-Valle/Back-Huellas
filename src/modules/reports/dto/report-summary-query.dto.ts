import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsOptional } from 'class-validator';

export enum ReportExportFormat {
  CSV = 'csv',
  JSON = 'json',
}

export class ReportSummaryQueryDto {
  @ApiPropertyOptional({
    example: '2026-10-01',
    description: 'Fecha inicial del rango (YYYY-MM-DD o ISO-8601)',
  })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({
    example: '2026-10-31',
    description: 'Fecha final del rango (YYYY-MM-DD o ISO-8601)',
  })
  @IsOptional()
  @IsDateString()
  to?: string;
}

export class ReportExportQueryDto extends ReportSummaryQueryDto {
  @ApiPropertyOptional({
    enum: ReportExportFormat,
    default: ReportExportFormat.CSV,
    description: 'Formato de exportación (csv o json)',
  })
  @IsOptional()
  @IsEnum(ReportExportFormat)
  format?: ReportExportFormat = ReportExportFormat.CSV;
}


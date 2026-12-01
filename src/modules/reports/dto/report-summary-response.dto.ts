import { ApiProperty } from '@nestjs/swagger';

export class ReportPeriodDto {
  @ApiProperty({ example: '2026-10-01T00:00:00.000Z' })
  from: string;

  @ApiProperty({ example: '2026-10-31T23:59:59.999Z' })
  to: string;
}

export class AppointmentsMetricsDto {
  @ApiProperty({ example: 120 })
  total: number;

  @ApiProperty({ example: 85 })
  attended: number;

  @ApiProperty({ example: 15 })
  pending: number;

  @ApiProperty({ example: 10 })
  confirmed: number;

  @ApiProperty({ example: 7 })
  cancelled: number;

  @ApiProperty({ example: 3 })
  noShow: number;

  @ApiProperty({ example: 70.83 })
  attendanceRate: number;
}

export class PatientsMetricsDto {
  @ApiProperty({ example: 64 })
  uniquePatientsAttended: number;

  @ApiProperty({ example: 92 })
  consultationsCount: number;

  @ApiProperty({ example: 38 })
  vaccinationsApplied: number;

  @ApiProperty({ example: 18 })
  newPetsRegistered: number;

  @ApiProperty({ example: 14 })
  newClientsRegistered: number;
}

export class FinancialMetricsDto {
  @ApiProperty({ example: 0 })
  totalRevenue: number;

  @ApiProperty({ example: 0 })
  cashBalance: number;

  @ApiProperty({ example: 0 })
  creditPortfolioBalance: number;

  @ApiProperty({ example: 0 })
  overdueCreditsCount: number;
}

export class InventoryMetricsDto {
  @ApiProperty({ example: 0 })
  totalItems: number;

  @ApiProperty({ example: 0 })
  totalUnitsInStock: number;

  @ApiProperty({ example: 0 })
  inventoryValuation: number;

  @ApiProperty({ example: 0 })
  lowStockItemsCount: number;
}

export class ReportSummaryResponseDto {
  @ApiProperty({ type: ReportPeriodDto })
  period: ReportPeriodDto;

  @ApiProperty({ type: AppointmentsMetricsDto })
  appointments: AppointmentsMetricsDto;

  @ApiProperty({ type: PatientsMetricsDto })
  patients: PatientsMetricsDto;

  @ApiProperty({ type: FinancialMetricsDto })
  financial: FinancialMetricsDto;

  @ApiProperty({ type: InventoryMetricsDto })
  inventory: InventoryMetricsDto;

  @ApiProperty({ example: '2026-11-01T12:00:00.000Z' })
  generatedAt: string;

  @ApiProperty({ example: 18 })
  executionTimeMs: number;
}


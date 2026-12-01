import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Appointment } from '../appointments/entities/appointment.entity';
import { AppointmentStatus } from '../appointments/enums/appointment-status.enum';
import { Client } from '../clients/entities/client.entity';
import { Pet } from '../pets/entities/pet.entity';
import { VaccinationRecord } from '../vaccinations/entities/vaccination-record.entity';
import { ReportSummaryQueryDto } from './dto/report-summary-query.dto';
import {
  AppointmentsMetricsDto,
  FinancialMetricsDto,
  InventoryMetricsDto,
  PatientsMetricsDto,
  ReportSummaryResponseDto,
} from './dto/report-summary-response.dto';

interface StatusCountRow {
  status: AppointmentStatus;
  count: string | number;
}

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(Appointment)
    private readonly appointmentRepository: Repository<Appointment>,
    @InjectRepository(Pet)
    private readonly petRepository: Repository<Pet>,
    @InjectRepository(Client)
    private readonly clientRepository: Repository<Client>,
    @InjectRepository(VaccinationRecord)
    private readonly vaccinationRepository: Repository<VaccinationRecord>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async getSummary(query: ReportSummaryQueryDto): Promise<ReportSummaryResponseDto> {
    const startTime = Date.now();
    const { fromDate, toDate } = this.resolveDateRange(query.from, query.to);

    const existingTables = await this.getExistingTables([
      'records',
      'invoices',
      'payments',
      'payment_transactions',
      'cash_movements',
      'cash_register_sessions',
      'inventory_items',
      'products',
      'credits',
      'customer_credits',
    ]);

    const [appointments, patients, financial, inventory] = await Promise.all([
      this.aggregateAppointments(fromDate, toDate),
      this.aggregatePatients(fromDate, toDate, existingTables.has('records')),
      this.aggregateFinancial(fromDate, toDate, existingTables),
      this.aggregateInventory(existingTables),
    ]);

    return {
      period: {
        from: fromDate.toISOString(),
        to: toDate.toISOString(),
      },
      appointments,
      patients,
      financial,
      inventory,
      generatedAt: new Date().toISOString(),
      executionTimeMs: Date.now() - startTime,
    };
  }

  async exportSummaryCsv(query: ReportSummaryQueryDto): Promise<string> {
    const summary = await this.getSummary(query);
    const rows: Array<[string, string | number]> = [
      ['period_from', summary.period.from],
      ['period_to', summary.period.to],
      ['appointments_total', summary.appointments.total],
      ['appointments_attended', summary.appointments.attended],
      ['appointments_pending', summary.appointments.pending],
      ['appointments_confirmed', summary.appointments.confirmed],
      ['appointments_cancelled', summary.appointments.cancelled],
      ['appointments_no_show', summary.appointments.noShow],
      ['appointments_attendance_rate_pct', summary.appointments.attendanceRate],
      ['patients_unique_attended', summary.patients.uniquePatientsAttended],
      ['patients_consultations_count', summary.patients.consultationsCount],
      ['patients_vaccinations_applied', summary.patients.vaccinationsApplied],
      ['patients_new_pets', summary.patients.newPetsRegistered],
      ['patients_new_clients', summary.patients.newClientsRegistered],
      ['financial_total_revenue', summary.financial.totalRevenue],
      ['financial_cash_balance', summary.financial.cashBalance],
      ['financial_credit_portfolio_balance', summary.financial.creditPortfolioBalance],
      ['financial_overdue_credits_count', summary.financial.overdueCreditsCount],
      ['inventory_total_items', summary.inventory.totalItems],
      ['inventory_total_units', summary.inventory.totalUnitsInStock],
      ['inventory_valuation', summary.inventory.inventoryValuation],
      ['inventory_low_stock_items', summary.inventory.lowStockItemsCount],
      ['generated_at', summary.generatedAt],
      ['execution_time_ms', summary.executionTimeMs],
    ];

    const header = 'metric,value';
    const body = rows.map(([metric, value]) => `${metric},"${String(value).replace(/"/g, '""')}"`);
    return [header, ...body].join('\n');
  }

  private resolveDateRange(from?: string, to?: string): { fromDate: Date; toDate: Date } {
    const now = new Date();
    const defaultFrom = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));
    const defaultTo = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999),
    );

    const fromDate = from ? new Date(from) : defaultFrom;
    const toDate = to ? new Date(to) : defaultTo;

    if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) {
      toDate.setUTCHours(23, 59, 59, 999);
    }

    if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
      throw new BadRequestException('Formato de fecha inválido en los parámetros from/to.');
    }

    if (fromDate > toDate) {
      throw new BadRequestException('La fecha inicial (from) no puede ser posterior a la fecha final (to).');
    }

    return { fromDate, toDate };
  }

  private async getExistingTables(tableNames: string[]): Promise<Set<string>> {
    try {
      const rows = (await this.dataSource
        .createQueryBuilder()
        .select('table_name', 'tableName')
        .from('information_schema.tables', 't')
        .where('t.table_schema = DATABASE()')
        .andWhere('t.table_name IN (:...tableNames)', { tableNames })
        .getRawMany<{ tableName: string }>()) as Array<{ tableName: string }>;

      return new Set(rows.map((r) => r.tableName));
    } catch {
      return new Set<string>();
    }
  }

  private async aggregateAppointments(from: Date, to: Date): Promise<AppointmentsMetricsDto> {
    const rows = await this.appointmentRepository
      .createQueryBuilder('a')
      .select('a.status', 'status')
      .addSelect('COUNT(a.id)', 'count')
      .where('a.startDateTime BETWEEN :from AND :to', { from, to })
      .groupBy('a.status')
      .getRawMany<StatusCountRow>();

    const counts: Record<AppointmentStatus, number> = {
      [AppointmentStatus.PENDIENTE]: 0,
      [AppointmentStatus.CONFIRMADA]: 0,
      [AppointmentStatus.ATENDIDA]: 0,
      [AppointmentStatus.CANCELADA]: 0,
      [AppointmentStatus.NO_ASISTIDA]: 0,
    };

    for (const row of rows) {
      if (row.status in counts) {
        counts[row.status] = Number(row.count) || 0;
      }
    }

    const total = Object.values(counts).reduce((acc, val) => acc + val, 0);
    const attended = counts[AppointmentStatus.ATENDIDA];
    const attendanceRate = total > 0 ? Number(((attended / total) * 100).toFixed(2)) : 0;

    return {
      total,
      attended,
      pending: counts[AppointmentStatus.PENDIENTE],
      confirmed: counts[AppointmentStatus.CONFIRMADA],
      cancelled: counts[AppointmentStatus.CANCELADA],
      noShow: counts[AppointmentStatus.NO_ASISTIDA],
      attendanceRate,
    };
  }

  private async aggregatePatients(
    from: Date,
    to: Date,
    hasRecordsTable: boolean,
  ): Promise<PatientsMetricsDto> {
    const [uniqueAttendedRow, vaccinationsRow, newPetsRow, newClientsRow, recordsRow] =
      await Promise.all([
        this.appointmentRepository
          .createQueryBuilder('a')
          .select('COUNT(DISTINCT a.petId)', 'count')
          .where('a.startDateTime BETWEEN :from AND :to', { from, to })
          .andWhere('a.status = :status', { status: AppointmentStatus.ATENDIDA })
          .getRawOne<{ count: string | number }>(),
        this.vaccinationRepository
          .createQueryBuilder('v')
          .select('COUNT(v.id)', 'count')
          .where('v.applicationDate BETWEEN :from AND :to', { from, to })
          .getRawOne<{ count: string | number }>(),
        this.petRepository
          .createQueryBuilder('p')
          .select('COUNT(p.id)', 'count')
          .where('p.createdAt BETWEEN :from AND :to', { from, to })
          .getRawOne<{ count: string | number }>(),
        this.clientRepository
          .createQueryBuilder('c')
          .select('COUNT(c.id)', 'count')
          .where('c.createdAt BETWEEN :from AND :to', { from, to })
          .getRawOne<{ count: string | number }>(),
        hasRecordsTable
          ? this.dataSource
              .createQueryBuilder()
              .select('COUNT(r.id)', 'count')
              .addSelect('COUNT(DISTINCT r.pet_id)', 'uniquePets')
              .from('records', 'r')
              .where('r.createdAt BETWEEN :from AND :to', { from, to })
              .getRawOne<{ count: string | number; uniquePets: string | number }>()
              .catch(() => ({ count: 0, uniquePets: 0 }))
          : Promise.resolve({ count: 0, uniquePets: 0 }),
      ]);

    const attendedFromAppointments = Number(uniqueAttendedRow?.count ?? 0);
    const attendedFromRecords = Number(recordsRow?.uniquePets ?? 0);

    return {
      uniquePatientsAttended: Math.max(attendedFromAppointments, attendedFromRecords),
      consultationsCount: Number(recordsRow?.count ?? 0),
      vaccinationsApplied: Number(vaccinationsRow?.count ?? 0),
      newPetsRegistered: Number(newPetsRow?.count ?? 0),
      newClientsRegistered: Number(newClientsRow?.count ?? 0),
    };
  }

  private async aggregateFinancial(
    from: Date,
    to: Date,
    existingTables: Set<string>,
  ): Promise<FinancialMetricsDto> {
    let totalRevenue = 0;
    let cashBalance = 0;
    let creditPortfolioBalance = 0;
    let overdueCreditsCount = 0;

    if (existingTables.has('payment_transactions')) {
      const revenueRow = await this.dataSource
        .createQueryBuilder()
        .select('COALESCE(SUM(pt.amount), 0)', 'total')
        .from('payment_transactions', 'pt')
        .where('pt.created_at BETWEEN :from AND :to', { from, to })
        .andWhere("pt.method != 'CREDITO'")
        .getRawOne<{ total: string | number }>()
        .catch(() => ({ total: 0 }));
      totalRevenue = Number(revenueRow?.total ?? 0);
    } else if (existingTables.has('payments')) {
      const revenueRow = await this.dataSource
        .createQueryBuilder()
        .select('COALESCE(SUM(p.amount), 0)', 'total')
        .from('payments', 'p')
        .where('p.created_at BETWEEN :from AND :to', { from, to })
        .getRawOne<{ total: string | number }>()
        .catch(() => ({ total: 0 }));
      totalRevenue = Number(revenueRow?.total ?? 0);
    } else if (existingTables.has('invoices')) {
      const revenueRow = await this.dataSource
        .createQueryBuilder()
        .select('COALESCE(SUM(i.total), 0)', 'total')
        .from('invoices', 'i')
        .where('i.created_at BETWEEN :from AND :to', { from, to })
        .getRawOne<{ total: string | number }>()
        .catch(() => ({ total: 0 }));
      totalRevenue = Number(revenueRow?.total ?? 0);
    }

    if (existingTables.has('cash_movements')) {
      const cashRow = await this.dataSource
        .createQueryBuilder()
        .select(
          "COALESCE(SUM(CASE WHEN cm.type = 'INCOME' THEN cm.amount ELSE -cm.amount END), 0)",
          'balance',
        )
        .from('cash_movements', 'cm')
        .where('cm.created_at BETWEEN :from AND :to', { from, to })
        .getRawOne<{ balance: string | number }>()
        .catch(() => ({ balance: 0 }));
      cashBalance = Number(cashRow?.balance ?? 0);
    } else {
      cashBalance = totalRevenue;
    }

    if (existingTables.has('customer_credits')) {
      const creditRow = await this.dataSource
        .createQueryBuilder()
        .select('COALESCE(SUM(cr.balance), 0)', 'balance')
        .addSelect(
          "SUM(CASE WHEN cr.status = 'VENCIDO' THEN 1 ELSE 0 END)",
          'overdueCount',
        )
        .from('customer_credits', 'cr')
        .where('cr.balance > 0')
        .getRawOne<{ balance: string | number; overdueCount: string | number }>()
        .catch(() => ({ balance: 0, overdueCount: 0 }));
      creditPortfolioBalance = Number(creditRow?.balance ?? 0);
      overdueCreditsCount = Number(creditRow?.overdueCount ?? 0);
    } else if (existingTables.has('credits')) {
      const creditRow = await this.dataSource
        .createQueryBuilder()
        .select('COALESCE(SUM(cr.balance), 0)', 'balance')
        .addSelect(
          "SUM(CASE WHEN cr.status = 'OVERDUE' THEN 1 ELSE 0 END)",
          'overdueCount',
        )
        .from('credits', 'cr')
        .where('cr.balance > 0')
        .getRawOne<{ balance: string | number; overdueCount: string | number }>()
        .catch(() => ({ balance: 0, overdueCount: 0 }));
      creditPortfolioBalance = Number(creditRow?.balance ?? 0);
      overdueCreditsCount = Number(creditRow?.overdueCount ?? 0);
    }

    return {
      totalRevenue,
      cashBalance,
      creditPortfolioBalance,
      overdueCreditsCount,
    };
  }

  private async aggregateInventory(
    existingTables: Set<string>,
  ): Promise<InventoryMetricsDto> {
    if (existingTables.has('products')) {
      const row = await this.dataSource
        .createQueryBuilder()
        .select('COUNT(p.id)', 'totalItems')
        .addSelect('COALESCE(SUM(p.stock), 0)', 'totalUnits')
        .addSelect('COALESCE(SUM(p.stock * p.unit_price), 0)', 'valuation')
        .addSelect('SUM(CASE WHEN p.stock <= p.min_stock THEN 1 ELSE 0 END)', 'lowStock')
        .from('products', 'p')
        .where('p.is_active = :isActive', { isActive: true })
        .getRawOne<{
          totalItems: string | number;
          totalUnits: string | number;
          valuation: string | number;
          lowStock: string | number;
        }>()
        .catch(() => ({ totalItems: 0, totalUnits: 0, valuation: 0, lowStock: 0 }));

      return {
        totalItems: Number(row?.totalItems ?? 0),
        totalUnitsInStock: Number(row?.totalUnits ?? 0),
        inventoryValuation: Number(row?.valuation ?? 0),
        lowStockItemsCount: Number(row?.lowStock ?? 0),
      };
    }

    if (!existingTables.has('inventory_items')) {
      return {
        totalItems: 0,
        totalUnitsInStock: 0,
        inventoryValuation: 0,
        lowStockItemsCount: 0,
      };
    }

    const row = await this.dataSource
      .createQueryBuilder()
      .select('COUNT(inv.id)', 'totalItems')
      .addSelect('COALESCE(SUM(inv.stock), 0)', 'totalUnits')
      .addSelect('COALESCE(SUM(inv.stock * inv.unit_cost), 0)', 'valuation')
      .addSelect('SUM(CASE WHEN inv.stock <= inv.min_stock THEN 1 ELSE 0 END)', 'lowStock')
      .from('inventory_items', 'inv')
      .getRawOne<{
        totalItems: string | number;
        totalUnits: string | number;
        valuation: string | number;
        lowStock: string | number;
      }>()
      .catch(() => ({ totalItems: 0, totalUnits: 0, valuation: 0, lowStock: 0 }));

    return {
      totalItems: Number(row?.totalItems ?? 0),
      totalUnitsInStock: Number(row?.totalUnits ?? 0),
      inventoryValuation: Number(row?.valuation ?? 0),
      lowStockItemsCount: Number(row?.lowStock ?? 0),
    };
  }
}


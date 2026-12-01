import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getDataSourceToken, getRepositoryToken } from '@nestjs/typeorm';
import { Appointment } from '../appointments/entities/appointment.entity';
import { AppointmentStatus } from '../appointments/enums/appointment-status.enum';
import { Client } from '../clients/entities/client.entity';
import { Pet } from '../pets/entities/pet.entity';
import { VaccinationRecord } from '../vaccinations/entities/vaccination-record.entity';
import { ReportsService } from './reports.service';

describe('ReportsService', () => {
  let service: ReportsService;

  const makeQb = (rawManyResult: unknown[] = [], rawOneResult: unknown = { count: 0 }) => ({
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    from: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    getRawMany: jest.fn().mockResolvedValue(rawManyResult),
    getRawOne: jest.fn().mockResolvedValue(rawOneResult),
  });

  let appointmentCallCount = 0;
  const appointmentRepo = {
    createQueryBuilder: jest.fn(() => {
      appointmentCallCount += 1;
      if (appointmentCallCount % 2 === 1) {
        return makeQb([
          { status: AppointmentStatus.ATENDIDA, count: '8' },
          { status: AppointmentStatus.PENDIENTE, count: '2' },
        ]);
      }
      return makeQb([], { count: '6' });
    }),
  };

  const petRepo = { createQueryBuilder: jest.fn(() => makeQb([], { count: '3' })) };
  const clientRepo = { createQueryBuilder: jest.fn(() => makeQb([], { count: '2' })) };
  const vaccinationRepo = { createQueryBuilder: jest.fn(() => makeQb([], { count: '5' })) };
  const mockDataSource = {
    createQueryBuilder: jest.fn(() => makeQb([], { count: 0 })),
  };

  beforeEach(async () => {
    appointmentCallCount = 0;
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportsService,
        { provide: getRepositoryToken(Appointment), useValue: appointmentRepo },
        { provide: getRepositoryToken(Pet), useValue: petRepo },
        { provide: getRepositoryToken(Client), useValue: clientRepo },
        { provide: getRepositoryToken(VaccinationRecord), useValue: vaccinationRepo },
        { provide: getDataSourceToken(), useValue: mockDataSource },
      ],
    }).compile();

    service = module.get<ReportsService>(ReportsService);
  });

  it('should consolidate appointment and patient metrics', async () => {
    const summary = await service.getSummary({
      from: '2026-10-01',
      to: '2026-10-31',
    });

    expect(summary.appointments.total).toBe(10);
    expect(summary.appointments.attended).toBe(8);
    expect(summary.appointments.pending).toBe(2);
    expect(summary.appointments.attendanceRate).toBe(80);
    expect(summary.patients.uniquePatientsAttended).toBe(6);
    expect(summary.patients.vaccinationsApplied).toBe(5);
    expect(summary.patients.newPetsRegistered).toBe(3);
    expect(summary.patients.newClientsRegistered).toBe(2);
    expect(summary.financial.totalRevenue).toBe(0);
    expect(summary.inventory.totalItems).toBe(0);
    expect(summary.executionTimeMs).toBeLessThan(1000);
  });

  it('should throw BadRequestException when from date is after to date', async () => {
    await expect(
      service.getSummary({ from: '2026-11-01', to: '2026-10-01' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('should export consolidated summary as CSV', async () => {
    const csv = await service.exportSummaryCsv({
      from: '2026-10-01',
      to: '2026-10-31',
    });

    expect(csv).toContain('metric,value');
    expect(csv).toContain('appointments_total,"10"');
    expect(csv).toContain('appointments_attended,"8"');
  });
});


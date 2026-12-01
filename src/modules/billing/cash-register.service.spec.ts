import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { AuditService } from '../audit/audit.service';
import { CashRegisterService } from './cash-register.service';
import { CashRegisterSession } from './entities/cash-register-session.entity';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { CashSessionStatus } from './enums/billing.enums';

describe('CashRegisterService', () => {
  let service: CashRegisterService;
  let activeSession: CashRegisterSession | null;
  let cashSalesTotal: number;

  const mockAuditService = {
    logAsync: jest.fn(),
  };

  beforeEach(async () => {
    activeSession = {
      id: 'session-1',
      openedById: 'user-1',
      closedById: null,
      openingBalance: 200000,
      expectedBalance: 200000,
      declaredBalance: null,
      discrepancy: null,
      status: CashSessionStatus.ABIERTA,
      notes: null,
      openedAt: new Date('2026-10-21T08:00:00Z'),
      closedAt: null,
    };
    cashSalesTotal = 90000;

    const mockManager = {
      getRepository: jest.fn((entity) => {
        if (entity === CashRegisterSession) {
          return {
            findOne: jest.fn(() => Promise.resolve(activeSession)),
            create: jest.fn((data: Partial<CashRegisterSession>) => data as CashRegisterSession),
            save: jest.fn((s: CashRegisterSession) =>
              Promise.resolve({
                ...s,
                id: s.id ?? 'session-new',
                openedAt: s.openedAt ?? new Date('2026-10-21T08:00:00Z'),
              }),
            ),
          };
        }
        if (entity === PaymentTransaction) {
          return {
            createQueryBuilder: jest.fn(() => ({
              select: jest.fn().mockReturnThis(),
              where: jest.fn().mockReturnThis(),
              andWhere: jest.fn().mockReturnThis(),
              getRawOne: jest.fn(() => Promise.resolve({ cashTotal: cashSalesTotal })),
            })),
          };
        }
        return null;
      }),
    };

    const mockDataSource = {
      transaction: jest.fn((cb: (manager: unknown) => Promise<unknown>) => cb(mockManager)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CashRegisterService,
        { provide: getDataSourceToken(), useValue: mockDataSource },
        { provide: AuditService, useValue: mockAuditService },
      ],
    }).compile();

    service = module.get<CashRegisterService>(CashRegisterService);
    jest.clearAllMocks();
  });

  it('should open a new cash register session when none is open', async () => {
    activeSession = null;

    const res = await service.openSession(
      { openingBalance: 150000, notes: 'Turno AM' },
      { id: 'user-1' },
    );

    expect(res.status).toBe(CashSessionStatus.ABIERTA);
    expect(res.openingBalance).toBe(150000);
    expect(mockAuditService.logAsync).toHaveBeenCalledTimes(1);
  });

  it('should reject opening a session when one is already open', async () => {
    await expect(
      service.openSession({ openingBalance: 150000 }, { id: 'user-1' }),
    ).rejects.toThrow(ConflictException);
  });

  it('should close cash register and compute expected vs declared discrepancy', async () => {
    const res = await service.closeSession(
      { declaredBalance: 285000, notes: 'Faltante menor' },
      { id: 'user-1' },
    );

    expect(res.status).toBe(CashSessionStatus.CERRADA);
    expect(res.expectedBalance).toBe(290000);
    expect(res.declaredBalance).toBe(285000);
    expect(res.discrepancy).toBe(-5000);
    expect(mockAuditService.logAsync).toHaveBeenCalledTimes(1);
  });

  it('should throw NotFoundException when closing with no open session', async () => {
    activeSession = null;

    await expect(
      service.closeSession({ declaredBalance: 0 }, { id: 'user-1' }),
    ).rejects.toThrow(NotFoundException);
  });
});

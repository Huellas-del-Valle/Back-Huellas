import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { AuditService } from '../audit/audit.service';
import { CreditsService } from './credits.service';
import { CashRegisterSession } from './entities/cash-register-session.entity';
import { CustomerCredit } from './entities/customer-credit.entity';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { CreditStatus, PaymentMethod } from './enums/billing.enums';

describe('CreditsService', () => {
  let service: CreditsService;
  let creditRecord: CustomerCredit;

  const mockAuditService = {
    logAsync: jest.fn(),
  };

  beforeEach(async () => {
    creditRecord = {
      id: 'credit-1',
      clientId: 'client-1',
      invoiceId: 'inv-1',
      initialAmount: 90000,
      paidAmount: 0,
      balance: 90000,
      status: CreditStatus.PENDIENTE,
      dueDate: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const mockManager = {
      getRepository: jest.fn((entity) => {
        if (entity === CustomerCredit) {
          return {
            findOne: jest.fn(({ where: { id } }: { where: { id: string } }) =>
              Promise.resolve(id === 'credit-1' ? creditRecord : null),
            ),
            save: jest.fn((c: CustomerCredit) => Promise.resolve(c)),
          };
        }
        if (entity === CashRegisterSession) {
          return {
            findOne: jest.fn(() => Promise.resolve({ id: 'session-1' } as CashRegisterSession)),
          };
        }
        if (entity === PaymentTransaction) {
          return {
            create: jest.fn((data: Partial<PaymentTransaction>) => data as PaymentTransaction),
            save: jest.fn((pt: PaymentTransaction) =>
              Promise.resolve({
                ...pt,
                id: 'pay-uuid-1',
                createdAt: new Date('2026-10-21T14:00:00Z'),
              }),
            ),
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
        CreditsService,
        { provide: getDataSourceToken(), useValue: mockDataSource },
        { provide: AuditService, useValue: mockAuditService },
      ],
    }).compile();

    service = module.get<CreditsService>(CreditsService);
    jest.clearAllMocks();
  });

  it('should register partial credit payment and update balance', async () => {
    const res = await service.registerPayment(
      'credit-1',
      { method: PaymentMethod.EFECTIVO, amount: 30000 },
      { id: 'user-1', fullName: 'Cajero' },
    );

    expect(res.remainingBalance).toBe(60000);
    expect(res.paidAmount).toBe(30000);
    expect(res.status).toBe(CreditStatus.PARCIAL);
    expect(mockAuditService.logAsync).toHaveBeenCalledTimes(1);
  });

  it('should mark credit as PAGADO when remaining balance reaches 0', async () => {
    const res = await service.registerPayment('credit-1', {
      method: PaymentMethod.TRANSFERENCIA,
      amount: 90000,
    });

    expect(res.remainingBalance).toBe(0);
    expect(res.status).toBe(CreditStatus.PAGADO);
  });

  it('should reject overpayment exceeding pending balance', async () => {
    await expect(
      service.registerPayment('credit-1', {
        method: PaymentMethod.EFECTIVO,
        amount: 100000,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('should throw NotFoundException for unknown credit', async () => {
    await expect(
      service.registerPayment('unknown-credit', {
        method: PaymentMethod.EFECTIVO,
        amount: 10000,
      }),
    ).rejects.toThrow(NotFoundException);
  });
});

import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { AuditService } from '../audit/audit.service';
import { Client } from '../clients/entities/client.entity';
import { BillingService } from './billing.service';
import { CashRegisterSession } from './entities/cash-register-session.entity';
import { CustomerCredit } from './entities/customer-credit.entity';
import { InvoiceItem } from './entities/invoice-item.entity';
import { Invoice } from './entities/invoice.entity';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { Product } from './entities/product.entity';
import { InvoiceStatus, PaymentMethod } from './enums/billing.enums';

describe('BillingService', () => {
  let service: BillingService;

  let productStore: Map<string, Product>;
  let savedInvoices: Invoice[];
  let savedCredits: CustomerCredit[];
  let savedPayments: PaymentTransaction[];

  const mockAuditService = {
    logAsync: jest.fn(),
  };

  beforeEach(async () => {
    productStore = new Map([
      [
        'prod-1',
        {
          id: 'prod-1',
          sku: 'VAC-001',
          name: 'Vacuna Antirrábica',
          unitPrice: 45000,
          stock: 5,
          minStock: 2,
          isActive: true,
        } as Product,
      ],
    ]);
    savedInvoices = [];
    savedCredits = [];
    savedPayments = [];

    const mockManager = {
      getRepository: jest.fn((entity) => {
        if (entity === Client) {
          return {
            findOne: jest.fn(({ where: { id } }: { where: { id: string } }) =>
              Promise.resolve(
                id === 'client-1' ? ({ id: 'client-1', fullName: 'Ana' } as Client) : null,
              ),
            ),
          };
        }
        if (entity === CashRegisterSession) {
          return {
            findOne: jest.fn(() => Promise.resolve({ id: 'session-1' } as CashRegisterSession)),
          };
        }
        if (entity === Product) {
          return {
            findOne: jest.fn(({ where: { id } }: { where: { id: string } }) =>
              Promise.resolve(productStore.get(id) ?? null),
            ),
            save: jest.fn((p: Product) => {
              productStore.set(p.id, p);
              return Promise.resolve(p);
            }),
          };
        }
        if (entity === Invoice) {
          return {
            count: jest.fn(() => Promise.resolve(savedInvoices.length)),
            create: jest.fn((data: Partial<Invoice>) => data as Invoice),
            save: jest.fn((inv: Invoice) => {
              const persisted: Invoice = {
                ...inv,
                id: 'inv-uuid-1',
                createdAt: new Date('2026-10-21T12:00:00Z'),
              };
              savedInvoices.push(persisted);
              return Promise.resolve(persisted);
            }),
          };
        }
        if (entity === InvoiceItem) {
          return {
            create: jest.fn((data: Partial<InvoiceItem>) => data as InvoiceItem),
            save: jest.fn((item: InvoiceItem) => Promise.resolve(item)),
          };
        }
        if (entity === PaymentTransaction) {
          return {
            create: jest.fn((data: Partial<PaymentTransaction>) => data as PaymentTransaction),
            save: jest.fn((pt: PaymentTransaction) => {
              savedPayments.push(pt);
              return Promise.resolve(pt);
            }),
          };
        }
        if (entity === CustomerCredit) {
          return {
            create: jest.fn((data: Partial<CustomerCredit>) => data as CustomerCredit),
            save: jest.fn((credit: CustomerCredit) => {
              savedCredits.push(credit);
              return Promise.resolve(credit);
            }),
          };
        }
        return null;
      }),
    };

    const mockDataSource = {
      transaction: jest.fn((cb: (manager: unknown) => Promise<Invoice>) => {
        // Snapshot stock to simulate DB transaction rollback on error
        const snapshot = new Map(
          Array.from(productStore.entries()).map(([k, v]) => [k, { ...v }]),
        );
        return cb(mockManager).catch((err: unknown) => {
          productStore = snapshot;
          savedInvoices = [];
          savedCredits = [];
          savedPayments = [];
          throw err;
        });
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BillingService,
        { provide: getDataSourceToken(), useValue: mockDataSource },
        { provide: AuditService, useValue: mockAuditService },
      ],
    }).compile();

    service = module.get<BillingService>(BillingService);
    jest.clearAllMocks();
  });

  it('should create invoice atomically, deduct product stock, and log audit', async () => {
    const res = await service.createInvoice(
      {
        clientId: 'client-1',
        items: [{ productId: 'prod-1', quantity: 2, unitPrice: 45000 }],
        payments: [{ method: PaymentMethod.EFECTIVO, amount: 90000 }],
      },
      { id: 'user-1', fullName: 'user ejemplo' },
      '127.0.0.1',
    );

    expect(res.invoiceId).toBe('inv-uuid-1');
    expect(res.invoiceNumber).toBe('FAC-2026-0001');
    expect(res.total).toBe(90000);
    expect(res.status).toBe(InvoiceStatus.PAGADA);
    expect(productStore.get('prod-1')?.stock).toBe(3);
    expect(savedPayments).toHaveLength(1);
    expect(mockAuditService.logAsync).toHaveBeenCalledTimes(1);
  });

  it('should create CustomerCredit when payment includes CREDITO', async () => {
    const res = await service.createInvoice(
      {
        clientId: 'client-1',
        items: [{ productId: 'prod-1', quantity: 2, unitPrice: 45000 }],
        payments: [
          { method: PaymentMethod.EFECTIVO, amount: 40000 },
          { method: PaymentMethod.CREDITO, amount: 50000 },
        ],
      },
      { id: 'user-1', fullName: 'user ejemplo' },
    );

    expect(res.status).toBe(InvoiceStatus.PARCIAL);
    expect(savedCredits).toHaveLength(1);
    expect(savedCredits[0].balance).toBe(50000);
  });

  it('should throw BadRequestException if payment balance does not match total', async () => {
    await expect(
      service.createInvoice({
        clientId: 'client-1',
        items: [{ productId: 'prod-1', quantity: 2, unitPrice: 45000 }],
        payments: [{ method: PaymentMethod.EFECTIVO, amount: 50000 }],
      }),
    ).rejects.toThrow(BadRequestException);

    expect(productStore.get('prod-1')?.stock).toBe(5);
  });

  it('should rollback transaction if product stock is insufficient', async () => {
    await expect(
      service.createInvoice({
        clientId: 'client-1',
        items: [{ productId: 'prod-1', quantity: 10, unitPrice: 45000 }],
        payments: [{ method: PaymentMethod.EFECTIVO, amount: 450000 }],
      }),
    ).rejects.toThrow(ConflictException);

    expect(productStore.get('prod-1')?.stock).toBe(5);
    expect(savedInvoices).toHaveLength(0);
  });

  it('should throw NotFoundException if client does not exist', async () => {
    await expect(
      service.createInvoice({
        clientId: 'unknown-client',
        items: [{ productId: 'prod-1', quantity: 1, unitPrice: 45000 }],
        payments: [{ method: PaymentMethod.EFECTIVO, amount: 45000 }],
      }),
    ).rejects.toThrow(NotFoundException);
  });
});

import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getDataSourceToken, getRepositoryToken } from '@nestjs/typeorm';
import { AuditService } from '../audit/audit.service';
import { Product } from '../billing/entities/product.entity';
import { InventoryBatch } from './entities/inventory-batch.entity';
import { InventoryMovement } from './entities/inventory-movement.entity';
import { Supplier } from './entities/supplier.entity';
import { InventoryMovementType } from './enums/inventory-movement-type.enum';
import { InventoryService } from './inventory.service';

describe('InventoryService', () => {
  let service: InventoryService;
  let productStore: Map<string, Product>;
  let batchStore: InventoryBatch[];

  const mockProductQb = {
    select: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    getMany: jest.fn(),
  };

  const mockBatchQb = {
    innerJoin: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    getRawMany: jest.fn(),
  };

  const mockAuditService = {
    logAsync: jest.fn(),
  };

  const mockProductRepo = {
    createQueryBuilder: jest.fn(() => mockProductQb),
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn((data: Partial<Product>) => data as Product),
    save: jest.fn((p: Product) => Promise.resolve({ ...p, id: p.id ?? 'prod-new' })),
  };

  const mockBatchRepo = {
    createQueryBuilder: jest.fn(() => mockBatchQb),
  };

  const mockSupplierRepo = {
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn((data: Partial<Supplier>) => data as Supplier),
    save: jest.fn((s: Supplier) => Promise.resolve({ ...s, id: s.id ?? 'sup-new' })),
  };

  beforeEach(async () => {
    productStore = new Map([
      [
        'uuid-v4-prod',
        {
          id: 'uuid-v4-prod',
          sku: 'VAC-001',
          name: 'Vacuna Antirrábica',
          unitPrice: 45000,
          stock: 30,
          minStock: 10,
          isActive: true,
        } as Product,
      ],
    ]);
    batchStore = [];

    const mockManager = {
      getRepository: jest.fn((entity) => {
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
        if (entity === InventoryBatch) {
          return {
            findOne: jest.fn(
              ({ where: { productId, batchNumber } }: { where: { productId: string; batchNumber: string } }) =>
                Promise.resolve(
                  batchStore.find(
                    (b) => b.productId === productId && b.batchNumber === batchNumber,
                  ) ?? null,
                ),
            ),
            create: jest.fn((data: Partial<InventoryBatch>) => data as InventoryBatch),
            save: jest.fn((b: InventoryBatch) => {
              batchStore.push(b);
              return Promise.resolve(b);
            }),
          };
        }
        if (entity === Supplier) {
          return {
            findOne: jest.fn(() => Promise.resolve({ id: 'sup-1' } as Supplier)),
          };
        }
        if (entity === InventoryMovement) {
          return {
            create: jest.fn((data: Partial<InventoryMovement>) => data as InventoryMovement),
            save: jest.fn((m: InventoryMovement) =>
              Promise.resolve({
                ...m,
                id: 'uuid-v4-movement',
                createdAt: new Date('2026-10-21T11:30:00Z'),
              }),
            ),
          };
        }
        return null;
      }),
    };

    const mockDataSource = {
      transaction: jest.fn((cb: (manager: unknown) => Promise<unknown>) => {
        const snapshot = new Map(
          Array.from(productStore.entries()).map(([k, v]) => [k, { ...v }]),
        );
        return cb(mockManager).catch((err: unknown) => {
          productStore = snapshot;
          throw err;
        });
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InventoryService,
        { provide: getRepositoryToken(Product), useValue: mockProductRepo },
        { provide: getRepositoryToken(InventoryBatch), useValue: mockBatchRepo },
        { provide: getRepositoryToken(Supplier), useValue: mockSupplierRepo },
        { provide: getDataSourceToken(), useValue: mockDataSource },
        { provide: AuditService, useValue: mockAuditService },
      ],
    }).compile();

    service = module.get<InventoryService>(InventoryService);
    jest.clearAllMocks();
  });

  it('should register ENTRADA movement, update stock, create batch, and log audit', async () => {
    const res = await service.registerMovement(
      {
        productId: 'uuid-v4-prod',
        type: InventoryMovementType.ENTRADA,
        quantity: 50,
        reason: 'Compra según factura proveedor',
        batchNumber: 'LOTE-552',
        expirationDate: '2027-05-30',
      },
      { id: 'uuid-v4-user', fullName: 'user ejemplo' },
      '127.0.0.1',
    );

    expect(res.id).toBe('uuid-v4-movement');
    expect(res.resultingStock).toBe(80);
    expect(productStore.get('uuid-v4-prod')?.stock).toBe(80);
    expect(batchStore).toHaveLength(1);
    expect(mockAuditService.logAsync).toHaveBeenCalledTimes(1);
  });

  it('should register SALIDA movement when stock is sufficient', async () => {
    const res = await service.registerMovement(
      {
        productId: 'uuid-v4-prod',
        type: InventoryMovementType.SALIDA,
        quantity: 10,
        reason: 'Consumo interno',
      },
      { id: 'uuid-v4-user', fullName: 'user ejemplo' },
    );

    expect(res.resultingStock).toBe(20);
    expect(productStore.get('uuid-v4-prod')?.stock).toBe(20);
  });

  it('should block SALIDA movement when quantity exceeds available stock', async () => {
    await expect(
      service.registerMovement({
        productId: 'uuid-v4-prod',
        type: InventoryMovementType.SALIDA,
        quantity: 31,
        reason: 'Salida excesiva',
      }),
    ).rejects.toThrow(BadRequestException);

    expect(productStore.get('uuid-v4-prod')?.stock).toBe(30);
    expect(mockAuditService.logAsync).not.toHaveBeenCalled();
  });

  it('should throw NotFoundException when product does not exist on movement', async () => {
    await expect(
      service.registerMovement({
        productId: 'unknown-prod',
        type: InventoryMovementType.ENTRADA,
        quantity: 5,
        reason: 'Ingreso',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('should create supplier and reject duplicate taxId', async () => {
    mockSupplierRepo.findOne.mockResolvedValueOnce(null);
    const created = await service.createSupplier(
      {
        taxId: '900123456-1',
        name: 'Distribuidora Vet',
        phone: '3001234567',
      },
      { id: 'user-1' },
    );
    expect(created.id).toBe('sup-new');

    mockSupplierRepo.findOne.mockResolvedValueOnce({ id: 'existing' });
    await expect(
      service.createSupplier({
        taxId: '900123456-1',
        name: 'Distribuidora Vet',
        phone: '3001234567',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('should create product and reject duplicate sku', async () => {
    mockProductRepo.findOne.mockResolvedValueOnce(null);
    const created = await service.createProduct(
      {
        sku: 'VAC-002',
        name: 'Vacuna Triple Felina',
        unitPrice: 55000,
        stock: 10,
        minStock: 3,
      },
      { id: 'user-1' },
    );
    expect(created.id).toBe('prod-new');

    mockProductRepo.findOne.mockResolvedValueOnce({ id: 'existing' });
    await expect(
      service.createProduct({
        sku: 'VAC-002',
        name: 'Vacuna Triple Felina',
        unitPrice: 55000,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('should return consolidated lowStock and nearExpiration alerts', async () => {
    mockProductQb.getMany.mockResolvedValue([
      { id: 'uuid-v4-prod1', name: 'Medicamento ejemplo A', stock: 3, minStock: 10 },
      { id: 'uuid-v4-prod3', name: 'Insumo ejemplo C', stock: 5, minStock: 5 },
    ]);

    mockBatchQb.getRawMany.mockResolvedValue([
      {
        productId: 'uuid-v4-prod2',
        name: 'Vacuna ejemplo B',
        batchNumber: 'LOTE-123',
        expirationDate: '2026-11-15',
        daysLeft: '26',
      },
    ]);

    const result = await service.getAlerts(30);

    expect(result.summary).toEqual({
      totalLowStock: 2,
      totalNearExpiration: 1,
    });
    expect(result.lowStock).toHaveLength(2);
    expect(result.nearExpiration[0].daysLeft).toBe(26);
  });
});

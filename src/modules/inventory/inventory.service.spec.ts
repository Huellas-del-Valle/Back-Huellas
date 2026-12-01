import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Product } from '../billing/entities/product.entity';
import { InventoryBatch } from './entities/inventory-batch.entity';
import { InventoryService } from './inventory.service';

describe('InventoryService', () => {
  let service: InventoryService;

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

  const mockProductRepo = {
    createQueryBuilder: jest.fn(() => mockProductQb),
  };

  const mockBatchRepo = {
    createQueryBuilder: jest.fn(() => mockBatchQb),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InventoryService,
        { provide: getRepositoryToken(Product), useValue: mockProductRepo },
        { provide: getRepositoryToken(InventoryBatch), useValue: mockBatchRepo },
      ],
    }).compile();

    service = module.get<InventoryService>(InventoryService);
    jest.clearAllMocks();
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
    expect(result.lowStock).toEqual([
      {
        productId: 'uuid-v4-prod1',
        name: 'Medicamento ejemplo A',
        currentStock: 3,
        minStock: 10,
      },
      {
        productId: 'uuid-v4-prod3',
        name: 'Insumo ejemplo C',
        currentStock: 5,
        minStock: 5,
      },
    ]);
    expect(result.nearExpiration).toEqual([
      {
        productId: 'uuid-v4-prod2',
        name: 'Vacuna ejemplo B',
        batchNumber: 'LOTE-123',
        expirationDate: '2026-11-15',
        daysLeft: 26,
      },
    ]);
  });

  it('should apply stock <= minStock and date threshold filters in QueryBuilder', async () => {
    mockProductQb.getMany.mockResolvedValue([]);
    mockBatchQb.getRawMany.mockResolvedValue([]);

    await service.getAlerts(15);

    expect(mockProductQb.andWhere).toHaveBeenCalledWith('p.stock <= p.minStock');
    expect(mockBatchQb.where).toHaveBeenCalledWith('b.quantity > 0');

    const expectedLimit = new Date();
    expectedLimit.setUTCHours(0, 0, 0, 0);
    expectedLimit.setUTCDate(expectedLimit.getUTCDate() + 15);
    expect(mockBatchQb.andWhere).toHaveBeenCalledWith(
      'b.expirationDate <= :limitDate',
      { limitDate: expectedLimit.toISOString().slice(0, 10) },
    );
  });

  it('should handle expired batches (daysLeft <= 0) and Date objects', async () => {
    mockProductQb.getMany.mockResolvedValue([]);
    mockBatchQb.getRawMany.mockResolvedValue([
      {
        productId: 'uuid-v4-prod4',
        name: 'Antibiótico vencido',
        batchNumber: 'LOTE-001',
        expirationDate: new Date('2026-10-01T00:00:00Z'),
        daysLeft: -5,
      },
    ]);

    const result = await service.getAlerts();

    expect(result.summary.totalNearExpiration).toBe(1);
    expect(result.nearExpiration[0]).toEqual({
      productId: 'uuid-v4-prod4',
      name: 'Antibiótico vencido',
      batchNumber: 'LOTE-001',
      expirationDate: '2026-10-01',
      daysLeft: -5,
    });
  });
});

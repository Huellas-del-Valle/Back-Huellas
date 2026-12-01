import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Product } from '../billing/entities/product.entity';
import {
  InventoryAlertsDto,
  LowStockProductDto,
  NearExpirationBatchDto,
} from './dto/inventory-alerts.dto';
import { InventoryBatch } from './entities/inventory-batch.entity';

interface NearExpirationRawRow {
  productId: string;
  name: string;
  batchNumber: string;
  expirationDate: Date | string;
  daysLeft: string | number;
}

@Injectable()
export class InventoryService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(InventoryBatch)
    private readonly batchRepository: Repository<InventoryBatch>,
  ) {}

  async getAlerts(daysThreshold = 30): Promise<InventoryAlertsDto> {
    const thresholdDate = new Date();
    thresholdDate.setUTCHours(0, 0, 0, 0);
    thresholdDate.setUTCDate(thresholdDate.getUTCDate() + daysThreshold);
    const limitDateStr = thresholdDate.toISOString().slice(0, 10);

    const [lowStockRows, nearExpirationRows] = await Promise.all([
      this.productRepository
        .createQueryBuilder('p')
        .select(['p.id', 'p.name', 'p.stock', 'p.minStock'])
        .where('p.isActive = :isActive', { isActive: true })
        .andWhere('p.stock <= p.minStock')
        .orderBy('p.stock', 'ASC')
        .getMany(),
      this.batchRepository
        .createQueryBuilder('b')
        .innerJoin('b.product', 'p')
        .select('b.productId', 'productId')
        .addSelect('p.name', 'name')
        .addSelect('b.batchNumber', 'batchNumber')
        .addSelect('b.expirationDate', 'expirationDate')
        .addSelect('DATEDIFF(b.expiration_date, CURDATE())', 'daysLeft')
        .where('b.quantity > 0')
        .andWhere('p.isActive = :isActive', { isActive: true })
        .andWhere('b.expirationDate <= :limitDate', { limitDate: limitDateStr })
        .orderBy('b.expirationDate', 'ASC')
        .getRawMany<NearExpirationRawRow>(),
    ]);

    const lowStock: LowStockProductDto[] = lowStockRows.map((p) => ({
      productId: p.id,
      name: p.name,
      currentStock: Number(p.stock),
      minStock: Number(p.minStock),
    }));

    const nearExpiration: NearExpirationBatchDto[] = nearExpirationRows.map(
      (row) => {
        const expDateStr =
          row.expirationDate instanceof Date
            ? row.expirationDate.toISOString().slice(0, 10)
            : String(row.expirationDate).slice(0, 10);

        return {
          productId: row.productId,
          name: row.name,
          batchNumber: row.batchNumber,
          expirationDate: expDateStr,
          daysLeft: Number(row.daysLeft),
        };
      },
    );

    return {
      summary: {
        totalLowStock: lowStock.length,
        totalNearExpiration: nearExpiration.length,
      },
      lowStock,
      nearExpiration,
    };
  }
}

import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { Product } from '../billing/entities/product.entity';
import {
  CreateInventoryMovementDto,
  InventoryMovementResponseDto,
} from './dto/create-inventory-movement.dto';
import { CreateProductDto } from './dto/create-product.dto';
import { CreateSupplierDto } from './dto/create-supplier.dto';
import {
  InventoryAlertsDto,
  LowStockProductDto,
  NearExpirationBatchDto,
} from './dto/inventory-alerts.dto';
import { InventoryBatch } from './entities/inventory-batch.entity';
import { InventoryMovement } from './entities/inventory-movement.entity';
import { Supplier } from './entities/supplier.entity';
import { InventoryMovementType } from './enums/inventory-movement-type.enum';

interface NearExpirationRawRow {
  productId: string;
  name: string;
  batchNumber: string;
  expirationDate: Date | string;
  daysLeft: string | number;
}

export interface InventoryActor {
  id: string;
  fullName?: string;
}

@Injectable()
export class InventoryService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(InventoryBatch)
    private readonly batchRepository: Repository<InventoryBatch>,
    @InjectRepository(Supplier)
    private readonly supplierRepository: Repository<Supplier>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly auditService: AuditService,
  ) {}

  async findAllProducts(): Promise<Product[]> {
    return this.productRepository.find({
      order: { name: 'ASC' },
    });
  }

  async createProduct(
    dto: CreateProductDto,
    actor: InventoryActor | null = null,
    ipAddress: string | null = null,
  ): Promise<Product> {
    const existing = await this.productRepository.findOne({
      where: { sku: dto.sku },
    });
    if (existing) {
      throw new ConflictException(`Ya existe un producto con el SKU ${dto.sku}.`);
    }

    const product = this.productRepository.create({
      sku: dto.sku,
      name: dto.name,
      unitPrice: dto.unitPrice,
      stock: dto.stock ?? 0,
      minStock: dto.minStock ?? 0,
      isActive: dto.isActive ?? true,
    });

    const saved = await this.productRepository.save(product);

    this.auditService.logAsync({
      userId: actor?.id ?? null,
      action: 'CREATE_PRODUCT',
      endpoint: '/api/v1/inventory/products',
      requestPayload: {
        productId: saved.id,
        sku: saved.sku,
        name: saved.name,
        initialStock: saved.stock,
      },
      ipAddress,
    });

    return saved;
  }

  async findAllSuppliers(): Promise<Supplier[]> {
    return this.supplierRepository.find({
      order: { name: 'ASC' },
    });
  }

  async createSupplier(
    dto: CreateSupplierDto,
    actor: InventoryActor | null = null,
    ipAddress: string | null = null,
  ): Promise<Supplier> {
    const existing = await this.supplierRepository.findOne({
      where: { taxId: dto.taxId },
    });
    if (existing) {
      throw new ConflictException(
        `Ya existe un proveedor registrado con el NIT/RUT ${dto.taxId}.`,
      );
    }

    const supplier = this.supplierRepository.create({
      taxId: dto.taxId,
      name: dto.name,
      contactName: dto.contactName ?? null,
      phone: dto.phone,
      email: dto.email ?? null,
      address: dto.address ?? null,
    });

    const saved = await this.supplierRepository.save(supplier);

    this.auditService.logAsync({
      userId: actor?.id ?? null,
      action: 'CREATE_SUPPLIER',
      endpoint: '/api/v1/inventory/suppliers',
      requestPayload: {
        supplierId: saved.id,
        taxId: saved.taxId,
        name: saved.name,
      },
      ipAddress,
    });

    return saved;
  }

  async registerMovement(
    dto: CreateInventoryMovementDto,
    actor: InventoryActor | null = null,
    ipAddress: string | null = null,
  ): Promise<InventoryMovementResponseDto> {
    const savedMovement = await this.dataSource.transaction(async (manager) => {
      const productRepo = manager.getRepository(Product);
      const batchRepo = manager.getRepository(InventoryBatch);
      const movementRepo = manager.getRepository(InventoryMovement);
      const supplierRepo = manager.getRepository(Supplier);

      const product = await productRepo.findOne({
        where: { id: dto.productId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!product) {
        throw new NotFoundException(`Producto ${dto.productId} no encontrado.`);
      }

      if (dto.supplierId) {
        const supplier = await supplierRepo.findOne({
          where: { id: dto.supplierId },
        });
        if (!supplier) {
          throw new NotFoundException(
            `Proveedor ${dto.supplierId} no encontrado.`,
          );
        }
      }

      const currentStock = Number(product.stock);
      if (dto.type === InventoryMovementType.SALIDA) {
        if (currentStock < dto.quantity) {
          throw new BadRequestException(
            `Stock insuficiente para "${product.name}": disponible ${currentStock}, solicitado ${dto.quantity}. No se permiten existencias negativas.`,
          );
        }
        product.stock = currentStock - dto.quantity;
      } else {
        product.stock = currentStock + dto.quantity;

        if (dto.batchNumber && dto.expirationDate) {
          const existingBatch = await batchRepo.findOne({
            where: {
              productId: product.id,
              batchNumber: dto.batchNumber,
            },
          });

          if (existingBatch) {
            existingBatch.quantity = Number(existingBatch.quantity) + dto.quantity;
            await batchRepo.save(existingBatch);
          } else {
            const newBatch = batchRepo.create({
              productId: product.id,
              batchNumber: dto.batchNumber,
              quantity: dto.quantity,
              expirationDate: dto.expirationDate,
            });
            await batchRepo.save(newBatch);
          }
        }
      }

      await productRepo.save(product);

      const movement = movementRepo.create({
        productId: product.id,
        supplierId: dto.supplierId ?? null,
        type: dto.type,
        quantity: dto.quantity,
        resultingStock: product.stock,
        reason: dto.reason,
        batchNumber: dto.batchNumber ?? null,
        registeredById: actor?.id ?? null,
      });

      return movementRepo.save(movement);
    });

    this.auditService.logAsync({
      userId: actor?.id ?? null,
      action: `INVENTORY_MOVEMENT_${dto.type}`,
      endpoint: '/api/v1/inventory/movements',
      requestPayload: {
        movementId: savedMovement.id,
        productId: dto.productId,
        type: dto.type,
        quantity: dto.quantity,
        resultingStock: savedMovement.resultingStock,
        reason: dto.reason,
      },
      ipAddress,
    });

    return {
      id: savedMovement.id,
      productId: savedMovement.productId,
      type: savedMovement.type,
      quantity: savedMovement.quantity,
      resultingStock: savedMovement.resultingStock,
      registeredBy: actor
        ? {
            id: actor.id,
            fullName: actor.fullName ?? 'Usuario',
          }
        : null,
      createdAt: savedMovement.createdAt.toISOString(),
    };
  }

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

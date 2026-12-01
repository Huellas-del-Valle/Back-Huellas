import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Private } from '../../auth/decorators/private.decortator';
import AuthNGuard from '../../auth/guards/auth.guard';
import { Roles } from '../../users/decorators/roles.decorator';
import { UserRole } from '../../users/enums/user-role.enum';
import { RolesGuard } from '../../users/guards/roles.guard';
import { Product } from '../billing/entities/product.entity';
import {
  CreateInventoryMovementDto,
  InventoryMovementResponseDto,
} from './dto/create-inventory-movement.dto';
import { CreateProductDto } from './dto/create-product.dto';
import { CreateSupplierDto } from './dto/create-supplier.dto';
import {
  InventoryAlertsDto,
  InventoryAlertsQueryDto,
} from './dto/inventory-alerts.dto';
import { Supplier } from './entities/supplier.entity';
import { InventoryActor, InventoryService } from './inventory.service';

interface RequestWithUser {
  user?: { id?: string; sub?: string; fullName?: string };
  ip?: string;
}

@ApiTags('inventory')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'JWT faltante o inválido' })
@ApiForbiddenResponse({ description: 'Sin permisos para operar inventario' })
@UseGuards(AuthNGuard, RolesGuard)
@Private()
@Roles(
  UserRole.ADMIN,
  UserRole.VETERINARIO,
  UserRole.AUXILIAR,
  UserRole.RECEPCIONISTA,
)
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get('products')
  @ApiOperation({
    summary: 'Listar productos e insumos con stock actual (RF-18)',
  })
  @ApiOkResponse({ type: [Product] })
  findAllProducts(): Promise<Product[]> {
    return this.inventoryService.findAllProducts();
  }

  @Post('products')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.AUXILIAR)
  @ApiOperation({
    summary: 'Registrar un nuevo producto o medicamento en inventario (RF-18)',
  })
  @ApiCreatedResponse({ type: Product })
  @ApiBadRequestResponse({ description: 'Datos inválidos' })
  @ApiConflictResponse({ description: 'SKU duplicado' })
  createProduct(
    @Body() dto: CreateProductDto,
    @Request() req: RequestWithUser,
  ): Promise<Product> {
    return this.inventoryService.createProduct(
      dto,
      this.extractActor(req),
      req.ip ?? null,
    );
  }

  @Post('movements')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.AUXILIAR, UserRole.VETERINARIO)
  @ApiOperation({
    summary: 'Registrar movimiento de entrada o salida de inventario (RF-18 / RNF-03)',
    description:
      'Ejecuta una transacción atómica que actualiza el stock del producto, crea/actualiza lotes y bloquea salidas con stock insuficiente.',
  })
  @ApiCreatedResponse({
    description: 'Movimiento registrado exitosamente',
    type: InventoryMovementResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Stock insuficiente o datos de entrada inválidos',
  })
  @ApiNotFoundResponse({ description: 'Producto o proveedor no encontrado' })
  registerMovement(
    @Body() dto: CreateInventoryMovementDto,
    @Request() req: RequestWithUser,
  ): Promise<InventoryMovementResponseDto> {
    return this.inventoryService.registerMovement(
      dto,
      this.extractActor(req),
      req.ip ?? null,
    );
  }

  @Get('suppliers')
  @ApiOperation({
    summary: 'Listar catálogo de proveedores registrados (RF-20)',
  })
  @ApiOkResponse({ type: [Supplier] })
  findAllSuppliers(): Promise<Supplier[]> {
    return this.inventoryService.findAllSuppliers();
  }

  @Post('suppliers')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.AUXILIAR)
  @ApiOperation({
    summary: 'Registrar un nuevo proveedor (RF-20)',
  })
  @ApiCreatedResponse({ type: Supplier })
  @ApiBadRequestResponse({ description: 'Datos inválidos' })
  @ApiConflictResponse({ description: 'NIT/RUT duplicado' })
  createSupplier(
    @Body() dto: CreateSupplierDto,
    @Request() req: RequestWithUser,
  ): Promise<Supplier> {
    return this.inventoryService.createSupplier(
      dto,
      this.extractActor(req),
      req.ip ?? null,
    );
  }

  @Get('alerts')
  @ApiOperation({
    summary: 'Consultar alertas de stock mínimo y lotes próximos a vencer (RF-19 / RNF-09)',
    description:
      'Evalúa en tiempo de ejecución productos con stock <= minStock y lotes vencidos o por vencer dentro de la ventana configurada (30 días por defecto).',
  })
  @ApiOkResponse({
    description: 'Alertas de inventario consolidadas',
    type: InventoryAlertsDto,
  })
  getAlerts(
    @Query() query: InventoryAlertsQueryDto,
  ): Promise<InventoryAlertsDto> {
    return this.inventoryService.getAlerts(query.daysThreshold ?? 30);
  }

  private extractActor(req: RequestWithUser): InventoryActor | null {
    const id = req.user?.id ?? req.user?.sub;
    if (!id) {
      return null;
    }
    return {
      id,
      fullName: req.user?.fullName,
    };
  }
}

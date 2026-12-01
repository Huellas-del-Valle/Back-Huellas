import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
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
import {
  InventoryAlertsDto,
  InventoryAlertsQueryDto,
} from './dto/inventory-alerts.dto';
import { InventoryService } from './inventory.service';

@ApiTags('inventory')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'JWT faltante o inválido' })
@ApiForbiddenResponse({ description: 'Sin permisos para consultar alertas de inventario' })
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
}

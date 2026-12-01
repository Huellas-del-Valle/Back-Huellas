import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Private } from '../../auth/decorators/private.decortator';
import AuthNGuard from '../../auth/guards/auth.guard';
import { Roles } from '../../users/decorators/roles.decorator';
import { UserRole } from '../../users/enums/user-role.enum';
import { RolesGuard } from '../../users/guards/roles.guard';
import { AuthenticatedActor, BillingService } from './billing.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { InvoiceResponseDto } from './dto/invoice-response.dto';

interface RequestWithUser {
  user?: { id?: string; sub?: string; fullName?: string };
  ip?: string;
}

@ApiTags('billing')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'JWT faltante o inválido' })
@UseGuards(AuthNGuard, RolesGuard)
@Private()
@Roles(UserRole.ADMIN, UserRole.RECEPCIONISTA, UserRole.VETERINARIO)
@Controller('billing')
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @Post('invoices')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Emitir factura con deducción atómica de inventario y pagos multiformato (RF-21 / RF-22)',
    description:
      'Ejecuta en una transacción atómica: creación de factura, registro de ítems, descuento de inventario en Product y registro de pagos o crédito.',
  })
  @ApiCreatedResponse({
    description: 'Factura emitida exitosamente',
    type: InvoiceResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Balance de pagos no coincide con el total o datos inválidos',
  })
  @ApiConflictResponse({
    description: 'Inventario insuficiente para uno de los productos',
  })
  @ApiNotFoundResponse({
    description: 'Cliente o producto no encontrado',
  })
  createInvoice(
    @Body() dto: CreateInvoiceDto,
    @Request() req: RequestWithUser,
  ): Promise<InvoiceResponseDto> {
    const actor: AuthenticatedActor | null = req.user?.id || req.user?.sub
      ? {
          id: (req.user.id ?? req.user.sub) as string,
          fullName: req.user.fullName,
        }
      : null;
    return this.billingService.createInvoice(dto, actor, req.ip ?? null);
  }
}

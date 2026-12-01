import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Private } from '../../auth/decorators/private.decortator';
import AuthNGuard from '../../auth/guards/auth.guard';
import { Roles } from '../../users/decorators/roles.decorator';
import { UserRole } from '../../users/enums/user-role.enum';
import { RolesGuard } from '../../users/guards/roles.guard';
import { AuthenticatedActor } from './billing.service';
import { CreditsService } from './credits.service';
import {
  CreditPaymentResponseDto,
  RegisterCreditPaymentDto,
} from './dto/register-credit-payment.dto';

interface RequestWithUser {
  user?: { id?: string; sub?: string; fullName?: string };
  ip?: string;
}

@ApiTags('credits')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'JWT faltante o inválido' })
@UseGuards(AuthNGuard, RolesGuard)
@Private()
@Roles(UserRole.ADMIN, UserRole.RECEPCIONISTA)
@Controller('credits')
export class CreditsController {
  constructor(private readonly creditsService: CreditsService) {}

  @Post(':creditId/payments')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Registrar abono parcial o total a un crédito de cliente (RF-23)',
    description:
      'Actualiza el saldo pendiente del crédito y registra la transacción de pago con trazabilidad en auditoría.',
  })
  @ApiParam({ name: 'creditId', description: 'UUID del crédito del cliente' })
  @ApiOkResponse({
    description: 'Abono registrado exitosamente',
    type: CreditPaymentResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'El abono excede el saldo pendiente o el crédito ya está pagado',
  })
  @ApiNotFoundResponse({ description: 'Crédito no encontrado' })
  registerPayment(
    @Param('creditId', ParseUUIDPipe) creditId: string,
    @Body() dto: RegisterCreditPaymentDto,
    @Request() req: RequestWithUser,
  ): Promise<CreditPaymentResponseDto> {
    const actor: AuthenticatedActor | null = req.user?.id || req.user?.sub
      ? {
          id: (req.user.id ?? req.user.sub) as string,
          fullName: req.user.fullName,
        }
      : null;
    return this.creditsService.registerPayment(
      creditId,
      dto,
      actor,
      req.ip ?? null,
    );
  }
}

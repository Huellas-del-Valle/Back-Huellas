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
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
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
import { AuthenticatedActor } from './billing.service';
import { CashRegisterService } from './cash-register.service';
import {
  CashSessionResponseDto,
  CloseCashRegisterDto,
  OpenCashRegisterDto,
} from './dto/cash-register.dto';

interface RequestWithUser {
  user?: { id?: string; sub?: string; fullName?: string };
  ip?: string;
}

@ApiTags('cash-register')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'JWT faltante o inválido' })
@UseGuards(AuthNGuard, RolesGuard)
@Private()
@Roles(UserRole.ADMIN, UserRole.RECEPCIONISTA)
@Controller('cash-register')
export class CashRegisterController {
  constructor(private readonly cashRegisterService: CashRegisterService) {}

  @Post('open')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Abrir sesión diaria de caja (RF-24)',
    description: 'Inicia un turno de caja registrando el saldo base inicial.',
  })
  @ApiCreatedResponse({
    description: 'Sesión de caja abierta',
    type: CashSessionResponseDto,
  })
  @ApiConflictResponse({ description: 'Ya existe una sesión de caja abierta' })
  openSession(
    @Body() dto: OpenCashRegisterDto,
    @Request() req: RequestWithUser,
  ): Promise<CashSessionResponseDto> {
    const actor: AuthenticatedActor = {
      id: req.user?.id ?? req.user?.sub ?? 'system',
      fullName: req.user?.fullName,
    };
    return this.cashRegisterService.openSession(dto, actor, req.ip ?? null);
  }

  @Post('close')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Cerrar sesión diaria de caja con cálculo esperado vs declarado (RF-24)',
    description:
      'Calcula el balance esperado sumando el saldo inicial y los ingresos en efectivo de la sesión, comparándolo contra el saldo declarado.',
  })
  @ApiOkResponse({
    description: 'Sesión de caja cerrada exitosamente',
    type: CashSessionResponseDto,
  })
  @ApiNotFoundResponse({ description: 'No hay sesión de caja abierta' })
  closeSession(
    @Body() dto: CloseCashRegisterDto,
    @Request() req: RequestWithUser,
  ): Promise<CashSessionResponseDto> {
    const actor: AuthenticatedActor | null = req.user?.id || req.user?.sub
      ? {
          id: (req.user.id ?? req.user.sub) as string,
          fullName: req.user.fullName,
        }
      : null;
    return this.cashRegisterService.closeSession(dto, actor, req.ip ?? null);
  }
}

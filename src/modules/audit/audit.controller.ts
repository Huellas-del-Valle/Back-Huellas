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
import { AuditService } from './audit.service';
import { AuditLogsQueryDto } from './dto/audit-logs-query.dto';
import { PaginatedAuditLogsResponseDto } from './dto/audit-logs-response.dto';

@ApiTags('audit')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'JWT faltante o inválido' })
@ApiForbiddenResponse({ description: 'Requiere rol ADMIN' })
@UseGuards(AuthNGuard, RolesGuard)
@Private()
@Roles(UserRole.ADMIN)
@Controller('audit')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get('logs')
  @ApiOperation({
    summary: 'Consultar registros de auditoría inmutables (RF-26 / RNF-15)',
    description:
      'Retorna los registros paginados de operaciones mutables (POST, PUT, PATCH, DELETE) ordenados del más reciente al más antiguo.',
  })
  @ApiOkResponse({
    description: 'Registros de auditoría recuperados exitosamente',
    type: PaginatedAuditLogsResponseDto,
  })
  findAll(
    @Query() query: AuditLogsQueryDto,
  ): Promise<PaginatedAuditLogsResponseDto> {
    return this.auditService.findAll(query);
  }
}


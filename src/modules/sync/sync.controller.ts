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
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Private } from '../../auth/decorators/private.decortator';
import AuthNGuard from '../../auth/guards/auth.guard';
import { RolesGuard } from '../../users/guards/roles.guard';
import { SyncBatchResponseDto } from './dto/sync-batch-response.dto';
import { SyncBatchDto } from './dto/sync-batch.dto';
import { SyncService } from './sync.service';

@ApiTags('sync')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'JWT faltante o inválido' })
@UseGuards(AuthNGuard, RolesGuard)
@Private()
@Controller('sync')
export class SyncController {
  constructor(private readonly syncService: SyncService) {}

  @Post('batch')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Procesar lote de sincronización offline (RNF-08)',
    description:
      'Procesa transaccionalmente acciones registradas localmente durante contingencias offline aplicando idempotencia y resolución de conflictos basada en marcas de tiempo.',
  })
  @ApiOkResponse({
    description: 'Lote de sincronización procesado',
    type: SyncBatchResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Estructura de lote o marcas de tiempo inválidas',
  })
  processBatch(
    @Body() dto: SyncBatchDto,
    @Request() req: { user?: { id?: string; sub?: string } },
  ): Promise<SyncBatchResponseDto> {
    const userId = req.user?.id ?? req.user?.sub ?? null;
    return this.syncService.processBatch(dto, userId);
  }
}


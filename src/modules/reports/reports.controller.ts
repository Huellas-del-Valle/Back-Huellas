import { Controller, Get, Header, Query, Res, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { Private } from '../../auth/decorators/private.decortator';
import AuthNGuard from '../../auth/guards/auth.guard';
import { Roles } from '../../users/decorators/roles.decorator';
import { UserRole } from '../../users/enums/user-role.enum';
import { RolesGuard } from '../../users/guards/roles.guard';
import {
  ReportExportFormat,
  ReportExportQueryDto,
  ReportSummaryQueryDto,
} from './dto/report-summary-query.dto';
import { ReportSummaryResponseDto } from './dto/report-summary-response.dto';
import { ReportsService } from './reports.service';

@ApiTags('reports')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'JWT faltante o inválido' })
@ApiForbiddenResponse({ description: 'Sin permisos para consultar reportes' })
@UseGuards(AuthNGuard, RolesGuard)
@Private()
@Roles(UserRole.ADMIN, UserRole.VETERINARIO, UserRole.RECEPCIONISTA)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('summary')
  @ApiOperation({
    summary: 'Obtener reporte consolidado de citas, pacientes, ingresos, inventario y cartera (RF-25)',
    description:
      'Ejecuta agregaciones paralelas optimizadas con TypeORM QueryBuilder para retornar métricas consolidadas en menos de 1 segundo.',
  })
  @ApiOkResponse({
    description: 'Resumen consolidado generado exitosamente',
    type: ReportSummaryResponseDto,
  })
  getSummary(
    @Query() query: ReportSummaryQueryDto,
  ): Promise<ReportSummaryResponseDto> {
    return this.reportsService.getSummary(query);
  }

  @Get('summary/export')
  @ApiOperation({
    summary: 'Exportar reporte consolidado en formato CSV o JSON (RF-25)',
    description:
      'Genera un archivo descargable con las métricas consolidadas del rango de fechas solicitado.',
  })
  @ApiProduces('text/csv', 'application/json')
  @ApiOkResponse({ description: 'Archivo de reporte exportado exitosamente' })
  @Header('Cache-Control', 'no-store')
  async exportSummary(
    @Query() query: ReportExportQueryDto,
    @Res() res: Response,
  ): Promise<void> {
    const format = query.format ?? ReportExportFormat.CSV;

    if (format === ReportExportFormat.JSON) {
      const summary = await this.reportsService.getSummary(query);
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="report-summary.json"');
      res.status(200).send(JSON.stringify(summary, null, 2));
      return;
    }

    const csv = await this.reportsService.exportSummaryCsv(query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="report-summary.csv"');
    res.status(200).send(csv);
  }
}


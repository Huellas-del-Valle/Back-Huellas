import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Request
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags
} from '@nestjs/swagger';
import { Roles } from '../../users/decorators/roles.decorator';
import { UserRole } from '../../users/enums/user-role.enum';
import { CreateRecordDto } from './dto/record.dto';
import { Record } from './entities/record.entity';
import { RecordsService } from './record.service';

@ApiTags('Historias Clínicas')
@ApiBearerAuth()
@Controller('medical-records')
export class RecordsController {
  constructor(
    private readonly recordsService: RecordsService
) {}

  @Post()
  @Roles(UserRole.VETERINARIO)
  @ApiOperation({
    summary: 'Registrar nueva atención médica (Inmutable / Append-Only)',
    description: 'Crea un registro clínico vinculado indisolublemente al paciente y al veterinario autenticado. Exclusivo para rol VETERINARIO',
  })
  @ApiCreatedResponse({ description: 'Atención médica registrada y auditada correctamente.', type: Record })
  @ApiForbiddenResponse({ description: 'Acceso denegado. Solo veterinarios autorizados pueden crear registros' })
  @ApiNotFoundResponse({ description: 'Paciente no encontrado' })
  async create( @Body() createMedicalRecordDto: CreateRecordDto, @Request() req: any): Promise<Record> {
    return this.recordsService.create(createMedicalRecordDto, req.user);
  }

  @Get('pet/:petId')
  @Roles(UserRole.VETERINARIO, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Consultar historial médico de un paciente',
    description:
      'Retorna las atenciones médicas ordenadas cronológicamente de más reciente a más antigua (createdAt DESC) y registra auditoría de acceso.',
  })
  @ApiParam({ name: 'petId', description: 'UUID de la mascota', example: '550e8400-e29b-41d4-a716-446655440000' })
  @ApiOkResponse({ description: 'Historial clínico recuperado exitosamente', type: [Record] })
  @ApiForbiddenResponse({ description: 'Sin permisos para ver este historial' })
  @ApiNotFoundResponse({ description: 'Paciente no encontrado' })
  async findByPet( @Param('petId', ParseUUIDPipe) petId: string, @Request() req: any ): Promise<Record[]> {
    return this.recordsService.findByPet(petId, req.user);
  }

}
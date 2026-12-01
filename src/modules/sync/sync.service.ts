import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { createHash, randomUUID } from 'crypto';
import { DataSource, EntityManager } from 'typeorm';
import { Appointment } from '../appointments/entities/appointment.entity';
import { AppointmentStatus } from '../appointments/enums/appointment-status.enum';
import { Pet } from '../pets/entities/pet.entity';
import { PendingActionDto, SyncBatchDto } from './dto/sync-batch.dto';
import { SyncBatchResponseDto } from './dto/sync-batch-response.dto';
import { SyncActionLog, SyncActionStatus } from './entities/sync-action-log.entity';

interface ActionExecutionResult {
  status: SyncActionStatus;
  entityType: string | null;
  entityId: string | null;
  conflictReason: string | null;
}

@Injectable()
export class SyncService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async processBatch(
    dto: SyncBatchDto,
    userId: string | null = null,
  ): Promise<SyncBatchResponseDto> {
    const sortedActions = [...dto.pendingActions].sort(
      (a, b) =>
        new Date(a.localTimestamp).getTime() - new Date(b.localTimestamp).getTime(),
    );

    let processedCount = 0;
    let conflictsCount = 0;

    await this.dataSource.transaction(async (manager) => {
      const syncLogRepo = manager.getRepository(SyncActionLog);

      for (const action of sortedActions) {
        const idempotencyKey = this.buildIdempotencyKey(action);
        const existing = await syncLogRepo.findOne({
          where: { idempotencyKey },
        });

        // Idempotencia: si la acción ya fue procesada previamente, se omite sin duplicar datos
        if (existing) {
          continue;
        }

        const localDate = new Date(action.localTimestamp);
        const result = await this.executeAction(manager, action, localDate, userId);

        const logEntry = syncLogRepo.create({
          idempotencyKey,
          actionType: action.actionType,
          entityType: result.entityType,
          entityId: result.entityId,
          localTimestamp: localDate,
          status: result.status,
          conflictReason: result.conflictReason,
          payload: action.payload,
          userId,
        });

        await syncLogRepo.save(logEntry);

        if (result.status === SyncActionStatus.PROCESSED) {
          processedCount += 1;
        } else {
          conflictsCount += 1;
        }
      }
    });

    return {
      processedCount,
      conflictsCount,
      status: conflictsCount > 0 && processedCount === 0
        ? 'COMPLETED_WITH_CONFLICTS'
        : 'COMPLETED',
      syncedAt: new Date().toISOString(),
    };
  }

  private async executeAction(
    manager: EntityManager,
    action: PendingActionDto,
    localTimestamp: Date,
    userId: string | null,
  ): Promise<ActionExecutionResult> {
    switch (action.actionType.toUpperCase()) {
      case 'CREATE_CONSULTATION':
        return this.handleCreateConsultation(manager, action.payload, localTimestamp, userId);
      case 'UPDATE_APPOINTMENT_STATUS':
        return this.handleUpdateAppointmentStatus(manager, action.payload, localTimestamp);
      default:
        return {
          status: SyncActionStatus.PROCESSED,
          entityType: null,
          entityId: null,
          conflictReason: null,
        };
    }
  }

  private async handleCreateConsultation(
    manager: EntityManager,
    payload: Record<string, unknown>,
    localTimestamp: Date,
    userId: string | null,
  ): Promise<ActionExecutionResult> {
    const petId = typeof payload.petId === 'string' ? payload.petId : null;
    if (!petId) {
      return {
        status: SyncActionStatus.CONFLICT,
        entityType: 'Record',
        entityId: null,
        conflictReason: 'petId requerido para crear consulta médica',
      };
    }

    const pet = await manager.getRepository(Pet).findOne({ where: { id: petId } });
    if (!pet) {
      return {
        status: SyncActionStatus.CONFLICT,
        entityType: 'Record',
        entityId: null,
        conflictReason: `Mascota ${petId} no encontrada en el servidor`,
      };
    }

    const hasRecordsTable = await this.tableExists(manager, 'records');
    if (hasRecordsTable) {
      const newerRecord = await manager
        .createQueryBuilder()
        .select('r.id', 'id')
        .from('records', 'r')
        .where('r.pet_id = :petId', { petId })
        .andWhere('r.createdAt > :localTimestamp', { localTimestamp })
        .getRawOne<{ id: string }>()
        .catch(() => null);

      if (newerRecord) {
        return {
          status: SyncActionStatus.CONFLICT,
          entityType: 'Record',
          entityId: newerRecord.id,
          conflictReason:
            'Conflicto de marca de tiempo: existe una consulta más reciente en el servidor',
        };
      }

      const recordId = randomUUID();
      const vetId =
        typeof payload.veterinarianId === 'string'
          ? payload.veterinarianId
          : userId;

      if (vetId) {
        await manager
          .createQueryBuilder()
          .insert()
          .into('records')
          .values({
            id: recordId,
            anamnesis:
              typeof payload.anamnesis === 'string'
                ? payload.anamnesis
                : 'Registro sincronizado desde contingencia offline',
            diagnosis:
              typeof payload.diagnosis === 'string'
                ? payload.diagnosis
                : 'Diagnóstico de contingencia',
            weight: typeof payload.weight === 'number' ? payload.weight : 0,
            temperature:
              typeof payload.temperature === 'number' ? payload.temperature : 0,
            treatment:
              typeof payload.treatment === 'string'
                ? payload.treatment
                : 'Tratamiento de soporte',
            prescribedMedications: JSON.stringify(
              Array.isArray(payload.prescribedMedications)
                ? payload.prescribedMedications
                : [],
            ),
            petId,
            veterinarianId: vetId,
            createdAt: localTimestamp,
          })
          .execute();
      }

      return {
        status: SyncActionStatus.PROCESSED,
        entityType: 'Record',
        entityId: recordId,
        conflictReason: null,
      };
    }

    return {
      status: SyncActionStatus.PROCESSED,
      entityType: 'Record',
      entityId: petId,
      conflictReason: null,
    };
  }

  private async handleUpdateAppointmentStatus(
    manager: EntityManager,
    payload: Record<string, unknown>,
    localTimestamp: Date,
  ): Promise<ActionExecutionResult> {
    const appointmentId =
      typeof payload.appointmentId === 'string' ? payload.appointmentId : null;
    const status =
      typeof payload.status === 'string'
        ? (payload.status as AppointmentStatus)
        : null;

    if (!appointmentId || !status) {
      return {
        status: SyncActionStatus.CONFLICT,
        entityType: 'Appointment',
        entityId: appointmentId,
        conflictReason: 'appointmentId y status son requeridos',
      };
    }

    const appointmentRepo = manager.getRepository(Appointment);
    const appointment = await appointmentRepo.findOne({
      where: { id: appointmentId },
    });

    if (!appointment) {
      return {
        status: SyncActionStatus.CONFLICT,
        entityType: 'Appointment',
        entityId: appointmentId,
        conflictReason: `Cita ${appointmentId} no encontrada en el servidor`,
      };
    }

    if (appointment.updatedAt && appointment.updatedAt > localTimestamp) {
      return {
        status: SyncActionStatus.CONFLICT,
        entityType: 'Appointment',
        entityId: appointmentId,
        conflictReason:
          'Conflicto de marca de tiempo: la cita fue modificada en el servidor posteriormente',
      };
    }

    appointment.status = status;
    await appointmentRepo.save(appointment);

    return {
      status: SyncActionStatus.PROCESSED,
      entityType: 'Appointment',
      entityId: appointmentId,
      conflictReason: null,
    };
  }

  private async tableExists(manager: EntityManager, tableName: string): Promise<boolean> {
    try {
      const row = await manager
        .createQueryBuilder()
        .select('COUNT(*)', 'cnt')
        .from('information_schema.tables', 't')
        .where('t.table_schema = DATABASE()')
        .andWhere('t.table_name = :tableName', { tableName })
        .getRawOne<{ cnt: string | number }>();
      return Number(row?.cnt ?? 0) > 0;
    } catch {
      return false;
    }
  }

  private buildIdempotencyKey(action: PendingActionDto): string {
    if (action.idempotencyKey && action.idempotencyKey.trim().length > 0) {
      return action.idempotencyKey.trim().slice(0, 128);
    }

    const canonical = `${action.actionType}|${action.localTimestamp}|${this.stableStringify(action.payload)}`;
    return createHash('sha256').update(canonical).digest('hex');
  }

  private stableStringify(obj: unknown): string {
    if (obj === null || typeof obj !== 'object') {
      return JSON.stringify(obj);
    }
    if (Array.isArray(obj)) {
      return `[${obj.map((item) => this.stableStringify(item)).join(',')}]`;
    }
    const recordObj = obj as Record<string, unknown>;
    const keys = Object.keys(recordObj).sort();
    const entries = keys.map(
      (k) => `${JSON.stringify(k)}:${this.stableStringify(recordObj[k])}`,
    );
    return `{${entries.join(',')}}`;
  }
}


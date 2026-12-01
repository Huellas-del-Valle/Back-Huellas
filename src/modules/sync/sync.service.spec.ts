import { Test, TestingModule } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { Appointment } from '../appointments/entities/appointment.entity';
import { AppointmentStatus } from '../appointments/enums/appointment-status.enum';
import { Pet } from '../pets/entities/pet.entity';
import { SyncActionLog } from './entities/sync-action-log.entity';
import { SyncService } from './sync.service';

describe('SyncService', () => {
  let service: SyncService;

  let syncLogStore: Map<string, SyncActionLog>;
  let mockPetRepo: { findOne: jest.Mock };
  let mockAppointmentRepo: { findOne: jest.Mock; save: jest.Mock };
  let mockSyncLogRepo: {
    findOne: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
  };
  let mockManager: {
    getRepository: jest.Mock;
    createQueryBuilder: jest.Mock;
  };

  beforeEach(async () => {
    syncLogStore = new Map();

    mockPetRepo = {
      findOne: jest.fn().mockResolvedValue({ id: 'uuid-v4-pet', name: 'Max' }),
    };

    mockAppointmentRepo = {
      findOne: jest.fn(),
      save: jest.fn((entity) => Promise.resolve(entity)),
    };

    mockSyncLogRepo = {
      findOne: jest.fn(({ where: { idempotencyKey } }: { where: { idempotencyKey: string } }) =>
        Promise.resolve(syncLogStore.get(idempotencyKey) ?? null),
      ),
      create: jest.fn((data: Partial<SyncActionLog>) => data as SyncActionLog),
      save: jest.fn((entity: SyncActionLog) => {
        syncLogStore.set(entity.idempotencyKey, entity);
        return Promise.resolve(entity);
      }),
    };

    mockManager = {
      getRepository: jest.fn((entity) => {
        if (entity === SyncActionLog) return mockSyncLogRepo;
        if (entity === Pet) return mockPetRepo;
        if (entity === Appointment) return mockAppointmentRepo;
        return null;
      }),
      createQueryBuilder: jest.fn(() => ({
        select: jest.fn().mockReturnThis(),
        from: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getRawOne: jest.fn().mockResolvedValue({ cnt: 0 }),
      })),
    };

    const mockDataSource = {
      transaction: jest.fn(async (cb: (manager: unknown) => Promise<void>) =>
        cb(mockManager),
      ),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SyncService,
        { provide: getDataSourceToken(), useValue: mockDataSource },
      ],
    }).compile();

    service = module.get<SyncService>(SyncService);
  });

  it('should process offline CREATE_CONSULTATION batch and return COMPLETED', async () => {
    const result = await service.processBatch(
      {
        pendingActions: [
          {
            actionType: 'CREATE_CONSULTATION',
            localTimestamp: '2026-10-21T18:00:00Z',
            payload: {
              petId: 'uuid-v4-pet',
              diagnosis: 'Diagnóstico de contingencia',
              treatment: 'Tratamiento de soporte',
            },
          },
        ],
      },
      'vet-uuid-1',
    );

    expect(result.processedCount).toBe(1);
    expect(result.conflictsCount).toBe(0);
    expect(result.status).toBe('COMPLETED');
    expect(result.syncedAt).toBeDefined();
  });

  it('should enforce idempotency and skip duplicate actions', async () => {
    const batch = {
      pendingActions: [
        {
          actionType: 'CREATE_CONSULTATION',
          localTimestamp: '2026-10-21T18:00:00Z',
          payload: {
            petId: 'uuid-v4-pet',
            diagnosis: 'Diagnóstico duplicado',
            treatment: 'Soporte',
          },
        },
      ],
    };

    const first = await service.processBatch(batch, 'vet-uuid-1');
    const second = await service.processBatch(batch, 'vet-uuid-1');

    expect(first.processedCount).toBe(1);
    expect(second.processedCount).toBe(0);
    expect(second.conflictsCount).toBe(0);
    expect(mockSyncLogRepo.save).toHaveBeenCalledTimes(1);
  });

  it('should detect timestamp conflict when server appointment was updated later', async () => {
    mockAppointmentRepo.findOne.mockResolvedValue({
      id: 'appt-1',
      status: AppointmentStatus.PENDIENTE,
      updatedAt: new Date('2026-10-21T19:00:00Z'),
    });

    const result = await service.processBatch({
      pendingActions: [
        {
          actionType: 'UPDATE_APPOINTMENT_STATUS',
          localTimestamp: '2026-10-21T18:00:00Z',
          payload: {
            appointmentId: 'appt-1',
            status: AppointmentStatus.ATENDIDA,
          },
        },
      ],
    });

    expect(result.processedCount).toBe(0);
    expect(result.conflictsCount).toBe(1);
    expect(result.status).toBe('COMPLETED_WITH_CONFLICTS');
    expect(mockAppointmentRepo.save).not.toHaveBeenCalled();
  });
});


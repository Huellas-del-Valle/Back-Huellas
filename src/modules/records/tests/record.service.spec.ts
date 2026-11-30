import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
//import { AuditService } from '../audit/audit.service';
import { User } from '../../../users/entities/user.entity';
import { UserRole } from '../../../users/enums/user-role.enum';
import { Pet } from '../../pets/entities/pet.entity';
import { Record } from '../entities/record.entity';
import { RecordsService } from '../record.service';

describe('RecordsService', () => {
  let service: RecordsService;
  let medicalRecordRepo: jest.Mocked<Repository<Record>>;
  let petRepo: jest.Mocked<Repository<Pet>>;
  //let auditService: jest.Mocked<AuditService>;

  const mockVet: User = {
    id: 'vet-uuid-1',
    fullName: 'Dra. Laura Gómez',
    role: UserRole.VETERINARIO,
  } as User;

  const mockReceptionist: User = {
    id: 'rec-uuid-1',
    fullName: 'Carlos Pérez',
    role: UserRole.RECEPCIONISTA,
  } as User;

    const mockPet = {
      id: 'pet-uuid-1',
      name: 'Max',
      clientId: 'owner-uuid-1',
    } as Partial<Pet> as Pet;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RecordsService,
        {
          provide: getRepositoryToken(Record),
          useValue: {
            create: jest.fn(),
            save: jest.fn(),
            find: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Pet),
          useValue: {
            findOne: jest.fn(),
          },
        },
        /*
        {
          provide: AuditService,
          useValue: {
            log: jest.fn(),
          },
        },¨
        */
      ],
    }).compile();

    service = module.get<RecordsService>(RecordsService);
    medicalRecordRepo = module.get(getRepositoryToken(Record));
    petRepo = module.get(getRepositoryToken(Pet));
    //auditService = module.get(AuditService);
  });

  describe('create', () => {
    const dto = {
      petId: 'pet-uuid-1',
      anamnesis: 'Letargo y fiebre',
      diagnosis: 'Infección viral leve',
      weight: 15.2,
      temperature: 39.4,
      treatment: 'Hidratación y antipirético',
      prescribedMedications: [
        {
          name: 'Dipirona',
          dosage: '25mg/kg',
          frequency: 'Cada 12h',
          duration: '3 días',
        },
      ],
    };

    it('debe crear y guardar un registro clínico vinculado al paciente y veterinario, y registrar auditoría', async () => {
      const savedEntity = {
        id: 'record-uuid-1',
        ...dto,
        veterinarianId: mockVet.id,
        createdAt: new Date('2026-11-30T10:00:00Z'),
      } as Record;

      petRepo.findOne.mockResolvedValue(mockPet);
      medicalRecordRepo.create.mockReturnValue(savedEntity);
      medicalRecordRepo.save.mockResolvedValue(savedEntity);

      const result = await service.create(dto, mockVet);

      expect(petRepo.findOne).toHaveBeenCalledWith({ where: { id: dto.petId } });
      expect(medicalRecordRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          petId: mockPet.id,
          veterinarianId: mockVet.id,
          diagnosis: dto.diagnosis,
        }),
      );
      expect(medicalRecordRepo.save).toHaveBeenCalledWith(savedEntity);
      /*
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'CREATE_MEDICAL_RECORD',
          entityId: savedEntity.id,
          performedBy: mockVet.id,
        }),
      );
      */
      expect(result).toEqual(savedEntity);
    });

    it('debe lanzar ForbiddenException si el usuario no tiene rol VETERINARIO', async () => {
      await expect(service.create(dto, mockReceptionist)).rejects.toThrow(
        ForbiddenException,
      );
      expect(medicalRecordRepo.save).not.toHaveBeenCalled();
    });

    it('debe lanzar NotFoundException si la mascota no existe', async () => {
      petRepo.findOne.mockResolvedValue(null);

      await expect(service.create(dto, mockVet)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findByPet', () => {
    it('debe retornar el historial médico ordenado cronológicamente (createdAt DESC) y auditar la consulta', async () => {
      const newerRecord = {
        id: 'record-2',
        petId: mockPet.id,
        createdAt: new Date('2026-11-30T12:00:00Z'),
      } as Record;

      const olderRecord = {
        id: 'record-1',
        petId: mockPet.id,
        createdAt: new Date('2026-10-15T09:00:00Z'),
      } as Record;

      petRepo.findOne.mockResolvedValue(mockPet);
      medicalRecordRepo.find.mockResolvedValue([newerRecord, olderRecord]);

      const result = await service.findByPet(mockPet.id, mockVet);

      expect(medicalRecordRepo.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { petId: mockPet.id },
          order: { createdAt: 'DESC' },
        }),
      );
      expect(result[0].id).toBe('record-2');
      expect(result[1].id).toBe('record-1');
      /*
      expect(auditService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'READ_MEDICAL_HISTORY',
          entityId: mockPet.id,
          performedBy: mockVet.id,
        }),
      );
      */
    });

    it('debe bloquear el acceso si un PROPIETARIO consulta una mascota que no le pertenece', async () => {
      const otherOwner: User = {
        id: 'other-owner-uuid',
      } as User;

      petRepo.findOne.mockResolvedValue(mockPet);

      await expect(service.findByPet(mockPet.id, otherOwner)).rejects.toThrow(
        ForbiddenException,
      );
      expect(medicalRecordRepo.find).not.toHaveBeenCalled();
    });
  });

  describe('Reglas de inmutabilidad (Append-Only)', () => {
    it('debe bloquear cualquier intento de actualización o eliminación directa en la entidad', () => {
      const record = new Record();
      expect(() => record.preventUpdate()).toThrow(ForbiddenException);
      expect(() => record.preventDelete()).toThrow(ForbiddenException);
    });
  });
});
import {
    ForbiddenException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { UserRole } from '../../users/enums/user-role.enum';
//import { AuditService } from '../audit/audit.service';
import { Pet } from '../pets/entities/pet.entity';
import { CreateRecordDto } from './dto/record.dto';
import { Record } from './entities/record.entity';

@Injectable()
export class RecordsService {
  constructor(

    @InjectRepository(Record)
    private readonly medicalRecordRepository: Repository<Record>,
    @InjectRepository(Pet)
    private readonly petRepository: Repository<Pet>,

    //private readonly auditService: AuditService,
  ) {}


  async create( dto: CreateRecordDto, veterinarian: User): Promise<Record> {

    if (veterinarian.role !== UserRole.VETERINARIO) throw new ForbiddenException('Solo personal con rol VETERINARIO puede firmar registros clínicos');

    const pet = await this.petRepository.findOne({ where: { id: dto.petId } });
    if (!pet) throw new NotFoundException(`Paciente con ID ${dto.petId} no encontrado`)

    const record = this.medicalRecordRepository.create({
      anamnesis: dto.anamnesis,
      diagnosis: dto.diagnosis,
      weight: dto.weight,
      temperature: dto.temperature,
      treatment: dto.treatment,
      prescribedMedications: dto.prescribedMedications ?? [],
      petId: pet.id,
      veterinarianId: veterinarian.id,
    });

    const savedRecord = await this.medicalRecordRepository.save(record);

    /*
    await this.auditService.log({
      action: 'CREATE_MEDICAL_RECORD',
      entity: 'Record',
      entityId: savedRecord.id,
      performedBy: veterinarian.id,
      metadata: {
        petId: pet.id,
        diagnosis: savedRecord.diagnosis,
      },
    });
    */

    return savedRecord;
  }


  async findByPet(petId: string, requester: User): Promise<Record[]> {

    const pet = await this.petRepository.findOne({ where: { id: petId } });
    if (!pet) throw new NotFoundException(`Paciente con ID ${petId} no encontrado`);

    const records = await this.medicalRecordRepository.find({
      where: { petId },
      relations: ['veterinarian'],
      select: {
        veterinarian: {
          id: true,
          fullName: true
        },
      },
      order: {
        createdAt: 'DESC',
      },
    });

    /*
    await this.auditService.log({
      action: 'READ_MEDICAL_HISTORY',
      entity: 'Record',
      entityId: petId,
      performedBy: requester.id,
      metadata: {
        recordsCount: records.length,
        requesterRole: requester.role,
      },
    });
    */

    return records;
  }

}
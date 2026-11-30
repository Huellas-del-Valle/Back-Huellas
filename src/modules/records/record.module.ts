import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
//import { AuditModule } from '../audit/audit.module';
import { Pet } from '../pets/entities/pet.entity';
import { Record } from './entities/record.entity';
import { RecordsController } from './record.controller';
import { RecordsService } from './record.service';


@Module({
  imports: [
    TypeOrmModule.forFeature([Record, Pet]),
    //AuditModule
],
  controllers: [RecordsController],
  providers: [RecordsService],
  exports: [RecordsService],
})
export class MedicalRecordsModule {}
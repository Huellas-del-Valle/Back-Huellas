import { ForbiddenException } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import {
    BeforeRemove,
    BeforeSoftRemove,
    BeforeUpdate,
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../../users/entities/user.entity';
import { Pet } from '../../pets/entities/pet.entity';


export interface PrescribedMedication {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
}

@Entity('records')
export class Record {
  @ApiProperty({ example: 'd290f1ee-6c54-4b01-90e6-d701748f0851' })
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ApiProperty({ description: 'Anamnesis y síntomas observados en consulta' })
  @Column({ type: 'text', update: false })
  anamnesis: string;

  @ApiProperty({ description: 'Diagnóstico clínico definitivo o presuntivo' })
  @Column({ type: 'text', update: false })
  diagnosis: string;

  @ApiProperty({ example: 14.5, description: 'Peso del paciente en kg' })
  @Column({ type: 'decimal', precision: 5, scale: 2, update: false })
  weight: number;

  @ApiProperty({ example: 38.5, description: 'Temperatura corporal en °C' })
  @Column({ type: 'decimal', precision: 4, scale: 1, update: false })
  temperature: number;

  @ApiProperty({ description: 'Plan terapéutico y procedimientos realizados' })
  @Column({ type: 'text', update: false })
  treatment: string;

  @ApiProperty({
    description: 'Lista de medicamentos prescritos',
    example: [
      {
        name: 'Amoxicilina + Ácido Clavulánico',
        dosage: '250mg',
        frequency: 'Cada 12 horas',
        duration: '7 días',
      },
    ],
  })
  @Column({ type: 'json', update: false })
  prescribedMedications: PrescribedMedication[];

  @ApiProperty({ description: 'Fecha exacta de creación (Inmutable)' })
  @CreateDateColumn({ type: 'datetime', update: false })
  createdAt: Date;


  //// Relaciones

  @ManyToOne(() => Pet, (pet) => pet.record, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'pet_id' })
  pet: Pet;

  @Column({ name: 'pet_id', type: 'varchar', length: 36, update: false })
  petId: string;

  @ManyToOne(() => User, (user) => user.record, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'veterinarian_id' })
  veterinarian: User;

  @Column({
    name: 'veterinarian_id',
    type: 'varchar',
    length: 36,
    update: false,
  })
  veterinarianId: string;


  ///////// Regla

  @BeforeUpdate()
  preventUpdate() {
    throw new ForbiddenException(
      'Violación de integridad (RNF-03): Los registros clínicos son inmutables (append-only) y no pueden ser modificados.',
    );
  }

  @BeforeRemove()
  @BeforeSoftRemove()
  preventDelete() {
    throw new ForbiddenException(
      'Violación de integridad (RNF-03): Los registros clínicos no pueden ser eliminados.',
    );
  }
}
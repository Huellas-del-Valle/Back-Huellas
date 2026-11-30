import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
    IsArray,
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsPositive,
    IsString,
    IsUUID,
    Max,
    Min,
    ValidateNested,
} from 'class-validator';

export class MedicationDto {
  @ApiProperty({ example: 'Meloxicam' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: '1.5 mg' })
  @IsString()
  @IsNotEmpty()
  dosage: string;

  @ApiProperty({ example: 'Cada 24 horas' })
  @IsString()
  @IsNotEmpty()
  frequency: string;

  @ApiProperty({ example: '5 días' })
  @IsString()
  @IsNotEmpty()
  duration: string;
}

export class CreateRecordDto {
  @ApiProperty({
    description: 'UUID del paciente (mascota)',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsUUID()
  @IsNotEmpty()
  petId: string;

  @ApiProperty({
    description: 'Anamnesis y síntomas reportados o hallados',
    example: 'Paciente presenta decaimiento, anorexia de 24h y vómito bilioso.',
  })
  @IsString()
  @IsNotEmpty()
  anamnesis: string;

  @ApiProperty({
    description: 'Diagnóstico clínico',
    example: 'Gastroenteritis aguda no infecciosa.',
  })
  @IsString()
  @IsNotEmpty()
  diagnosis: string;

  @ApiProperty({
    description: 'Peso actual en kilogramos',
    example: 12.4,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  weight: number;

  @ApiProperty({
    description: 'Temperatura corporal en grados Celsius',
    example: 38.7,
  })
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(30.0)
  @Max(45.0)
  temperature: number;

  @ApiProperty({
    description: 'Tratamiento aplicado y recomendaciones',
    example: 'Fluidoterapia IV Ringer Lactato y dieta blanda por 48 horas.',
  })
  @IsString()
  @IsNotEmpty()
  treatment: string;

  @ApiPropertyOptional({
    description: 'Medicamentos formulados',
    type: [MedicationDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MedicationDto)
  prescribedMedications?: MedicationDto[];
}
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaymentMethod } from '../enums/billing.enums';

export class CreateInvoiceItemDto {
  @ApiProperty({ example: 'uuid-v4-prod' })
  @IsUUID()
  productId: string;

  @ApiProperty({ example: 2, minimum: 1 })
  @IsInt()
  @Min(1)
  quantity: number;

  @ApiProperty({ example: 45000, minimum: 0.01 })
  @IsNumber()
  @IsPositive()
  unitPrice: number;
}

export class CreateInvoicePaymentDto {
  @ApiProperty({ enum: PaymentMethod, example: PaymentMethod.EFECTIVO })
  @IsEnum(PaymentMethod)
  method: PaymentMethod;

  @ApiProperty({ example: 90000, minimum: 0.01 })
  @IsNumber()
  @IsPositive()
  amount: number;

  @ApiPropertyOptional({ example: 'REF-12345' })
  @IsOptional()
  @IsString()
  reference?: string;
}

export class CreateInvoiceDto {
  @ApiProperty({ example: 'uuid-v4-client' })
  @IsUUID()
  clientId: string;

  @ApiProperty({ type: [CreateInvoiceItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateInvoiceItemDto)
  items: CreateInvoiceItemDto[];

  @ApiProperty({ type: [CreateInvoicePaymentDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateInvoicePaymentDto)
  payments: CreateInvoicePaymentDto[];
}

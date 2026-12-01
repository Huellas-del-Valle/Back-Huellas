import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNumber, IsOptional, IsPositive, IsString } from 'class-validator';
import { CreditStatus, PaymentMethod } from '../enums/billing.enums';

export class RegisterCreditPaymentDto {
  @ApiProperty({ enum: PaymentMethod, example: PaymentMethod.EFECTIVO })
  @IsEnum(PaymentMethod)
  method: PaymentMethod;

  @ApiProperty({ example: 30000, minimum: 0.01 })
  @IsNumber()
  @IsPositive()
  amount: number;

  @ApiPropertyOptional({ example: 'ABONO-001' })
  @IsOptional()
  @IsString()
  reference?: string;
}

export class CreditPaymentResponseDto {
  @ApiProperty({ example: 'uuid-v4-credit' })
  creditId: string;

  @ApiProperty({ example: 'uuid-v4-payment' })
  paymentId: string;

  @ApiProperty({ example: 90000 })
  initialAmount: number;

  @ApiProperty({ example: 30000 })
  paidAmount: number;

  @ApiProperty({ example: 60000 })
  remainingBalance: number;

  @ApiProperty({ enum: CreditStatus, example: CreditStatus.PARCIAL })
  status: CreditStatus;

  @ApiProperty({ example: '2026-10-21T14:00:00.000Z' })
  paidAt: string;
}

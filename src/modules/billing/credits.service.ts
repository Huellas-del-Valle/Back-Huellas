import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { AuthenticatedActor } from './billing.service';
import {
  CreditPaymentResponseDto,
  RegisterCreditPaymentDto,
} from './dto/register-credit-payment.dto';
import { CashRegisterSession } from './entities/cash-register-session.entity';
import { CustomerCredit } from './entities/customer-credit.entity';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import {
  CashSessionStatus,
  CreditStatus,
  PaymentMethod,
} from './enums/billing.enums';

@Injectable()
export class CreditsService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly auditService: AuditService,
  ) {}

  async registerPayment(
    creditId: string,
    dto: RegisterCreditPaymentDto,
    actor: AuthenticatedActor | null = null,
    ipAddress: string | null = null,
  ): Promise<CreditPaymentResponseDto> {
    if (dto.method === PaymentMethod.CREDITO) {
      throw new BadRequestException(
        'No se puede abonar un crédito utilizando el método CREDITO.',
      );
    }

    const { credit, payment } = await this.dataSource.transaction(
      async (manager) => {
        const creditRepo = manager.getRepository(CustomerCredit);
        const paymentRepo = manager.getRepository(PaymentTransaction);
        const sessionRepo = manager.getRepository(CashRegisterSession);

        const foundCredit = await creditRepo.findOne({
          where: { id: creditId },
          lock: { mode: 'pessimistic_write' },
        });

        if (!foundCredit) {
          throw new NotFoundException(`Crédito ${creditId} no encontrado.`);
        }

        const currentBalance = Number(foundCredit.balance);
        if (foundCredit.status === CreditStatus.PAGADO || currentBalance <= 0) {
          throw new BadRequestException('Este crédito ya se encuentra pagado.');
        }

        if (dto.amount > currentBalance + 0.001) {
          throw new BadRequestException(
            `El abono (${dto.amount}) excede el saldo pendiente (${currentBalance}).`,
          );
        }

        const openSession = await sessionRepo.findOne({
          where: { status: CashSessionStatus.ABIERTA },
        });

        const newPaidAmount = Number(foundCredit.paidAmount) + Number(dto.amount);
        const newBalance = Math.max(0, Number((currentBalance - dto.amount).toFixed(2)));

        foundCredit.paidAmount = newPaidAmount;
        foundCredit.balance = newBalance;
        foundCredit.status =
          newBalance === 0 ? CreditStatus.PAGADO : CreditStatus.PARCIAL;

        const savedCredit = await creditRepo.save(foundCredit);

        const paymentEntity = paymentRepo.create({
          invoiceId: foundCredit.invoiceId,
          creditId: foundCredit.id,
          cashSessionId: openSession?.id ?? null,
          method: dto.method,
          amount: dto.amount,
          reference: dto.reference ?? null,
          recordedById: actor?.id ?? null,
        });
        const savedPayment = await paymentRepo.save(paymentEntity);

        return { credit: savedCredit, payment: savedPayment };
      },
    );

    this.auditService.logAsync({
      userId: actor?.id ?? null,
      action: 'REGISTER_CREDIT_PAYMENT',
      endpoint: `/api/v1/credits/${creditId}/payments`,
      requestPayload: {
        creditId,
        paymentId: payment.id,
        method: dto.method,
        amount: dto.amount,
        remainingBalance: credit.balance,
      },
      ipAddress,
    });

    return {
      creditId: credit.id,
      paymentId: payment.id,
      initialAmount: Number(credit.initialAmount),
      paidAmount: Number(credit.paidAmount),
      remainingBalance: Number(credit.balance),
      status: credit.status,
      paidAt: payment.createdAt.toISOString(),
    };
  }
}

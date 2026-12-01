import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { AuthenticatedActor } from './billing.service';
import {
  CashSessionResponseDto,
  CloseCashRegisterDto,
  OpenCashRegisterDto,
} from './dto/cash-register.dto';
import { CashRegisterSession } from './entities/cash-register-session.entity';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { CashSessionStatus, PaymentMethod } from './enums/billing.enums';

@Injectable()
export class CashRegisterService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly auditService: AuditService,
  ) {}

  async openSession(
    dto: OpenCashRegisterDto,
    actor: AuthenticatedActor,
    ipAddress: string | null = null,
  ): Promise<CashSessionResponseDto> {
    const saved = await this.dataSource.transaction(async (manager) => {
      const sessionRepo = manager.getRepository(CashRegisterSession);
      const existingOpen = await sessionRepo.findOne({
        where: { status: CashSessionStatus.ABIERTA },
      });

      if (existingOpen) {
        throw new ConflictException(
          `Ya existe una sesión de caja abierta (${existingOpen.id}).`,
        );
      }

      const session = sessionRepo.create({
        openedById: actor.id,
        openingBalance: dto.openingBalance,
        expectedBalance: dto.openingBalance,
        status: CashSessionStatus.ABIERTA,
        notes: dto.notes ?? null,
      });

      return sessionRepo.save(session);
    });

    this.auditService.logAsync({
      userId: actor.id,
      action: 'OPEN_CASH_REGISTER',
      endpoint: '/api/v1/cash-register/open',
      requestPayload: {
        sessionId: saved.id,
        openingBalance: dto.openingBalance,
      },
      ipAddress,
    });

    return this.toResponse(saved);
  }

  async closeSession(
    dto: CloseCashRegisterDto,
    actor: AuthenticatedActor | null = null,
    ipAddress: string | null = null,
  ): Promise<CashSessionResponseDto> {
    const closed = await this.dataSource.transaction(async (manager) => {
      const sessionRepo = manager.getRepository(CashRegisterSession);
      const paymentRepo = manager.getRepository(PaymentTransaction);

      const session = dto.sessionId
        ? await sessionRepo.findOne({
            where: { id: dto.sessionId, status: CashSessionStatus.ABIERTA },
            lock: { mode: 'pessimistic_write' },
          })
        : await sessionRepo.findOne({
            where: { status: CashSessionStatus.ABIERTA },
            lock: { mode: 'pessimistic_write' },
          });

      if (!session) {
        throw new NotFoundException(
          'No se encontró una sesión de caja abierta para cerrar.',
        );
      }

      const cashRow = await paymentRepo
        .createQueryBuilder('pt')
        .select('COALESCE(SUM(pt.amount), 0)', 'cashTotal')
        .where('pt.cashSessionId = :sessionId', { sessionId: session.id })
        .andWhere('pt.method = :method', { method: PaymentMethod.EFECTIVO })
        .getRawOne<{ cashTotal: string | number }>();

      const cashInflows = Number(cashRow?.cashTotal ?? 0);
      const expectedBalance = Number(
        (Number(session.openingBalance) + cashInflows).toFixed(2),
      );
      const declaredBalance = Number(dto.declaredBalance);
      const discrepancy = Number((declaredBalance - expectedBalance).toFixed(2));

      session.expectedBalance = expectedBalance;
      session.declaredBalance = declaredBalance;
      session.discrepancy = discrepancy;
      session.status = CashSessionStatus.CERRADA;
      session.closedById = actor?.id ?? null;
      session.closedAt = new Date();
      if (dto.notes !== undefined) {
        session.notes = dto.notes;
      }

      return sessionRepo.save(session);
    });

    this.auditService.logAsync({
      userId: actor?.id ?? null,
      action: 'CLOSE_CASH_REGISTER',
      endpoint: '/api/v1/cash-register/close',
      requestPayload: {
        sessionId: closed.id,
        expectedBalance: closed.expectedBalance,
        declaredBalance: closed.declaredBalance,
        discrepancy: closed.discrepancy,
      },
      ipAddress,
    });

    return this.toResponse(closed);
  }

  private toResponse(session: CashRegisterSession): CashSessionResponseDto {
    return {
      sessionId: session.id,
      status: session.status,
      openingBalance: Number(session.openingBalance),
      expectedBalance: Number(session.expectedBalance),
      declaredBalance:
        session.declaredBalance !== null ? Number(session.declaredBalance) : null,
      discrepancy:
        session.discrepancy !== null ? Number(session.discrepancy) : null,
      openedAt: session.openedAt.toISOString(),
      closedAt: session.closedAt ? session.closedAt.toISOString() : null,
    };
  }
}

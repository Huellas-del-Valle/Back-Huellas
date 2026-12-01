import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { Client } from '../clients/entities/client.entity';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { InvoiceResponseDto } from './dto/invoice-response.dto';
import { CashRegisterSession } from './entities/cash-register-session.entity';
import { CustomerCredit } from './entities/customer-credit.entity';
import { InvoiceItem } from './entities/invoice-item.entity';
import { Invoice } from './entities/invoice.entity';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { Product } from './entities/product.entity';
import {
  CashSessionStatus,
  CreditStatus,
  InvoiceStatus,
  PaymentMethod,
} from './enums/billing.enums';

export interface AuthenticatedActor {
  id: string;
  fullName?: string;
}

@Injectable()
export class BillingService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly auditService: AuditService,
  ) {}

  async createInvoice(
    dto: CreateInvoiceDto,
    actor: AuthenticatedActor | null = null,
    ipAddress: string | null = null,
  ): Promise<InvoiceResponseDto> {
    const total = dto.items.reduce(
      (sum, item) => sum + Number(item.quantity) * Number(item.unitPrice),
      0,
    );
    const paymentsSum = dto.payments.reduce(
      (sum, payment) => sum + Number(payment.amount),
      0,
    );

    if (Math.abs(total - paymentsSum) > 0.01) {
      throw new BadRequestException(
        `El balance de pagos (${paymentsSum}) no coincide con el total facturado (${total}).`,
      );
    }

    const creditAmount = dto.payments
      .filter((p) => p.method === PaymentMethod.CREDITO)
      .reduce((sum, p) => sum + Number(p.amount), 0);
    const paidAmount = total - creditAmount;

    const invoiceStatus =
      creditAmount === 0
        ? InvoiceStatus.PAGADA
        : paidAmount > 0
          ? InvoiceStatus.PARCIAL
          : InvoiceStatus.PENDIENTE;

    const savedInvoice = await this.dataSource.transaction(async (manager) => {
      const clientRepo = manager.getRepository(Client);
      const productRepo = manager.getRepository(Product);
      const invoiceRepo = manager.getRepository(Invoice);
      const invoiceItemRepo = manager.getRepository(InvoiceItem);
      const paymentRepo = manager.getRepository(PaymentTransaction);
      const creditRepo = manager.getRepository(CustomerCredit);
      const sessionRepo = manager.getRepository(CashRegisterSession);

      const client = await clientRepo.findOne({ where: { id: dto.clientId } });
      if (!client) {
        throw new NotFoundException(`Cliente ${dto.clientId} no encontrado.`);
      }

      const openSession = await sessionRepo.findOne({
        where: { status: CashSessionStatus.ABIERTA },
      });

      const year = new Date().getUTCFullYear();
      const existingCount = await invoiceRepo.count();
      const invoiceNumber = `FAC-${year}-${String(existingCount + 1).padStart(4, '0')}`;

      const invoiceEntity = invoiceRepo.create({
        invoiceNumber,
        clientId: client.id,
        issuedById: actor?.id ?? null,
        cashSessionId: openSession?.id ?? null,
        total,
        paidAmount,
        creditAmount,
        status: invoiceStatus,
      });
      const persistedInvoice = await invoiceRepo.save(invoiceEntity);

      for (const itemDto of dto.items) {
        const product = await productRepo.findOne({
          where: { id: itemDto.productId },
          lock: { mode: 'pessimistic_write' },
        });

        if (!product) {
          throw new NotFoundException(`Producto ${itemDto.productId} no encontrado.`);
        }

        if (product.stock < itemDto.quantity) {
          throw new ConflictException(
            `Inventario insuficiente para el producto "${product.name}": disponible ${product.stock}, solicitado ${itemDto.quantity}.`,
          );
        }

        product.stock -= itemDto.quantity;
        await productRepo.save(product);

        const itemEntity = invoiceItemRepo.create({
          invoiceId: persistedInvoice.id,
          productId: product.id,
          quantity: itemDto.quantity,
          unitPrice: itemDto.unitPrice,
          subtotal: itemDto.quantity * itemDto.unitPrice,
        });
        await invoiceItemRepo.save(itemEntity);
      }

      for (const paymentDto of dto.payments) {
        const paymentEntity = paymentRepo.create({
          invoiceId: persistedInvoice.id,
          creditId: null,
          cashSessionId: openSession?.id ?? null,
          method: paymentDto.method,
          amount: paymentDto.amount,
          reference: paymentDto.reference ?? null,
          recordedById: actor?.id ?? null,
        });
        await paymentRepo.save(paymentEntity);
      }

      if (creditAmount > 0) {
        const creditEntity = creditRepo.create({
          clientId: client.id,
          invoiceId: persistedInvoice.id,
          initialAmount: creditAmount,
          paidAmount: 0,
          balance: creditAmount,
          status: CreditStatus.PENDIENTE,
          dueDate: null,
        });
        await creditRepo.save(creditEntity);
      }

      return persistedInvoice;
    });

    this.auditService.logAsync({
      userId: actor?.id ?? null,
      action: 'CREATE_INVOICE',
      endpoint: '/api/v1/billing/invoices',
      requestPayload: {
        invoiceId: savedInvoice.id,
        invoiceNumber: savedInvoice.invoiceNumber,
        clientId: dto.clientId,
        total,
        status: savedInvoice.status,
      },
      ipAddress,
    });

    return {
      invoiceId: savedInvoice.id,
      invoiceNumber: savedInvoice.invoiceNumber,
      total: Number(savedInvoice.total),
      status: savedInvoice.status,
      issuedBy: actor
        ? {
            id: actor.id,
            fullName: actor.fullName ?? 'Usuario',
          }
        : null,
      createdAt: savedInvoice.createdAt.toISOString(),
    };
  }
}

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditModule } from '../audit/audit.module';
import { Client } from '../clients/entities/client.entity';
import { BillingController } from './billing.controller';
import { BillingService } from './billing.service';
import { CashRegisterController } from './cash-register.controller';
import { CashRegisterService } from './cash-register.service';
import { CreditsController } from './credits.controller';
import { CreditsService } from './credits.service';
import { CashRegisterSession } from './entities/cash-register-session.entity';
import { CustomerCredit } from './entities/customer-credit.entity';
import { InvoiceItem } from './entities/invoice-item.entity';
import { Invoice } from './entities/invoice.entity';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { Product } from './entities/product.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Product,
      Invoice,
      InvoiceItem,
      PaymentTransaction,
      CashRegisterSession,
      CustomerCredit,
      Client,
    ]),
    AuditModule,
  ],
  controllers: [BillingController, CreditsController, CashRegisterController],
  providers: [BillingService, CreditsService, CashRegisterService],
  exports: [BillingService, CreditsService, CashRegisterService],
})
export class BillingModule {}

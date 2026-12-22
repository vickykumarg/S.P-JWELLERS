import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BillingController } from './billing.controller';
import { BillingSettingsController } from './billing-settings.controller';
import { BillingReturnController } from './billing-return.controller';
import { BillingService } from './billing.service';

@Module({
  imports: [AuthModule],
  controllers: [BillingController, BillingSettingsController, BillingReturnController],
  providers: [BillingService],
  exports: [BillingService],
})
export class BillingModule {}

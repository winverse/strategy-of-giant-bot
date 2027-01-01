import { Module } from '@nestjs/common';
import { ConfigModule } from '#config/config.module';
import { InvestorController } from '#investor/investor.controller';
import { InvestorService } from '#investor/investor.service';
import { SecClient } from '#investor/sec.client';

@Module({
  imports: [ConfigModule],
  providers: [InvestorService, SecClient],
  controllers: [InvestorController],
})
export class InvestorModule {}

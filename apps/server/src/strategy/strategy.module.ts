import { Module } from '@nestjs/common';
import { PriceModule } from '#price/price.module';
import { StrategyController } from '#strategy/strategy.controller';
import { StrategyService } from '#strategy/strategy.service';

@Module({
  imports: [PriceModule],
  providers: [StrategyService],
  controllers: [StrategyController],
})
export class StrategyModule {}

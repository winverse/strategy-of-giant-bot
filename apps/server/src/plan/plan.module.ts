import { Module } from '@nestjs/common';
import { PlanController } from '#plan/plan.controller';
import { PlanService } from '#plan/plan.service';
import { PriceModule } from '#price/price.module';

@Module({
  imports: [PriceModule],
  providers: [PlanService],
  controllers: [PlanController],
  exports: [PlanService],
})
export class PlanModule {}

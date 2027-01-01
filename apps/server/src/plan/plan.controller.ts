import { Controller, Get, Query } from '@nestjs/common';
import { PlanService } from '#plan/plan.service';

@Controller({ version: ['1'] })
export class PlanController {
  constructor(private readonly planService: PlanService) {}
  // every: month, week or day. on: best, 1 to 31 (31 is the last day) or, for
  // a week, 1 (Monday) to 5
  @Get('/plans')
  async getPlans(@Query('every') every: unknown, @Query('on') on: unknown) {
    return await this.planService.getPlans(every, on);
  }

  // The same strategies bought with ETFs listed in Korea
  @Get('/plans/korea')
  async getKoreaPlans(
    @Query('every') every: unknown,
    @Query('on') on: unknown,
  ) {
    return { plans: await this.planService.getKoreaPlans(every, on) };
  }

  @Get('/gauges')
  async getGauges() {
    return await this.planService.getGauges();
  }

  @Get('/quotes')
  async getQuotes() {
    return await this.planService.getQuotes();
  }
}

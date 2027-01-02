import { Controller, Get, Query } from '@nestjs/common';
import { StrategyService } from '#strategy/strategy.service';

@Controller({
  path: '/assets',
  version: ['1'],
})
export class StrategyController {
  constructor(private readonly strategyService: StrategyService) {}
  @Get('/')
  async getMomentumScores(@Query('strategy') strategy: unknown) {
    return await this.strategyService.getMomentumScores(strategy);
  }

  @Get('/reports')
  async getReport(@Query('strategy') strategy: unknown) {
    return await this.strategyService.getReport(strategy);
  }

  @Get('/allocations')
  async getAllocation(@Query('strategy') strategy: unknown) {
    return await this.strategyService.getAllocation(strategy);
  }

  @Get('/history')
  async getHistory(@Query('strategy') strategy: unknown) {
    return await this.strategyService.getHistory(strategy);
  }

  @Get('/performance')
  async getPerformance(@Query('strategy') strategy: unknown) {
    return await this.strategyService.getPerformance(strategy);
  }

  @Get('/portfolio')
  async getPortfolio(@Query('strategy') strategy: unknown) {
    return await this.strategyService.getPortfolio(strategy);
  }

  @Get('/benchmark')
  async getBenchmark() {
    return await this.strategyService.getBenchmark();
  }

  @Get('/candles')
  async getCandles(
    @Query('ticker') ticker: unknown,
    @Query('interval') interval: unknown,
  ) {
    return await this.strategyService.getCandles(ticker, interval);
  }
}

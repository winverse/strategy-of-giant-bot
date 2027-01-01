import { Controller, Get } from '@nestjs/common';
import { InvestorService } from '#investor/investor.service';

@Controller({ version: ['1'] })
export class InvestorController {
  constructor(private readonly investorService: InvestorService) {}
  // Empty without SEC_USER_AGENT
  @Get('/investors')
  getInvestors() {
    return this.investorService.getInvestors();
  }
}

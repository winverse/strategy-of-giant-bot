import { Controller, Get } from '@nestjs/common';
import { TakeService } from '#take/take.service';

@Controller({ version: ['1'] })
export class TakeController {
  constructor(private readonly takeService: TakeService) {}
  @Get('/takes')
  async getTakes() {
    return await this.takeService.getTakes();
  }
}

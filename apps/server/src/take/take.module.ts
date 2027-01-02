import { Module } from '@nestjs/common';
import { ConfigModule } from '#config/config.module';
import { DatabaseModule } from '#database/database.module';
import { PlanModule } from '#plan/plan.module';
import { ClaudeClient } from '#take/claude.client';
import { GeminiClient } from '#take/gemini.client';
import { TakeController } from '#take/take.controller';
import { TakeRepository } from '#take/take.repository';
import { TakeService } from '#take/take.service';

@Module({
  imports: [ConfigModule, DatabaseModule, PlanModule],
  providers: [TakeService, TakeRepository, ClaudeClient, GeminiClient],
  controllers: [TakeController],
})
export class TakeModule {}

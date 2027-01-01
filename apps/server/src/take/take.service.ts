import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PlanService } from '#plan/plan.service';
import { faultsOf, isLine } from '#take/check';
import { ClaudeClient } from '#take/claude.client';
import { type Facts, factsOf } from '#take/facts';
import { GeminiClient } from '#take/gemini.client';
import {
  lineSchema,
  reviewPrompt,
  reviewSchema,
  writePrompt,
} from '#take/prompts';
import { TakeRepository } from '#take/take.repository';
import type { Author, Line, Takes, Writer } from '#take/take.types';

// Gemini only checks: one line says why, and a second would repeat it
const authors: Author[] = ['Claude'];
const triesPerLine = 3;
// Half an hour apart, because a busy model can stay busy for a while. Then the
// day goes without that line, so a bad day cannot keep spending
const roundsPerDay = 6;

// One line a day on why the strategies stand where they do. It is written once
// and stored; readers never wait for a model or cost anything
@Injectable()
export class TakeService {
  private readonly logger = new Logger(TakeService.name);
  private readonly writers: Record<Author, Writer & { isReady: boolean }>;
  private isWriting = false;
  private rounds = { date: '', count: 0 };

  constructor(
    private readonly planService: PlanService,
    private readonly takeRepository: TakeRepository,
    gemini: GeminiClient,
    claude: ClaudeClient,
  ) {
    this.writers = { Gemini: gemini, Claude: claude };
  }

  // Only lines about the prices on screen; an older one would contradict them
  async getTakes(): Promise<Takes> {
    const { asOf } = await this.planService.getPlans();
    const rows = await this.takeRepository.findByDate(asOf);

    return {
      date: asOf,
      takes: authors.flatMap((author) =>
        rows
          .filter((row) => row.author === author)
          .map(({ ko, en }) => ({ author, ko, en })),
      ),
    };
  }

  // Just after renew() looks for a new close
  @Cron('0 3,33 * * * *')
  async write() {
    // A line needs both models: one writes, the other checks
    if (
      this.isWriting ||
      !Object.values(this.writers).every(({ isReady }) => isReady)
    )
      return;

    this.isWriting = true;
    try {
      const { date, takes } = await this.getTakes();
      const missing = authors.filter(
        (author) => !takes.some((take) => take.author === author),
      );
      if (this.rounds.date !== date) this.rounds = { date, count: 0 };
      if (!missing.length || this.rounds.count >= roundsPerDay) return;

      this.rounds.count += 1;
      const facts = factsOf(
        await this.planService.getPlans(),
        await this.planService.getGauges(),
      );
      // A new close came in between: the next round starts from it
      if (facts.pricesUpTo !== date) return;
      await Promise.all(missing.map((author) => this.writeOne(author, facts)));
    } catch (error) {
      this.logger.error(`takes failed: ${error}`);
    } finally {
      this.isWriting = false;
    }
  }

  private async writeOne(author: Author, facts: Facts) {
    try {
      const line = await this.compose(author, facts);
      if (line)
        await this.takeRepository.create({
          date: facts.pricesUpTo,
          author,
          ko: line.ko,
          en: line.en,
        });
    } catch (error) {
      this.logger.error(`${author} failed: ${error}`);
    }
  }

  private async compose(author: Author, facts: Facts): Promise<Line | null> {
    const writer = this.writers[author];
    const reviewer = this.writers[author === 'Claude' ? 'Gemini' : 'Claude'];

    for (let i = 0; i < triesPerLine; i++) {
      const line = await writer.ask(writePrompt(facts), lineSchema);
      const faults = isLine(line) ? faultsOf(line, facts) : ['not a line'];
      if (isLine(line) && !faults.length) {
        const { right, why } = (await reviewer.ask(
          reviewPrompt(line, facts),
          reviewSchema,
        )) as { right?: unknown; why?: unknown };
        if (right === true) return line;
        faults.push(String(why));
      }
      this.logger.warn(`${author}'s line dropped: ${faults.join('; ')}`);
    }
    return null;
  }
}

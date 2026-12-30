import Anthropic from '@anthropic-ai/sdk';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '#config/config.service';
import type { Writer } from '#take/take.types';

@Injectable()
export class ClaudeClient implements Writer {
  private readonly client?: Anthropic;

  constructor(configService: ConfigService) {
    const apiKey = configService.find('claudeApiKey');
    if (apiKey) this.client = new Anthropic({ apiKey, timeout: 120_000 });
  }

  get isReady() {
    return this.client !== undefined;
  }

  async ask(prompt: string, schema: object) {
    if (!this.client) throw new Error('claudeApiKey is not set');
    const message = await this.client.beta.messages.create({
      model: 'claude-opus-5-6',
      max_tokens: 16000,
      output_config: {
        effort: 'low',
        format: { type: 'json_schema', schema: { ...schema } },
      },
      // A refused request goes to another Claude model
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      messages: [{ role: 'user', content: prompt }],
    });
    if (message.stop_reason !== 'end_turn')
      throw new Error(`Claude stopped: ${message.stop_reason}`);

    return JSON.parse(
      message.content
        .flatMap((block) => (block.type === 'text' ? [block.text] : []))
        .join(''),
    ) as unknown;
  }
}

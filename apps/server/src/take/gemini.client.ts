import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '#config/config.service';
import type { Writer } from '#take/take.types';

// Pro has no free quota. Flash sometimes hangs or is busy, and the lighter one
// answers then
const models = ['gemini-flash-latest', 'gemini-flash-lite-latest'];

type Reply = {
  error?: { message?: string };
  candidates?: {
    finishReason?: string;
    content?: { parts?: { text?: string; thought?: boolean }[] };
  }[];
};

@Injectable()
export class GeminiClient implements Writer {
  private readonly logger = new Logger(GeminiClient.name);
  private readonly apiKey?: string;

  constructor(configService: ConfigService) {
    this.apiKey = configService.find('geminiApiKey');
  }

  get isReady() {
    return Boolean(this.apiKey);
  }

  async ask(prompt: string, schema: object) {
    const [first, spare] = models;
    try {
      return await this.askModel(first, prompt, schema);
    } catch (error) {
      this.logger.warn(`${first} did not answer, asking ${spare}: ${error}`);
      return this.askModel(spare, prompt, schema);
    }
  }

  private async askModel(model: string, prompt: string, schema: object) {
    if (!this.apiKey) throw new Error('geminiApiKey is not set');
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: {
          'x-goog-api-key': this.apiKey,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            responseJsonSchema: schema,
            thinkingConfig: { thinkingLevel: 'low' },
          },
        }),
        signal: AbortSignal.timeout(30_000),
      },
    );
    const reply = (await response.json()) as Reply;
    if (!response.ok)
      throw new Error(`Gemini ${response.status}: ${reply.error?.message}`);
    const [answer] = reply.candidates ?? [];
    const text = answer?.content?.parts
      ?.filter(({ thought }) => !thought)
      .map((part) => part.text ?? '')
      .join('');
    if (!text) throw new Error(`Gemini stopped: ${answer?.finishReason}`);

    return JSON.parse(text) as unknown;
  }
}

import { longest } from '#take/check';
import type { Facts } from '#take/facts';
import type { Author, Line } from '#take/take.types';

export const topics: Record<Author, string> = {
  Gemini: 'the five-year strategy ranking against the 60/40 benchmark',
  Claude: 'the market signals, and how defensive the signal strategies are now',
};

const figures = (facts: Facts) => `Figures:\n${JSON.stringify(facts, null, 1)}`;

export const writePrompt = (
  topic: string,
  facts: Facts,
) => `You write "Today's AI take" for the home screen of a site that shows rule-based ETF strategies.
Read the figures and write one witty, friendly line about ${topic}, once in Korean and once in English.

- Korean: polite 해요 style, at most ${longest.ko} characters. English: at most ${longest.en} characters. Each must read as if written in that language, not translated.
- Use one or two figures at most, copied exactly as given. Do no arithmetic and do not state any other number.
- Say exactly what each figure measures, and use American spelling in English.
- Explain only what the figures say. Do not guess causes, news or what happens next.
- Never tell the reader to buy, sell, hold, wait or prepare. No hashtags, emoji or quotation marks.
- Use everyday words. A reader does not know what a canary asset or a momentum score is.

${figures(facts)}`;

export const lineSchema = {
  type: 'object',
  properties: { ko: { type: 'string' }, en: { type: 'string' } },
  required: ['ko', 'en'],
  additionalProperties: false,
};

// Numbers can match while the meaning is wrong, so the other model reads each
// line too
export const reviewPrompt = (
  line: Line,
  facts: Facts,
) => `Compare these two lines with the figures. A line is right only if every claim in it follows from the figures and each number is described as what it measures. Playful wording is fine. A line is wrong if it guesses a cause or the future, or nudges the reader to trade.

Lines:
${JSON.stringify(line)}

${figures(facts)}`;

export const reviewSchema = {
  type: 'object',
  properties: {
    right: { type: 'boolean' },
    why: { type: 'string', description: 'One short sentence' },
  },
  required: ['right', 'why'],
  additionalProperties: false,
};

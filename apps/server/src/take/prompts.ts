import { longest } from '#take/check';
import type { Facts } from '#take/facts';
import type { Line } from '#take/take.types';

export const topic =
  'why the signal strategies are as defensive as they are now: which market signal stands behind it';

const figures = (facts: Facts) => `Figures:\n${JSON.stringify(facts, null, 1)}`;

export const writePrompt = (
  facts: Facts,
) => `You write the line under the headline on the home screen of a site that shows rule-based ETF strategies. The headline says which assets their rules now buy and sell.
Read the figures and write one plain, calm line about ${topic}, once in Korean and once in English.

- Korean: polite 해요 style, at most ${longest.ko} characters. English: at most ${longest.en} characters. Each must read as if written in that language, not translated.
- Use one or two figures at most, copied exactly as given. Do no arithmetic and do not state any other number.
- Say exactly what each figure measures, and use American spelling in English.
- Explain only what the figures say. Do not guess causes, news or what happens next.
- Never tell the reader to buy, sell, hold, wait or prepare. No hashtags, emoji or quotation marks.
- No jokes, exclamation marks, metaphors or asides: readers are deciding about money.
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
) => `Compare these two lines with the figures. A line is right only if every claim in it follows from the figures and each number is described as what it measures. A line is wrong if it guesses a cause or the future, nudges the reader to trade, or jokes.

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

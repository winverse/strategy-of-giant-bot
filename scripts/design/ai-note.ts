// Asks Gemini and Claude for today's one-liner and writes docs/design/notes.js.
// usage: ANTHROPIC_SDK=<path to @anthropic-ai/sdk/index.mjs> PLAYWRIGHT_CORE=<path> bun scripts/design/ai-note.ts
// Keys: geminiApiKey and claudeApiKey in apps/server/config/development.ts. They are never printed.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const { config } = await import(`${root}apps/server/config/development.ts`);
const { default: Anthropic } = await import(process.env.ANTHROPIC_SDK!);
const { chromium } = createRequire(import.meta.url)(
  process.env.PLAYWRIGHT_CORE!,
);

// Pro models have no free quota; Flash does
const GEMINI = 'gemini-flash-latest';
const GEMINI_SPARE = 'gemini-flash-lite-latest';
const CLAUDE = 'claude-opus-5-6';
type Note = { ko: string; en: string };

// The figures come from the prototype itself, so a note can only repeat what a reader sees
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
await page.goto(`file://${root}docs/design/app.html#/en/home`);
await page.waitForTimeout(500);
const facts = await page.evaluate(`(() => {
  const from = fromOf('p5y');
  return {
    pricesUpTo: D.dates.at(-1),
    defence: { averageShareOfMoneyInDefensiveAssets: Math.round(fleeAll(D.months.HAA.length - 1)) + '%', meaning: 'Average over the ' + TIMING.length + ' signal strategies of the share of each portfolio now in defensive assets. It is not a share of the number of strategies.' },
    marketSignals: GAUGES.map((g) => {
      const [date, v, ref] = g.rows.at(-1);
      return { name: t('g_' + g.id), date: g.id === 'jobs' ? date.slice(0, 7) : date, value: gaugeText(g, v), threshold: g.from ? 0 : gaugeText(g, ref), state: (g.high ? v <= ref : v > ref) ? 'fine' : 'risk', usedBy: g.use.map(label) };
    }),
    fiveYearRankingRebalancedAtMonthEnd: rankOf(from).slice(0, 3).map((x, i) => ({ rank: i + 1, strategy: label(x.s), totalReturn: pct(x.r, 1) })),
    benchmark6040: pct(ret(MIX, from), 1),
  };
})()`);
await browser.close();

const prompt = (
  topic: string,
) => `You write "Today's AI one-liner" for the home screen of a site that shows rule-based ETF strategies.
Read the figures and write one witty, friendly line about ${topic}, once in Korean and once in English.

- Korean: polite 해요 style, at most 60 characters. English: at most 110 characters. Each must read as if written in that language, not translated.
- Use one or two figures at most, copied exactly as given. Do no arithmetic and do not state any other number.
- Say exactly what each figure measures, and use American spelling in English.
- Explain only what the figures say. Do not guess causes, news or what happens next.
- Never tell the reader to buy, sell, hold, wait or prepare. No hashtags, emoji or quotation marks.
- Use everyday words. A reader does not know what a canary asset or a momentum score is.

Figures:
${JSON.stringify(facts, null, 1)}`;

const schema = {
  type: 'object',
  properties: { ko: { type: 'string' }, en: { type: 'string' } },
  required: ['ko', 'en'],
  additionalProperties: false,
};

// Numbers can match while the meaning is wrong, so the other model reads each line too
const review = (
  note: Note,
) => `Compare these two lines with the figures. A line is right only if every claim in it follows from the figures and each number is described as what it measures. Playful wording is fine. A line is wrong if it guesses a cause or the future, or nudges the reader to trade.

Lines:
${JSON.stringify(note)}

Figures:
${JSON.stringify(facts, null, 1)}`;
const verdict = {
  type: 'object',
  properties: {
    right: { type: 'boolean' },
    why: { type: 'string', description: 'One short sentence' },
  },
  required: ['right', 'why'],
  additionalProperties: false,
};
type Answer = { model: string; json: any; tokens: number[] };
type Ask = (text: string, schema: object) => Promise<Answer>;

const askClaude: Ask = async (content, schema) => {
  const client = new Anthropic({ apiKey: config.claudeApiKey });
  const r = await client.beta.messages.create({
    model: CLAUDE,
    max_tokens: 16000,
    output_config: { effort: 'low', format: { type: 'json_schema', schema } },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    messages: [{ role: 'user', content }],
  });
  if (r.stop_reason !== 'end_turn')
    throw new Error(`Claude stopped: ${r.stop_reason}`);
  const text = r.content
    .flatMap((b: any) => (b.type === 'text' ? [b.text] : []))
    .join('');
  return {
    model: r.model,
    json: JSON.parse(text),
    tokens: [r.usage.input_tokens, r.usage.output_tokens],
  };
};

const askGemini: Ask = async (content, schema) => {
  // The free tier sometimes hangs or is busy: a short wait, then the lighter model
  try {
    return await gemini(GEMINI, content, schema);
  } catch (e) {
    console.log('Gemini again:', String(e).slice(0, 120));
    return gemini(GEMINI_SPARE, content, schema);
  }
};
const gemini = async (
  name: string,
  content: string,
  schema: object,
): Promise<Answer> => {
  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${name}:generateContent`,
    {
      method: 'POST',
      headers: {
        'x-goog-api-key': config.geminiApiKey,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: content }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          responseJsonSchema: schema,
          thinkingConfig: { thinkingLevel: 'low' },
        },
      }),
      signal: AbortSignal.timeout(30_000),
    },
  );
  const j: any = await r.json();
  if (!r.ok) throw new Error(`Gemini ${r.status}: ${j.error?.message}`);
  const text = j.candidates?.[0]?.content?.parts
    ?.filter((p: any) => !p.thought)
    .map((p: any) => p.text)
    .join('');
  if (!text)
    throw new Error(
      `Gemini stopped: ${j.candidates?.[0]?.finishReason ?? j.promptFeedback?.blockReason}`,
    );
  const u = j.usageMetadata;
  return {
    model: j.modelVersion,
    json: JSON.parse(text),
    tokens: [
      u.promptTokenCount,
      (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0),
    ],
  };
};

// Every number must be in the figures, and nothing may sound like advice
const numbers = (s: string) =>
  (s.replace(/−/g, '-').match(/-?\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) =>
    n.replace(/,/g, '').replace(/^-/, ''),
  );
const known = new Set([
  ...numbers(JSON.stringify(facts)),
  '1',
  '5',
  '12',
  '200',
  '500',
  '60',
  '40',
]);
const ADVICE =
  /사세요|파세요|매수하|매도하|사야|팔아야|투자하세요|대비하|추천|\b(you should|buy|sell|recommend|time to|get ready|consider)\b/i;
const faults = ({ ko, en }: Note) => [
  ...[ko, en]
    .flatMap(numbers)
    .filter((n) => !known.has(n))
    .map((n) => `unknown number ${n}`),
  ...[ko, en].filter((s) => ADVICE.test(s)).map(() => 'sounds like advice'),
  ...(ko.length > 60 ? [`Korean ${ko.length} characters`] : []),
  ...(en.length > 110 ? [`English ${en.length} characters`] : []),
];

const write = async (who: string, topic: string, ask: Ask, other: Ask) => {
  for (let i = 1; i <= 3; i += 1) {
    const { model, json: note, tokens } = await ask(prompt(topic), schema);
    const wrong = faults(note);
    if (!wrong.length) {
      const { json, tokens: more } = await other(review(note), verdict);
      tokens.push(...more);
      if (!json.right) wrong.push(json.why);
    }
    console.log(
      who,
      model,
      'tokens',
      tokens.join('/'),
      wrong.length ? `dropped: ${wrong.join(', ')}` : 'ok',
      '\n ',
      note.ko,
      '\n ',
      note.en,
    );
    if (!wrong.length) return { who, ...note };
  }
  return null;
};

const results = await Promise.allSettled([
  write(
    'Gemini',
    'the five-year strategy ranking against the 60/40 benchmark',
    askGemini,
    askClaude,
  ),
  write(
    'Claude',
    'the market signals, and how defensive the signal strategies are now',
    askClaude,
    askGemini,
  ),
]);
for (const r of results)
  if (r.status === 'rejected')
    console.error('failed:', String(r.reason).slice(0, 300));
const notes = results.flatMap((r) =>
  r.status === 'fulfilled' && r.value ? [r.value] : [],
);
if (!notes.length) process.exit(1);
await Bun.write(
  `${root}docs/design/notes.js`,
  `window.NOTES = ${JSON.stringify({ date: facts.pricesUpTo, notes }, null, 1)};\n`,
);
if (process.env.SHOW_FACTS) console.log(JSON.stringify(facts));
if (notes.length < 2) process.exitCode = 1;

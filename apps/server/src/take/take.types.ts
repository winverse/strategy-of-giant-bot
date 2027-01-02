export type Author = 'Gemini' | 'Claude';
export type Line = { ko: string; en: string };
export type Take = Line & { author: Author };
export type Takes = { date: string; takes: Take[] };

// Asks a model for JSON of a given shape
export interface Writer {
  ask(prompt: string, schema: object): Promise<unknown>;
}

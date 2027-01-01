import type { Config } from '#config/config.types';

type Env = Record<string, string | undefined>;

// In production every value comes from environment variables, so no secret is
// ever part of an image. DATABASE_URL is read where the database is opened.
// An empty value is one that was left out
export const configFrom = (env: Env): Config => {
  const read = (name: string) => env[name]?.trim() || undefined;

  return {
    app: { environment: 'production', port: Number(read('PORT')) },
    financeApiKey: read('FINANCE_API_KEY') ?? '',
    geminiApiKey: read('GEMINI_API_KEY'),
    claudeApiKey: read('CLAUDE_API_KEY'),
    publicDataKey: read('PUBLIC_DATA_KEY'),
    secUserAgent: read('SEC_USER_AGENT'),
    googleClientId: read('GOOGLE_CLIENT_ID'),
    googleClientSecret: read('GOOGLE_CLIENT_SECRET'),
    siteUrl: read('SITE_URL'),
  };
};

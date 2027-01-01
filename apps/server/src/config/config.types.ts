export interface AppConfig {
  readonly environment: string;
  readonly port: number;
}

export interface DatabaseConfig {
  readonly provider: string;
  readonly host: string;
  readonly database: string;
  readonly port: string;
  readonly userName: string;
  readonly password: string;
}

export interface Config {
  app: AppConfig;
  // For write-env on a developer's machine; the server itself reads DATABASE_URL
  database?: DatabaseConfig;
  financeApiKey: string;
  geminiApiKey?: string;
  claudeApiKey?: string;
  // data.go.kr, for the prices of ETFs listed in Korea
  publicDataKey?: string;
  // Who is asking, as the SEC wants every program to say: a name and an address
  secUserAgent?: string;
  googleClientId?: string;
  googleClientSecret?: string;
  // Where readers open the site; Google sends them back there
  siteUrl?: string;
}

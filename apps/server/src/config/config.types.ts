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
  database: DatabaseConfig;
  financeApiKey: string;
  geminiApiKey?: string;
  claudeApiKey?: string;
  googleClientId?: string;
  googleClientSecret?: string;
  // Where readers open the site; Google sends them back there
  siteUrl?: string;
}

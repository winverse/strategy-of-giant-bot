import Joi from 'joi';
import { Config } from '#config/config.types';
import { configFrom } from '#config/environment';

function configValidator(config: Config) {
  const schema = Joi.object().keys({
    app: Joi.object({
      environment: Joi.string()
        .valid('development', 'production', 'test')
        .required(),
      port: Joi.number().required(),
    }),
    database: Joi.object().keys({
      provider: Joi.string().required(),
      host: Joi.string().required(),
      database: Joi.string().required(),
      port: Joi.string().required(),
      userName: Joi.string().required(),
      password: Joi.string().allow('').required(),
    }),
    financeApiKey: Joi.string().required(),
    geminiApiKey: Joi.string(),
    claudeApiKey: Joi.string(),
    publicDataKey: Joi.string().allow(''),
    secUserAgent: Joi.string().allow(''),
    googleClientId: Joi.string(),
    googleClientSecret: Joi.string(),
    siteUrl: Joi.string().uri({ scheme: ['http', 'https'] }),
  });

  const { error } = schema.validate(config);

  if (error) {
    throw new Error(`config validate failed, message: ${error.message}`);
  }
}

const readConfig = (): Config => {
  if (process.env.NODE_ENV === 'production') return configFrom(process.env);

  // bun test sets NODE_ENV=test, so tests read config/test.ts and never the real keys
  const name = process.env.NODE_ENV === 'test' ? 'test' : 'development';
  // Load synchronously, so the config is ready before any provider reads it
  return require(`#env/${name}`).config;
};

export const configuration = () => {
  const config = readConfig();
  configValidator(config);

  return config;
};

import "dotenv/config";
import Joi from "joi";

const schema = Joi.object({
  NODE_ENV: Joi.string().valid("development", "test", "production").default("development"),
  PORT: Joi.number().integer().min(1).max(65535).default(3000),
  LOG_LEVEL: Joi.string().valid("fatal", "error", "warn", "info", "debug", "trace", "silent").default("info"),
  DATABASE_URL: Joi.string().uri({ scheme: ["postgres", "postgresql"] }).required(),
  DB_POOL_MAX: Joi.number().integer().min(1).max(100).default(10),
  JWT_PUBLIC_KEY_PATH: Joi.string().trim().min(1).required(),
  JWT_ISSUER: Joi.string().uri().required(),
  JWT_AUDIENCE: Joi.string().trim().min(1).required(),
  CORS_ORIGINS: Joi.string().allow("").default(""),
  TRUST_PROXY: Joi.boolean().default(false),
}).unknown(true);

const { value, error } = schema.validate(process.env, {
  abortEarly: false,
  convert: true,
});

if (error) {
  const messages = error.details.map((detail) => detail.message).join("; ");
  throw new Error(`Invalid environment configuration: ${messages}`);
}

export interface Environment {
  readonly NODE_ENV: "development" | "test" | "production";
  readonly PORT: number;
  readonly LOG_LEVEL: "fatal" | "error" | "warn" | "info" | "debug" | "trace" | "silent";
  readonly DATABASE_URL: string;
  readonly DB_POOL_MAX: number;
  readonly JWT_PUBLIC_KEY_PATH: string;
  readonly JWT_ISSUER: string;
  readonly JWT_AUDIENCE: string;
  readonly CORS_ORIGINS: string;
  readonly TRUST_PROXY: boolean;
}

export const env = value as Environment;
export const corsOrigins = env.CORS_ORIGINS.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

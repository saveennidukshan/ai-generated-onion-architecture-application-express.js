import Joi from "joi";
import { PostStatus } from "../../../domain/enums/post-status.enum.js";

const nullableUrl = Joi.string()
  .uri({ scheme: ["http", "https"] })
  .max(2048)
  .allow(null, "");

const nullableText = (max: number) => Joi.string().trim().max(max).allow(null, "");

export const createPostBodySchema = Joi.object({
  title: Joi.string().trim().min(3).max(160).required(),
  content: Joi.string().trim().min(1).max(100_000).required(),
  excerpt: nullableText(320).optional(),
  coverImageUrl: nullableUrl.optional(),
  seoTitle: nullableText(70).optional(),
  seoDescription: nullableText(160).optional(),
}).unknown(false);

export const updatePostBodySchema = Joi.object({
  title: Joi.string().trim().min(3).max(160).optional(),
  content: Joi.string().trim().min(1).max(100_000).optional(),
  excerpt: nullableText(320).optional(),
  coverImageUrl: nullableUrl.optional(),
  seoTitle: nullableText(70).optional(),
  seoDescription: nullableText(160).optional(),
}).min(1).unknown(false);

export const postIdParamsSchema = Joi.object({
  id: Joi.string().guid({ version: ["uuidv4"] }).required(),
}).unknown(false);

const postSlugSchema = Joi.string()
  .trim()
  // A supplementary Unicode character occupies two UTF-16 code units. The
  // custom check caps Unicode code points to match PostgreSQL VARCHAR(180).
  .max(360)
  .pattern(/^[\p{L}\p{N}][\p{L}\p{N}\p{M}]*(?:-[\p{L}\p{N}][\p{L}\p{N}\p{M}]*)*$/u)
  .custom((value, helpers) => {
    if (Array.from(value).length > 180) {
      return helpers.error("string.max", { limit: 180 });
    }
    return value;
  });

export const postSlugParamsSchema = Joi.object({
  slug: postSlugSchema.min(1).required(),
}).unknown(false);

export const publicPostQuerySchema = Joi.object({
  limit: Joi.number().integer().min(1).max(50).default(20),
  cursor: Joi.string().max(512).optional(),
}).unknown(false);

export const myPostQuerySchema = Joi.object({
  limit: Joi.number().integer().min(1).max(50).default(20),
  cursor: Joi.string().max(512).optional(),
  status: Joi.string().valid(...Object.values(PostStatus)).optional(),
}).unknown(false);

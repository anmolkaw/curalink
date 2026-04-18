import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(5000),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),
  OLLAMA_BASE_URL: z.string().url().default('http://localhost:11434'),
  OLLAMA_MODEL: z.string().min(1).default('qwen2.5:7b-instruct'),
  OLLAMA_FALLBACK_MODEL: z.string().min(1).default('llama3.1:8b-instruct'),
  OLLAMA_TIMEOUT_MS: z.coerce.number().int().min(500).default(30000),
  ENABLE_SEMANTIC_RANKING: z.coerce.boolean().default(false),
  MAX_SELECTED_PUBLICATIONS: z.coerce.number().int().min(1).max(10).default(4),
  MAX_SELECTED_TRIALS: z.coerce.number().int().min(1).max(10).default(3),
  RETRIEVAL_LIMIT_PER_SOURCE: z.coerce.number().int().min(1).max(25).default(8),
  RETRIEVAL_CACHE_TTL_MINUTES: z.coerce.number().int().min(1).default(180),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables', parsed.error.format());
  throw new Error('Environment validation failed');
}

export const env = parsed.data;

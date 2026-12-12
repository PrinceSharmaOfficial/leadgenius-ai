import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

function normalizeClientUrl(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw;
  const cleaned = raw.trim().replace(/^['"]|['"]$/g, '').replace(/\/+$/, '');
  if (!cleaned) return undefined;
  if (/^https?:\/\//i.test(cleaned)) return cleaned;
  return `https://${cleaned}`;
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_URL: z.preprocess(
    normalizeClientUrl,
    z.string().url().default('http://localhost:5173')
  ),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/leadgenius_ai'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default('dev-access-secret-leadgenius-ai-local-only'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default('dev-refresh-secret-leadgenius-ai-local-only'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  GEMINI_API_KEY: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

if (parsed.data.NODE_ENV === 'production') {
  if (
    parsed.data.JWT_ACCESS_SECRET.includes('local-only') ||
    parsed.data.JWT_REFRESH_SECRET.includes('local-only')
  ) {
    console.error('Production environment requires explicit JWT secrets.');
    process.exit(1);
  }
}

export const env = parsed.data;
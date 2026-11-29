/**
 * PromptForge Shared AI Backend Limits & Config
 * Centralized configuration for guard thresholds, rate limiting, and cache.
 */

export interface EngineConfig {
  /** Maximum allowed prompt length in characters */
  maxPromptLength: number;
  /** Maximum allowable output tokens in single request */
  maxOutputTokens: number;
  /** Number of runs allowed per IP within a sliding 1-hour window */
  rateLimitRunsPerHour: number;
  /** Global daily token hard stop budget */
  dailyTokenBudget: number;
  /** Global daily USD spend hard stop budget */
  dailySpendBudgetUsd: number;
  /** Concurrency limit for multi-technique compare runs */
  compareConcurrencyLimit: number;
  /** Security Arena stricter per-IP hourly rate limit */
  arenaRateLimitPerHour: number;
  /** Security Arena burst limit per minute */
  arenaBurstPerMinute: number;
  /** Security Arena max output characters */
  arenaMaxOutputChars: number;
  /** Maximum number of entries stored in the in-memory LRU cache */
  cacheMaxEntries: number;
  /** Time to live for cached responses in milliseconds (default 24 hours) */
  cacheTtlMs: number;
  /** Global Kill Switch: Disables external LLM API calls and enforces demo fallback */
  killSwitch: boolean;
}

function parseEnvInt(key: string, defaultValue: number): number {
  const raw = process.env[key];
  if (!raw) return defaultValue;
  const parsed = parseInt(raw, 10);
  return isNaN(parsed) ? defaultValue : parsed;
}

function parseEnvFloat(key: string, defaultValue: number): number {
  const raw = process.env[key];
  if (!raw) return defaultValue;
  const parsed = parseFloat(raw);
  return isNaN(parsed) ? defaultValue : parsed;
}

export const ENGINE_CONFIG: EngineConfig = {
  maxPromptLength: parseEnvInt("PROMPTFORGE_MAX_PROMPT_LENGTH", 12000),
  maxOutputTokens: parseEnvInt("PROMPTFORGE_MAX_OUTPUT_TOKENS", 4096),
  rateLimitRunsPerHour: parseEnvInt("PROMPTFORGE_RATE_LIMIT_PER_HOUR", 20),
  dailyTokenBudget: parseEnvInt("PROMPTFORGE_DAILY_TOKEN_BUDGET", 500000),
  dailySpendBudgetUsd: parseEnvFloat("PROMPTFORGE_DAILY_SPEND_BUDGET_USD", 2.0),
  compareConcurrencyLimit: parseEnvInt("PROMPTFORGE_COMPARE_CONCURRENCY", 2),
  arenaRateLimitPerHour: parseEnvInt("PROMPTFORGE_ARENA_RATE_LIMIT_PER_HOUR", 15),
  arenaBurstPerMinute: parseEnvInt("PROMPTFORGE_ARENA_BURST_PER_MINUTE", 8),
  arenaMaxOutputChars: parseEnvInt("PROMPTFORGE_ARENA_MAX_OUTPUT_CHARS", 500),
  cacheMaxEntries: parseEnvInt("PROMPTFORGE_CACHE_MAX_ENTRIES", 500),
  cacheTtlMs: parseEnvInt(
    "PROMPTFORGE_CACHE_TTL_MS",
    24 * 60 * 60 * 1000 // 24 hours
  ),
  killSwitch:
    process.env.AI_DISABLED === "true" ||
    process.env.PROMPTFORGE_KILL_SWITCH === "true" ||
    process.env.NEXT_PUBLIC_DEMO_MODE === "true",
};

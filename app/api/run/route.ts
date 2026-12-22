/**
 * PromptForge Prompt Execution API Route
 * POST /api/run
 *
 * Server-side AI route supporting Gemini and OpenAI adapters,
 * per-IP rate limiting, daily token budgets, LRU caching,
 * and optional ephemeral BYOK headers (never logged or stored).
 */

import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { executePrompt } from "@/lib/engine/execute";
import { isKillSwitchActive, getDemoRunResult } from "@/lib/engine/demo-data";
import {
  BudgetExhaustedError,
  GuardValidationError,
  RateLimitError,
  guardRequest,
} from "@/lib/engine/guard";
import { extractByokKey, extractClientIp } from "@/lib/engine/request-helpers";
import { MissingApiKeyError, ProviderError } from "@/lib/providers/types";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const clientIp = extractClientIp(req);
  const byokKey = extractByokKey(req);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INVALID_INPUT",
          message: "Malformed JSON payload in request body.",
        },
      },
      { status: 400 }
    );
  }

  if (typeof body !== "object" || body === null) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INVALID_INPUT",
          message: "Request body must be a valid JSON object.",
        },
      },
      { status: 400 }
    );
  }

  const payload = body as Record<string, unknown>;

  try {
    const promptStr = typeof payload.prompt === "string" ? payload.prompt : "";
    if (!promptStr || promptStr.trim().length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_INPUT",
            message: "Prompt cannot be empty.",
          },
        },
        { status: 400 }
      );
    }

    const maxOutputTokens =
      typeof payload.maxOutputTokens === "number"
        ? payload.maxOutputTokens
        : undefined;

    // Global Kill Switch Check: return cached demo result without consuming rate limit or budget
    if (isKillSwitchActive()) {
      const demoResult = getDemoRunResult(
        promptStr,
        typeof payload.model === "string" ? payload.model : undefined,
        typeof payload.labId === "string" ? payload.labId : undefined
      );
      return NextResponse.json({
        success: true,
        data: demoResult,
        demoData: true,
        killSwitch: true,
      });
    }

    // Route Guard step: enforce payload bounds, daily budget hard stop, and per-IP rate limit
    guardRequest({
      ip: clientIp,
      prompt: promptStr,
      maxOutputTokens,
    });

    const result = await executePrompt({
      prompt: promptStr,
      system: typeof payload.system === "string" ? payload.system : undefined,
      model: typeof payload.model === "string" ? payload.model : undefined,
      temperature:
        typeof payload.temperature === "number"
          ? payload.temperature
          : undefined,
      maxOutputTokens,
      skipCache: Boolean(payload.skipCache),
      apiKey: byokKey,
      ip: clientIp,
      skipRateLimit: true, // Route guard already enforced and tracked per-IP rate limit
    });

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (err: unknown) {
    // 1. Zod input validation errors
    if (err instanceof ZodError) {
      const firstIssue = err.issues[0];
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_INPUT",
            message: firstIssue?.message || "Invalid input parameters.",
            issues: err.issues,
          },
        },
        { status: 400 }
      );
    }

    // 2. Guard validation errors (length/bounds)
    if (err instanceof GuardValidationError) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_INPUT",
            field: err.field,
            message: err.message,
          },
        },
        { status: 400 }
      );
    }

    // 3. Per-IP Rate Limit
    if (err instanceof RateLimitError) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "RATE_LIMITED",
            message: err.message,
            retryAfterSeconds: err.retryAfterSeconds,
          },
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(err.retryAfterSeconds),
          },
        }
      );
    }

    // 4. Global Daily Budget Hard Stop
    if (err instanceof BudgetExhaustedError) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "BUDGET_EXHAUSTED",
            message: err.message,
            currentUsage: err.currentUsage,
            dailyBudget: err.dailyBudget,
          },
        },
        { status: 429 }
      );
    }

    // 5. Missing API Key
    if (err instanceof MissingApiKeyError) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "MISSING_API_KEY",
            provider: err.provider,
            message: err.message,
          },
        },
        { status: 400 }
      );
    }

    // 6. Provider Failure
    if (err instanceof ProviderError) {
      const httpStatus =
        err.statusCode === 404 ||
        err.statusCode === 503 ||
        err.statusCode === 504
          ? err.statusCode
          : 502;
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "PROVIDER_FAILURE",
            provider: err.provider,
            message: err.message,
            statusCode: err.statusCode,
          },
        },
        { status: httpStatus }
      );
    }

    // 7. Generic Internal Error
    const fallbackMessage =
      err instanceof Error
        ? err.message
        : "An unexpected engine error occurred.";
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: fallbackMessage,
        },
      },
      { status: 500 }
    );
  }
}

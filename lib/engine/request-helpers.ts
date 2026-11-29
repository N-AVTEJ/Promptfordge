/**
 * PromptForge Shared Request Helpers
 * Unified client IP extraction and ephemeral BYOK header parsing.
 * Keys are used in-memory for the single request only and are never stored or logged.
 */

import type { NextRequest } from "next/server";

export function cleanIpString(rawIp: string): string {
  let trimmed = rawIp.trim();
  if (trimmed.startsWith("::ffff:")) {
    trimmed = trimmed.slice(7);
  }
  if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}:\d+$/.test(trimmed)) {
    return trimmed.split(":")[0];
  }
  const bracketMatch = /^\[([a-fA-F0-9:]+)\](?::\d+)?$/.exec(trimmed);
  if (bracketMatch && bracketMatch[1]) {
    return bracketMatch[1];
  }
  return trimmed;
}

export function extractClientIp(req: NextRequest): string {
  const reqIp = (req as unknown as { ip?: string }).ip;
  if (reqIp && reqIp.trim().length > 0) {
    return cleanIpString(reqIp);
  }

  const forwardedFor = req.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) return cleanIpString(firstIp);
  }

  const realIp = req.headers.get("x-real-ip");
  if (realIp) return cleanIpString(realIp);

  return "127.0.0.1";
}

export function extractByokKey(req: NextRequest): string | undefined {
  const auth = req.headers.get("authorization");
  if (auth && auth.startsWith("Bearer ")) {
    const token = auth.slice(7).trim();
    if (token.length > 0) return token;
  }

  const key =
    req.headers.get("x-provider-key") ||
    req.headers.get("x-api-key") ||
    req.headers.get("x-byok-api-key") ||
    req.headers.get("x-gemini-key") ||
    req.headers.get("x-openai-key");

  if (key && key.trim().length > 0) {
    return key.trim();
  }
  return undefined;
}

import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert";
import { NextRequest } from "next/server";
import { OllamaProvider } from "../lib/providers/ollama";
import { getProvider } from "../lib/providers/index";
import { ProviderError } from "../lib/providers/types";
import { executePrompt } from "../lib/engine/execute";
import { engineCache } from "../lib/engine/cache";
import { resetGuardState } from "../lib/engine/guard";
import { POST } from "../app/api/run/route";

describe("Ollama Local AI Provider", () => {
  const originalFetch = global.fetch;
  const savedEnv = {
    OLLAMA_BASE_URL: process.env.OLLAMA_BASE_URL,
    OLLAMA_API_KEY: process.env.OLLAMA_API_KEY,
    OLLAMA_MODEL: process.env.OLLAMA_MODEL,
    OLLAMA_TIMEOUT_MS: process.env.OLLAMA_TIMEOUT_MS,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
  };

  beforeEach(() => {
    engineCache.clear();
    resetGuardState();
    process.env.OLLAMA_BASE_URL = "http://localhost:11434";
    process.env.OLLAMA_API_KEY = "";
    process.env.OLLAMA_MODEL = "qwen3.5:4b";
    delete process.env.OLLAMA_TIMEOUT_MS;
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    for (const [key, val] of Object.entries(savedEnv)) {
      if (val === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = val;
      }
    }
  });

  it("is available without an API key when OLLAMA_BASE_URL is set", () => {
    const provider = new OllamaProvider();
    assert.strictEqual(provider.isAvailable(), true);
    assert.strictEqual(provider.defaultModel, "qwen3.5:4b");
    assert.strictEqual(getProvider("ollama").name, "ollama");
    assert.strictEqual(getProvider("qwen3.5:4b").name, "ollama");
  });

  it("sends POST /api/chat with model, messages, stream: false, think: false, and no Authorization header when OLLAMA_API_KEY is empty", async () => {
    let capturedUrl = "";
    let capturedHeaders: Record<string, string> = {};
    let capturedBody: Record<string, unknown> = {};

    global.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      capturedUrl = String(url);
      capturedHeaders = (init?.headers as Record<string, string>) || {};
      capturedBody = JSON.parse(String(init?.body || "{}"));
      return {
        ok: true,
        status: 200,
        json: async () => ({
          model: "qwen3.5:4b",
          message: { role: "assistant", content: "Hello from Ollama!" },
          done: true,
          done_reason: "stop",
          prompt_eval_count: 12,
          eval_count: 6,
        }),
      } as unknown as Response;
    }) as unknown as typeof fetch;

    const provider = new OllamaProvider();
    const res = await provider.run({
      prompt: "Say hello",
      system: "Be brief.",
      temperature: 0.3,
    });

    assert.strictEqual(capturedUrl, "http://localhost:11434/api/chat");
    assert.strictEqual(capturedHeaders["Authorization"], undefined);
    assert.strictEqual(capturedBody.model, "qwen3.5:4b");
    assert.strictEqual(capturedBody.stream, false);
    assert.strictEqual(capturedBody.think, false);
    assert.deepStrictEqual(capturedBody.messages, [
      { role: "system", content: "Be brief." },
      { role: "user", content: "Say hello" },
    ]);
    assert.strictEqual(res.text, "Hello from Ollama!");
    assert.strictEqual(res.tokensIn, 12);
    assert.strictEqual(res.tokensOut, 6);
  });

  it("includes Authorization header only when OLLAMA_API_KEY is configured", async () => {
    process.env.OLLAMA_API_KEY = "local-secret-token";
    let capturedHeaders: Record<string, string> = {};

    global.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      capturedHeaders = (init?.headers as Record<string, string>) || {};
      return {
        ok: true,
        status: 200,
        json: async () => ({
          message: { role: "assistant", content: "Authenticated reply" },
          done: true,
        }),
      } as unknown as Response;
    }) as unknown as typeof fetch;

    const provider = new OllamaProvider();
    const res = await provider.run({ prompt: "Test auth" });
    assert.strictEqual(capturedHeaders["Authorization"], "Bearer local-secret-token");
    assert.strictEqual(res.text, "Authenticated reply");
  });

  it("retries without `think` when an Ollama model rejects the think field", async () => {
    const bodies: Array<Record<string, unknown>> = [];

    global.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      const parsed = JSON.parse(String(init?.body || "{}"));
      bodies.push(parsed);
      if (bodies.length === 1) {
        return {
          ok: false,
          status: 400,
          statusText: "Bad Request",
          clone() {
            return this;
          },
          json: async () => ({ error: "model does not support think" }),
        } as unknown as Response;
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          message: { role: "assistant", content: "Fallback succeeded" },
          done: true,
        }),
      } as unknown as Response;
    }) as unknown as typeof fetch;

    const provider = new OllamaProvider();
    const res = await provider.run({ prompt: "Hello" });
    assert.strictEqual(bodies.length, 2);
    assert.strictEqual(bodies[0].think, false);
    assert.strictEqual("think" in bodies[1], false);
    assert.strictEqual(res.text, "Fallback succeeded");
  });

  it("handles Ollama not running with status 503", async () => {
    global.fetch = (async () => {
      const err = new TypeError("fetch failed");
      (err as unknown as { cause: { code: string } }).cause = { code: "ECONNREFUSED" };
      throw err;
    }) as unknown as typeof fetch;

    const provider = new OllamaProvider();
    await assert.rejects(
      async () => provider.run({ prompt: "Hello" }),
      (err: unknown) => {
        assert.ok(err instanceof ProviderError);
        assert.strictEqual(err.statusCode, 503);
        assert.ok(err.message.includes("Could not connect to Ollama"));
        return true;
      }
    );
  });

  it("handles model not found with status 404", async () => {
    global.fetch = (async () => {
      return {
        ok: false,
        status: 404,
        statusText: "Not Found",
        json: async () => ({ error: 'model "qwen3.5:4b" not found' }),
      } as unknown as Response;
    }) as unknown as typeof fetch;

    const provider = new OllamaProvider();
    await assert.rejects(
      async () => provider.run({ prompt: "Hello" }),
      (err: unknown) => {
        assert.ok(err instanceof ProviderError);
        assert.strictEqual(err.statusCode, 404);
        assert.ok(err.message.includes("ollama pull"));
        return true;
      }
    );
  });

  it("handles request timeout with status 504", async () => {
    process.env.OLLAMA_TIMEOUT_MS = "20";
    global.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const err = new Error("Aborted");
          err.name = "AbortError";
          reject(err);
        });
      });
    }) as unknown as typeof fetch;

    const provider = new OllamaProvider();
    await assert.rejects(
      async () => provider.run({ prompt: "Slow request" }),
      (err: unknown) => {
        assert.ok(err instanceof ProviderError);
        assert.strictEqual(err.statusCode, 504);
        assert.ok(err.message.includes("timed out"));
        return true;
      }
    );
  });

  it("handles invalid API response missing message.content with status 502", async () => {
    global.fetch = (async () => {
      return {
        ok: true,
        status: 200,
        json: async () => ({ unexpected: true }),
      } as unknown as Response;
    }) as unknown as typeof fetch;

    const provider = new OllamaProvider();
    await assert.rejects(
      async () => provider.run({ prompt: "Hello" }),
      (err: unknown) => {
        assert.ok(err instanceof ProviderError);
        assert.strictEqual(err.statusCode, 502);
        assert.ok(err.message.includes("invalid response"));
        return true;
      }
    );
  });

  it("routes executePrompt and POST /api/run to local Ollama automatically when configured without cloud keys", async () => {
    global.fetch = (async () => {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          model: "qwen3.5:4b",
          message: { role: "assistant", content: "Routed via local Ollama" },
          done: true,
          prompt_eval_count: 10,
          eval_count: 5,
        }),
      } as unknown as Response;
    }) as unknown as typeof fetch;

    const result = await executePrompt({
      prompt: "Explain tokens",
      model: "gemini-1.5-flash",
    });
    assert.strictEqual(result.provider, "ollama");
    assert.strictEqual(result.model, "qwen3.5:4b");
    assert.strictEqual(result.costEstimateUsd, 0);
    assert.strictEqual(result.text, "Routed via local Ollama");

    const req = new NextRequest("http://localhost:3000/api/run", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "127.0.0.1" },
      body: JSON.stringify({ prompt: "Explain prompts", model: "ollama" }),
    });
    const res = await POST(req);
    assert.strictEqual(res.status, 200);
    const json = await res.json();
    assert.strictEqual(json.success, true);
    assert.strictEqual(json.data.provider, "ollama");
    assert.strictEqual(json.data.model, "qwen3.5:4b");
    assert.strictEqual(json.data.text, "Routed via local Ollama");
  });
});

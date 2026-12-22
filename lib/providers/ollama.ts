import {
  Provider,
  ProviderChatMessage,
  ProviderError,
  ProviderRunOptions,
  ProviderRunResult,
} from "./types";

const DEFAULT_OLLAMA_MODEL = "qwen3.5:4b";
const DEFAULT_OLLAMA_TIMEOUT_MS = 60_000;

interface OllamaChatResponse {
  model?: string;
  message?: {
    role?: string;
    content?: unknown;
  };
  done?: boolean;
  done_reason?: string;
  prompt_eval_count?: number;
  eval_count?: number;
  error?: string;
}

export class OllamaProvider implements Provider {
  readonly name = "ollama";

  get defaultModel(): string {
    const envModel = process.env.OLLAMA_MODEL?.trim();
    return envModel && envModel.length > 0 ? envModel : DEFAULT_OLLAMA_MODEL;
  }

  get supportedModels(): readonly string[] {
    return [this.defaultModel];
  }

  private resolveBaseUrl(): string | null {
    const raw = process.env.OLLAMA_BASE_URL?.trim();
    if (!raw) return null;
    return raw.replace(/\/+$/, "");
  }

  private resolveApiKey(explicitKey?: string): string | null {
    if (explicitKey && explicitKey.trim().length > 0) {
      return explicitKey.trim();
    }
    const envKey = process.env.OLLAMA_API_KEY?.trim();
    return envKey && envKey.length > 0 ? envKey : null;
  }

  private resolveTimeoutMs(): number {
    const raw = process.env.OLLAMA_TIMEOUT_MS?.trim();
    if (!raw) return DEFAULT_OLLAMA_TIMEOUT_MS;
    const parsed = parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0
      ? parsed
      : DEFAULT_OLLAMA_TIMEOUT_MS;
  }

  private resolveModel(requestedModel?: string): string {
    const trimmed = requestedModel?.trim();
    if (!trimmed || trimmed.toLowerCase() === "ollama") {
      return this.defaultModel;
    }
    if (trimmed.toLowerCase().startsWith("ollama:")) {
      const stripped = trimmed.slice("ollama:".length).trim();
      return stripped || this.defaultModel;
    }
    if (
      trimmed.toLowerCase() === this.defaultModel.toLowerCase() ||
      trimmed.includes(":")
    ) {
      return trimmed;
    }
    return this.defaultModel;
  }

  isAvailable(): boolean {
    return this.resolveBaseUrl() !== null;
  }

  private async postChat(
    url: string,
    body: Record<string, unknown>,
    apiKey: string | null,
    timeoutMs: number
  ): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (apiKey) {
      headers["Authorization"] = `Bearer ${apiKey}`;
    }

    try {
      return await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (err: unknown) {
      if (
        err instanceof Error &&
        (err.name === "AbortError" || err.name === "TimeoutError")
      ) {
        const seconds = Math.max(1, Math.round(timeoutMs / 1000));
        throw new ProviderError(
          "ollama",
          `Ollama request timed out after ${seconds}s. Ensure the local model is loaded and responsive.`,
          504
        );
      }

      const rawMessage = err instanceof Error ? err.message : String(err);
      const causeCode =
        err && typeof err === "object" && "cause" in err
          ? String(
              (err as { cause?: { code?: string } }).cause?.code ?? ""
            )
          : "";

      if (
        causeCode === "ECONNREFUSED" ||
        causeCode === "ENOTFOUND" ||
        /econnrefused|fetch failed|network|socket|connect/i.test(rawMessage)
      ) {
        const baseUrl = this.resolveBaseUrl() || "http://localhost:11434";
        throw new ProviderError(
          "ollama",
          `Could not connect to Ollama at ${baseUrl}. Make sure Ollama is running locally (ollama serve).`,
          503
        );
      }

      throw new ProviderError("ollama", `Connection failed: ${rawMessage}`, 503);
    } finally {
      clearTimeout(timer);
    }
  }

  async run(options: ProviderRunOptions): Promise<ProviderRunResult> {
    const baseUrl = this.resolveBaseUrl();
    if (!baseUrl) {
      throw new ProviderError(
        "ollama",
        "OLLAMA_BASE_URL is not configured on the server.",
        503
      );
    }

    const model = this.resolveModel(options.model);
    const apiKey = this.resolveApiKey(options.apiKey);
    const timeoutMs = this.resolveTimeoutMs();
    const url = `${baseUrl}/api/chat`;

    const messages: ProviderChatMessage[] =
      options.messages && options.messages.length > 0
        ? options.messages
        : [
            ...(options.system && options.system.trim().length > 0
              ? [{ role: "system" as const, content: options.system.trim() }]
              : []),
            { role: "user" as const, content: options.prompt },
          ];

    const ollamaOptions: Record<string, unknown> = {
      temperature: options.temperature ?? 0.7,
    };
    if (options.maxOutputTokens) {
      ollamaOptions.num_predict = options.maxOutputTokens;
    }

    const requestBody: Record<string, unknown> = {
      model,
      messages,
      stream: false,
      think: false,
      options: ollamaOptions,
    };

    const startTime = performance.now();

    let response = await this.postChat(url, requestBody, apiKey, timeoutMs);

    // Retry once without `think` if an older Ollama version or model rejects the `think` field
    if (response.status === 400) {
      let errText = "";
      try {
        const cloned = response.clone();
        const errJson = (await cloned.json()) as { error?: string };
        errText = errJson?.error || "";
      } catch {
        try {
          errText = await response.clone().text();
        } catch {
          errText = "";
        }
      }

      if (/think/i.test(errText)) {
        const fallbackBody = { ...requestBody };
        delete fallbackBody.think;
        response = await this.postChat(url, fallbackBody, apiKey, timeoutMs);
      }
    }

    const latencyMs = Math.round(performance.now() - startTime);

    if (!response.ok) {
      let errorDetail = `Request failed with status ${response.status} (${response.statusText})`;
      try {
        const errData = (await response.json()) as { error?: string };
        if (errData?.error && typeof errData.error === "string") {
          errorDetail = errData.error;
        }
      } catch {
        // Non-JSON error body fallback
      }

      if (
        response.status === 404 ||
        /not found|pull/i.test(errorDetail)
      ) {
        throw new ProviderError(
          "ollama",
          `Ollama model "${model}" was not found. Pull it locally with: ollama pull ${model}`,
          404
        );
      }

      throw new ProviderError("ollama", errorDetail, response.status);
    }

    let data: OllamaChatResponse;
    try {
      data = (await response.json()) as OllamaChatResponse;
    } catch {
      throw new ProviderError(
        "ollama",
        "Ollama returned an invalid or non-JSON response.",
        502
      );
    }

    if (!data || typeof data !== "object") {
      throw new ProviderError(
        "ollama",
        "Ollama returned an invalid response payload.",
        502
      );
    }

    if (typeof data.error === "string" && data.error.trim().length > 0) {
      if (/not found|pull/i.test(data.error)) {
        throw new ProviderError(
          "ollama",
          `Ollama model "${model}" was not found. Pull it locally with: ollama pull ${model}`,
          404
        );
      }
      throw new ProviderError("ollama", data.error, 502);
    }

    if (
      !data.message ||
      typeof data.message !== "object" ||
      typeof data.message.content !== "string"
    ) {
      throw new ProviderError(
        "ollama",
        "Ollama returned an invalid response missing message.content.",
        502
      );
    }

    const text = data.message.content.trim();
    if (!text) {
      throw new ProviderError(
        "ollama",
        "Ollama returned an empty response.",
        502
      );
    }

    const tokensIn =
      typeof data.prompt_eval_count === "number" && data.prompt_eval_count >= 0
        ? data.prompt_eval_count
        : Math.max(1, Math.ceil(options.prompt.length / 4));
    const tokensOut =
      typeof data.eval_count === "number" && data.eval_count >= 0
        ? data.eval_count
        : Math.max(1, Math.ceil(text.length / 4));

    return {
      text,
      tokensIn,
      tokensOut,
      latencyMs,
      finishReason: data.done_reason || "stop",
    };
  }
}

export const ollamaProvider = new OllamaProvider();

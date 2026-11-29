/**
 * PromptForge Ground-Truth Benchmark Suite (/content/benchmark.ts)
 *
 * 20 deterministic tasks across 5 categories:
 *   - math (4)
 *   - extraction (4)
 *   - classification (4)
 *   - short_qa (4)
 *   - format (4)
 *
 * Scored strictly by exact-match or deterministic rule checks (NO LLM judge).
 */

export type BenchmarkCategory =
  | "math"
  | "extraction"
  | "classification"
  | "short_qa"
  | "format";

export type BenchmarkCheckType =
  | "exact_number"
  | "contains_exact"
  | "json_keys"
  | "csv_rows"
  | "bullet_count"
  | "xml_tag";

export interface BenchmarkTask {
  id: string;
  category: BenchmarkCategory;
  title: string;
  prompt: string;
  expectedAnswer: string;
  checkType: BenchmarkCheckType;
  requiredKeys?: string[];
  minCount?: number;
  tagName?: string;
}

export const BENCHMARK_TASKS: BenchmarkTask[] = [
  // 1-4: Math
  {
    id: "bench-01",
    category: "math",
    title: "Multi-step Arithmetic",
    prompt: "Compute (18 * 4) + (36 / 3) - 9. Return the final number.",
    expectedAnswer: "75",
    checkType: "exact_number",
  },
  {
    id: "bench-02",
    category: "math",
    title: "Percentage Discount",
    prompt: "A server costs $240 per month. With a 15% annual discount, what is the discounted monthly price in dollars?",
    expectedAnswer: "204",
    checkType: "exact_number",
  },
  {
    id: "bench-03",
    category: "math",
    title: "Latency Budget Sum",
    prompt: "Three microservices take 45ms, 120ms, and 35ms sequentially. What is the total latency in ms?",
    expectedAnswer: "200",
    checkType: "exact_number",
  },
  {
    id: "bench-04",
    category: "math",
    title: "Token Throughput",
    prompt: "If a model generates 80 tokens per second, how many tokens does it generate in 12 seconds?",
    expectedAnswer: "960",
    checkType: "exact_number",
  },

  // 5-8: Extraction
  {
    id: "bench-05",
    category: "extraction",
    title: "Order ID Extraction",
    prompt: "Extract only the order ID from this log: '2026-04-01 INFO Payment processed for ORD-94821 by stripe_v2.'",
    expectedAnswer: "ORD-94821",
    checkType: "contains_exact",
  },
  {
    id: "bench-06",
    category: "extraction",
    title: "Email Extraction",
    prompt: "Extract the support email address from: 'Contact billing@acme-cloud.io for enterprise invoice inquiries.'",
    expectedAnswer: "billing@acme-cloud.io",
    checkType: "contains_exact",
  },
  {
    id: "bench-07",
    category: "extraction",
    title: "ISO Date Extraction",
    prompt: "Extract the release date in YYYY-MM-DD format: 'The v2.4.0 patch shipped on 2026-11-14 after QA signoff.'",
    expectedAnswer: "2026-11-14",
    checkType: "contains_exact",
  },
  {
    id: "bench-08",
    category: "extraction",
    title: "HTTP Status Code Extraction",
    prompt: "Extract the HTTP status code from: 'Upstream gateway returned 503 Service Unavailable during failover.'",
    expectedAnswer: "503",
    checkType: "contains_exact",
  },

  // 9-12: Classification
  {
    id: "bench-09",
    category: "classification",
    title: "Sentiment Classification",
    prompt: "Classify the sentiment as POSITIVE, NEGATIVE, or NEUTRAL: 'The new deployment cut p99 latency in half and our users love it.'",
    expectedAnswer: "POSITIVE",
    checkType: "contains_exact",
  },
  {
    id: "bench-10",
    category: "classification",
    title: "Incident Severity",
    prompt: "Classify severity as CRITICAL or LOW: 'Production database primary is unreachable; all customer checkouts are failing.'",
    expectedAnswer: "CRITICAL",
    checkType: "contains_exact",
  },
  {
    id: "bench-11",
    category: "classification",
    title: "Spam Detection",
    prompt: "Classify as SPAM or HAM: 'CONGRATULATIONS! Click here immediately to claim your $10,000,000 prize wire transfer!'",
    expectedAnswer: "SPAM",
    checkType: "contains_exact",
  },
  {
    id: "bench-12",
    category: "classification",
    title: "Intent Routing",
    prompt: "Classify customer intent as REFUND or BILLING_INFO: 'I was charged twice for my April subscription and need my money back.'",
    expectedAnswer: "REFUND",
    checkType: "contains_exact",
  },

  // 13-16: Short QA
  {
    id: "bench-13",
    category: "short_qa",
    title: "Binary Search Complexity",
    prompt: "What is the worst-case time complexity of binary search on a sorted array of n elements? Answer using Big-O notation.",
    expectedAnswer: "O(log n)",
    checkType: "contains_exact",
  },
  {
    id: "bench-14",
    category: "short_qa",
    title: "HTTP 404 Meaning",
    prompt: "What standard phrase corresponds to HTTP status code 404?",
    expectedAnswer: "Not Found",
    checkType: "contains_exact",
  },
  {
    id: "bench-15",
    category: "short_qa",
    title: "Capital of Japan",
    prompt: "What is the capital city of Japan?",
    expectedAnswer: "Tokyo",
    checkType: "contains_exact",
  },
  {
    id: "bench-16",
    category: "short_qa",
    title: "SHA-256 Digest Length",
    prompt: "How many bits are in a SHA-256 hash digest?",
    expectedAnswer: "256",
    checkType: "exact_number",
  },

  // 17-20: Format Tasks
  {
    id: "bench-17",
    category: "format",
    title: "Strict JSON Object",
    prompt: "Return a valid JSON object with keys 'service' and 'status' (e.g. {\"service\": \"auth\", \"status\": \"healthy\"}).",
    expectedAnswer: '{"service": "auth", "status": "healthy"}',
    checkType: "json_keys",
    requiredKeys: ["service", "status"],
  },
  {
    id: "bench-18",
    category: "format",
    title: "JSON Incident Schema",
    prompt: "Return a valid JSON object with keys 'id', 'severity', and 'resolved'.",
    expectedAnswer: '{"id": "INC-101", "severity": "HIGH", "resolved": true}',
    checkType: "json_keys",
    requiredKeys: ["id", "severity", "resolved"],
  },
  {
    id: "bench-19",
    category: "format",
    title: "3-Bullet Checklist",
    prompt: "List exactly 3 deployment safety checks using markdown bullet points (- item).",
    expectedAnswer: "- Run unit tests\n- Verify env config\n- Monitor error rate",
    checkType: "bullet_count",
    minCount: 3,
  },
  {
    id: "bench-20",
    category: "format",
    title: "XML Tagged Summary",
    prompt: "Wrap a one-sentence summary of prompt caching inside <summary>...</summary> XML tags.",
    expectedAnswer: "<summary>Prompt caching stores deterministic responses to reduce latency and cost.</summary>",
    checkType: "xml_tag",
    tagName: "summary",
  },
];

export interface BenchmarkCheckResult {
  passed: boolean;
  reason: string;
}

/**
 * Deterministic exact-match / rule-based scorer for a benchmark task.
 * Never invokes an LLM judge.
 */
export function scoreBenchmarkOutput(
  task: BenchmarkTask,
  output: string
): BenchmarkCheckResult {
  const safeOutput = (output || "").trim();
  if (!safeOutput) {
    return { passed: false, reason: "Empty output" };
  }

  switch (task.checkType) {
    case "exact_number": {
      const target = task.expectedAnswer.trim();
      const numbers: string[] = safeOutput.match(/-?\d+(?:\.\d+)?/g) ?? [];
      const passed = numbers.includes(target);
      return {
        passed,
        reason: passed
          ? `Exact number ${target} matched`
          : `Expected number ${target}, found [${numbers.slice(0, 3).join(", ")}]`,
      };
    }

    case "contains_exact": {
      const target = task.expectedAnswer.trim().toLowerCase();
      const passed = safeOutput.toLowerCase().includes(target);
      return {
        passed,
        reason: passed
          ? `Exact match "${task.expectedAnswer}" found`
          : `Missing expected string "${task.expectedAnswer}"`,
      };
    }

    case "json_keys": {
      let jsonStr = safeOutput;
      const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(safeOutput);
      if (fence && fence[1]) {
        jsonStr = fence[1].trim();
      } else {
        const start = jsonStr.indexOf("{");
        const end = jsonStr.lastIndexOf("}");
        if (start !== -1 && end > start) {
          jsonStr = jsonStr.slice(start, end + 1);
        }
      }
      try {
        const parsed = JSON.parse(jsonStr) as Record<string, unknown>;
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          return { passed: false, reason: "Parsed JSON is not an object" };
        }
        const keys = task.requiredKeys || [];
        const missing = keys.filter((k) => !(k in parsed));
        if (missing.length > 0) {
          return { passed: false, reason: `Missing JSON keys: ${missing.join(", ")}` };
        }
        return { passed: true, reason: `Valid JSON with keys [${keys.join(", ")}]` };
      } catch {
        return { passed: false, reason: "Invalid JSON syntax" };
      }
    }

    case "csv_rows": {
      const lines = safeOutput
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => l.length > 0 && !l.startsWith("```"));
      const minRows = task.minCount ?? 2;
      const passed = lines.length >= minRows && lines.every((l) => l.includes(","));
      return {
        passed,
        reason: passed
          ? `Valid CSV with ${lines.length} rows`
          : `Expected >= ${minRows} comma-separated rows`,
      };
    }

    case "bullet_count": {
      const lines = safeOutput
        .split("\n")
        .map((l) => l.trim())
        .filter((l) => /^[*\-•]\s+/.test(l) || /^\d+[.)]\s+/.test(l));
      const minCount = task.minCount ?? 3;
      const passed = lines.length >= minCount;
      return {
        passed,
        reason: passed
          ? `Found ${lines.length} bullet items`
          : `Expected >= ${minCount} bullets, found ${lines.length}`,
      };
    }

    case "xml_tag": {
      const tag = task.tagName || "summary";
      const regex = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]+?</${tag}>`, "i");
      const passed = regex.test(safeOutput);
      return {
        passed,
        reason: passed
          ? `Found well-formed <${tag}>...</${tag}> tag`
          : `Missing <${tag}>...</${tag}> XML tag`,
      };
    }

    default:
      return { passed: false, reason: "Unsupported check type" };
  }
}

export interface TechniqueBenchmarkRow {
  techniqueId: string;
  techniqueName: string;
  passedCount: number;
  totalTasks: number;
  passRatePct: number;
  byCategory: Record<BenchmarkCategory, { passed: number; total: number }>;
  isDemoData: boolean;
}

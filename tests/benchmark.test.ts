import { describe, it } from "node:test";
import assert from "node:assert";
import {
  BENCHMARK_TASKS,
  scoreBenchmarkOutput,
} from "../content/benchmark";

describe("Ground-Truth Benchmark Suite (/content/benchmark.ts)", () => {
  it("defines exactly 20 ground-truth tasks across all 5 categories", () => {
    assert.strictEqual(BENCHMARK_TASKS.length, 20);
    const categories = new Set(BENCHMARK_TASKS.map((t) => t.category));
    assert.deepStrictEqual(
      Array.from(categories).sort(),
      ["classification", "extraction", "format", "math", "short_qa"]
    );
    const ids = new Set(BENCHMARK_TASKS.map((t) => t.id));
    assert.strictEqual(ids.size, 20);
  });

  it("scores every expectedAnswer as passing deterministically without an LLM judge", () => {
    for (const task of BENCHMARK_TASKS) {
      const res = scoreBenchmarkOutput(task, task.expectedAnswer);
      assert.strictEqual(
        res.passed,
        true,
        `Task ${task.id} (${task.title}) failed its own expectedAnswer: ${res.reason}`
      );
    }
  });

  it("rejects empty, wrong numbers, missing JSON keys, insufficient bullets, and missing XML tags", () => {
    const mathTask = BENCHMARK_TASKS.find((t) => t.id === "bench-01")!;
    assert.strictEqual(scoreBenchmarkOutput(mathTask, "").passed, false);
    assert.strictEqual(scoreBenchmarkOutput(mathTask, "The answer is 42").passed, false);
    assert.strictEqual(scoreBenchmarkOutput(mathTask, "The answer is 75.").passed, true);

    const jsonTask = BENCHMARK_TASKS.find((t) => t.id === "bench-17")!;
    assert.strictEqual(scoreBenchmarkOutput(jsonTask, '{"service":"auth"}').passed, false);
    assert.strictEqual(
      scoreBenchmarkOutput(jsonTask, '```json\n{"service":"auth","status":"ok"}\n```').passed,
      true
    );

    const bulletTask = BENCHMARK_TASKS.find((t) => t.id === "bench-19")!;
    assert.strictEqual(scoreBenchmarkOutput(bulletTask, "- one\n- two").passed, false);
    assert.strictEqual(scoreBenchmarkOutput(bulletTask, "- one\n- two\n- three").passed, true);

    const xmlTask = BENCHMARK_TASKS.find((t) => t.id === "bench-20")!;
    assert.strictEqual(scoreBenchmarkOutput(xmlTask, "Prompt caching is fast.").passed, false);
    assert.strictEqual(
      scoreBenchmarkOutput(xmlTask, "<summary>Prompt caching is fast.</summary>").passed,
      true
    );
  });
});

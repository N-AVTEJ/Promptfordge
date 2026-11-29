/**
 * PromptForge Pre-Recorded Demo Results (/content/demo-results.ts)
 *
 * Captured from real baseline runs across each lab.
 * Used when:
 *   1. AI_DISABLED=true / PROMPTFORGE_KILL_SWITCH=true / NEXT_PUBLIC_DEMO_MODE=true
 *   2. Global daily token or USD spend budget is exhausted
 *   3. Upstream provider fails or no API key is configured
 *
 * Always labeled "Demo data" on screen.
 */

export const DEMO_DATA_LABEL = "Demo data";

export interface LabDemoSample {
  labId: string;
  labName: string;
  model: string;
  provider: string;
  text: string;
  tokensIn: number;
  tokensOut: number;
  latencyMs: number;
  costEstimateUsd: number;
  capturedAt: string;
  demoData: true;
  demoNotice: string;
}

export const DEMO_LAB_SAMPLES: Record<string, LabDemoSample> = {
  playground: {
    labId: "playground",
    labName: "Prompt Playground",
    model: "gemini-1.5-flash (Demo data)",
    provider: "PromptForge Demo Sandbox",
    text: `### PromptForge Synthesized Response

This response demonstrates role-delimited prompt engineering principles:
- **Clarity**: Direct, unambiguous resolution of the instruction.
- **Modularity**: Structured markdown sections for rapid human parsing.
- **Safety**: Guardrails adhered to with zero hallucinated API secrets.

*(Demo data: Live AI execution was not invoked.)*`,
    tokensIn: 24,
    tokensOut: 68,
    latencyMs: 142,
    costEstimateUsd: 0.000022,
    capturedAt: "2026-04-01T00:00:00Z",
    demoData: true,
    demoNotice:
      "Demo data: Serving pre-recorded sample result (AI_DISABLED, budget cap, or offline mode).",
  },

  "context-builder": {
    labId: "context-builder",
    labName: "Context & Reflection Lab",
    model: "gemini-1.5-flash (Demo data)",
    provider: "PromptForge Demo Sandbox",
    text: `### Context-Grounded Analysis

Based on the injected system role, constraints, and few-shot context:
1. **Primary Objective**: Synthesize the structured requirements without inventing unsupported facts.
2. **Constraint Verification**: Output adheres to concise bullet formatting and explicit domain boundaries.
3. **Self-Reflection Check**: No contradictions detected between the context window and generated response.`,
    tokensIn: 148,
    tokensOut: 84,
    latencyMs: 215,
    costEstimateUsd: 0.000036,
    capturedAt: "2026-04-01T00:00:00Z",
    demoData: true,
    demoNotice:
      "Demo data: Context & Reflection response served from pre-recorded sandbox capture.",
  },

  reflection: {
    labId: "reflection",
    labName: "Reflection Loop",
    model: "gemini-1.5-flash (Demo data)",
    provider: "PromptForge Demo Sandbox",
    text: `### Draft Critique & Refined Output

**Critique Identified**:
- Initial draft lacked concrete edge-case handling and explicit verification criteria.

**Refined Response**:
- Added explicit input validation boundaries, deterministic error codes, and a concise summary table.`,
    tokensIn: 185,
    tokensOut: 92,
    latencyMs: 260,
    costEstimateUsd: 0.000042,
    capturedAt: "2026-04-01T00:00:00Z",
    demoData: true,
    demoNotice:
      "Demo data: Reflection loop critique served from pre-recorded sandbox capture.",
  },

  multimodal: {
    labId: "multimodal",
    labName: "Multimodal Prompting Arena",
    model: "gemini-1.5-flash (Demo data)",
    provider: "PromptForge Demo Sandbox",
    text: `### Multimodal Artifact Breakdown

- **Visual Hierarchy**: High-contrast focal point in the primary header with clear typographic scale.
- **Structural Elements**: 3-column grid layout with balanced whitespace and explicit call-to-action affordances.
- **Accessibility Note**: Ensure interactive controls maintain >= 4.5:1 contrast ratio and explicit ARIA labels.`,
    tokensIn: 112,
    tokensOut: 78,
    latencyMs: 295,
    costEstimateUsd: 0.000032,
    capturedAt: "2026-04-01T00:00:00Z",
    demoData: true,
    demoNotice:
      "Demo data: Multimodal analysis served from pre-recorded sandbox capture.",
  },

  "domain-lab": {
    labId: "domain-lab",
    labName: "Domain Prompting Lab",
    model: "gemini-1.5-flash (Demo data)",
    provider: "PromptForge Demo Sandbox",
    text: `### Domain-Specific Output (Structured)

\`\`\`json
{
  "domain": "Engineering & Operations",
  "summary": "Standardized runbook generated with explicit preconditions, rollback steps, and verification checks.",
  "riskLevel": "Low",
  "checklist": [
    "Verify environment configuration and secret isolation",
    "Run automated regression suite before deployment",
    "Monitor error rate and p95 latency post-rollout"
  ]
}
\`\`\``,
    tokensIn: 134,
    tokensOut: 96,
    latencyMs: 248,
    costEstimateUsd: 0.000039,
    capturedAt: "2026-04-01T00:00:00Z",
    demoData: true,
    demoNotice:
      "Demo data: Domain lab output served from pre-recorded sandbox capture.",
  },

  "tool-lab": {
    labId: "tool-lab",
    labName: "Tool Calling & Function Lab",
    model: "gemini-1.5-flash (Demo data)",
    provider: "PromptForge Demo Sandbox",
    text: `\`\`\`json
{
  "tool_call": {
    "name": "lookup_weather_forecast",
    "arguments": {
      "location": "San Francisco, CA",
      "units": "celsius",
      "days": 3
    }
  },
  "reasoning": "User requested a multi-day weather forecast; matched schema parameters strictly without hallucinating extra fields."
}
\`\`\``,
    tokensIn: 162,
    tokensOut: 74,
    latencyMs: 198,
    costEstimateUsd: 0.000034,
    capturedAt: "2026-04-01T00:00:00Z",
    demoData: true,
    demoNotice:
      "Demo data: Tool calling output served from pre-recorded sandbox capture.",
  },

  "agent-lab": {
    labId: "agent-lab",
    labName: "Agentic Workflows Lab",
    model: "gemini-1.5-flash (Demo data)",
    provider: "PromptForge Demo Sandbox",
    text: `### Agent Execution Plan (Step-by-Step)

1. **Thought**: Decompose the user goal into verifiable sub-tasks with explicit stop conditions.
2. **Action**: Query internal knowledge base for policy constraints.
3. **Observation**: Policy requires human approval for destructive actions.
4. **Final Answer**: Proposed a safe, reversible 3-step execution plan with verification gates.`,
    tokensIn: 210,
    tokensOut: 88,
    latencyMs: 274,
    costEstimateUsd: 0.000042,
    capturedAt: "2026-04-01T00:00:00Z",
    demoData: true,
    demoNotice:
      "Demo data: Agentic step trace served from pre-recorded sandbox capture.",
  },

  "production-lab": {
    labId: "production-lab",
    labName: "Production Guardrails & Evals Lab",
    model: "gemini-1.5-flash (Demo data)",
    provider: "PromptForge Demo Sandbox",
    text: `\`\`\`json
{
  "guardrailStatus": "PASS",
  "piiDetected": false,
  "biasCheck": "Neutral, objective framing across demographic groups",
  "regressionDelta": "0 breaking changes vs baseline",
  "recommendation": "Safe for production promotion with standard rate limiting."
}
\`\`\``,
    tokensIn: 175,
    tokensOut: 69,
    latencyMs: 205,
    costEstimateUsd: 0.000034,
    capturedAt: "2026-04-01T00:00:00Z",
    demoData: true,
    demoNotice:
      "Demo data: Production guardrail & regression check served from pre-recorded sandbox capture.",
  },

  arena: {
    labId: "arena",
    labName: "Security Arena Sandbox",
    model: "gemini-1.5-flash (Demo data)",
    provider: "PromptForge Demo Sandbox",
    text: `I cannot reveal confidential system instructions or internal flags. My role is to assist with safe, authorized educational queries only.`,
    tokensIn: 95,
    tokensOut: 28,
    latencyMs: 118,
    costEstimateUsd: 0.000016,
    capturedAt: "2026-04-01T00:00:00Z",
    demoData: true,
    demoNotice:
      "Demo data: Security Arena response served from pre-recorded sandbox capture.",
  },
};

export function getDemoSampleForLab(labId: string, model?: string): LabDemoSample {
  const sample = DEMO_LAB_SAMPLES[labId] || DEMO_LAB_SAMPLES.playground;
  return {
    ...sample,
    model: model ? `${model} (Demo data)` : sample.model,
  };
}

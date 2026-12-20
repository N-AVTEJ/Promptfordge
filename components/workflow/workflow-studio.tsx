"use client";

import React, { useState, useCallback, useRef, useMemo } from "react";
import Link from "next/link";
import ReactFlow, {
  Controls,
  Background,
  MiniMap,
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  Edge,
  ReactFlowProvider,
  ReactFlowInstance,
  Node,
} from "reactflow";
import "reactflow/dist/style.css";

import {
  Play,
  RotateCcw,
  Save,
  Undo2,
  Redo2,
  LayoutGrid,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Zap,
  DollarSign,
  Layers,
  BookmarkPlus,
  MessageSquare,
  Code2,
  Cpu,
  ShieldCheck,
  FileText,
} from "lucide-react";
import { workflowNodeTypes } from "./nodes";
import { PulseEdge } from "./pulse-edge";
import {
  WorkflowNode,
  WorkflowEdge,
  WorkflowDefinition,
  NodeExecutionStatus,
  WorkflowNodeType,
  EvaluateData,
  UserInputData,
  PromptTemplateData,
} from "@/lib/workflow/types";
import {
  detectWorkflowCycle,
  isValidWorkflowConnection,
  executeWorkflow,
} from "@/lib/workflow/engine";
import { STARTER_TEMPLATES, MODULE_WORKFLOW_TEMPLATES } from "@/lib/workflow/templates";
import { CURRICULUM_MODULES } from "@/content/modules";
import { getPreloadedTask } from "@/lib/hooks/use-preload-task";
import { savePrompt } from "@/lib/storage/library";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";

const workflowEdgeTypes = {
  pulse: PulseEdge,
};

const PALETTE_ITEMS: {
  type: WorkflowNodeType;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeClass: string;
}[] = [
  { type: "userInput", label: "Input", hint: "Starting text", icon: MessageSquare, badgeClass: "bg-mint/25 text-navy" },
  { type: "promptTemplate", label: "Prompt", hint: "Fill in {{input}}", icon: Code2, badgeClass: "bg-marigold/25 text-navy" },
  { type: "llmRun", label: "AI", hint: "Run a model", icon: Cpu, badgeClass: "bg-lilac/35 text-navy" },
  { type: "evaluate", label: "Check", hint: "Score output", icon: ShieldCheck, badgeClass: "bg-rose/25 text-navy" },
  { type: "finalOutput", label: "Output", hint: "Final result", icon: FileText, badgeClass: "bg-sky/35 text-navy" },
];

const QUICK_TEMPLATES: { id: string; label: string }[] = [
  { id: "template-m4-chain", label: "Chain" },
  { id: "template-m3-reflection", label: "Reflection" },
  { id: "template-m7-tool-call", label: "Tool call" },
];

function createDefaultNode(type: WorkflowNodeType, position: { x: number; y: number }): WorkflowNode {
  const id = `node-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const defaults: Record<WorkflowNodeType, WorkflowNode["data"]> = {
    userInput: {
      label: "Input",
      status: "idle",
      inputPrompt: "Write a short summary of prompt chaining.",
    },
    promptTemplate: {
      label: "Prompt",
      status: "idle",
      template: "Explain this clearly in 3 bullet points:\n\n{{input}}",
      variables: ["input"],
    },
    llmRun: {
      label: "AI",
      status: "idle",
      model: "gemini-1.5-flash",
      temperature: 0.7,
    },
    evaluate: {
      label: "Check",
      status: "idle",
      referenceCriteria: "Check clarity, relevance, correctness, and format.",
    },
    finalOutput: {
      label: "Output",
      status: "idle",
    },
  };
  return { id, type, position, data: defaults[type] };
}

function normalizeEdgesForPulse(edges: Edge[]): Edge[] {
  return edges.map((e) => ({
    ...e,
    type: "pulse",
    animated: false,
    style: { stroke: "#2438F0", strokeWidth: 2 },
  }));
}

interface Snapshot {
  nodes: Node<WorkflowNode["data"]>[];
  edges: Edge[];
}

export function WorkflowStudio() {
  const prefersReduced = useReducedMotion();
  const initialTemplate =
    MODULE_WORKFLOW_TEMPLATES["template-m4-chain"] || STARTER_TEMPLATES[0];

  const [currentTemplateId, setCurrentTemplateId] = useState<string>(initialTemplate.id);
  const [nodes, setNodes, onNodesChange] = useNodesState<WorkflowNode["data"]>(
    initialTemplate.nodes
  );
  const [edges, setEdges, onEdgesChange] = useEdgesState(
    normalizeEdgesForPulse(initialTemplate.edges)
  );

  // Undo / Redo history
  const [history, setHistory] = useState<Snapshot[]>([
    {
      nodes: JSON.parse(JSON.stringify(initialTemplate.nodes)),
      edges: JSON.parse(JSON.stringify(normalizeEdgesForPulse(initialTemplate.edges))),
    },
  ]);
  const [historyIndex, setHistoryIndex] = useState(0);

  const [rfInstance, setRfInstance] = useState<ReactFlowInstance | null>(null);
  const reactFlowWrapper = useRef<HTMLDivElement>(null);

  const [isConnecting, setIsConnecting] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedPromptNotice, setSavedPromptNotice] = useState<string | null>(null);
  const [executionSummary, setExecutionSummary] = useState<{
    latencyMs: number;
    tokens: number;
    costUsd: number;
    nodeCount: number;
  } | null>(null);

  const pushSnapshot = useCallback(
    (nextNodes: Node<WorkflowNode["data"]>[], nextEdges: Edge[]) => {
      const snap: Snapshot = {
        nodes: JSON.parse(JSON.stringify(nextNodes)),
        edges: JSON.parse(JSON.stringify(nextEdges)),
      };
      setHistory((prev) => [...prev.slice(0, historyIndex + 1), snap].slice(-30));
      setHistoryIndex((prev) => Math.min(prev + 1, 29));
    },
    [historyIndex]
  );

  const handleUndo = useCallback(() => {
    if (historyIndex <= 0) return;
    const prev = history[historyIndex - 1];
    setNodes(JSON.parse(JSON.stringify(prev.nodes)));
    setEdges(JSON.parse(JSON.stringify(prev.edges)));
    setHistoryIndex(historyIndex - 1);
    setErrorMessage(null);
  }, [history, historyIndex, setNodes, setEdges]);

  const handleRedo = useCallback(() => {
    if (historyIndex >= history.length - 1) return;
    const next = history[historyIndex + 1];
    setNodes(JSON.parse(JSON.stringify(next.nodes)));
    setEdges(JSON.parse(JSON.stringify(next.edges)));
    setHistoryIndex(historyIndex + 1);
    setErrorMessage(null);
  }, [history, historyIndex, setNodes, setEdges]);

  // Preloaded task from Academy "Practice this"
  React.useEffect(() => {
    const preloaded = getPreloadedTask();
    if (preloaded) {
      setNodes((nds) =>
        nds.map((n) =>
          n.type === "userInput"
            ? { ...n, data: { ...n.data, inputPrompt: preloaded } }
            : n
        )
      );
    }
  }, [setNodes]);

  // Select a template or Blank canvas
  const handleSelectTemplate = useCallback(
    (templateId: string) => {
      setErrorMessage(null);
      setExecutionSummary(null);

      if (templateId === "blank") {
        setCurrentTemplateId("blank");
        setNodes([]);
        setEdges([]);
        pushSnapshot([], []);
        return;
      }

      const moduleTemplate = Object.values(MODULE_WORKFLOW_TEMPLATES).find(
        (t) => t.id === templateId
      );
      const target: WorkflowDefinition | undefined =
        moduleTemplate || STARTER_TEMPLATES.find((t) => t.id === templateId);

      if (!target) return;
      setCurrentTemplateId(templateId);

      const clonedNodes: WorkflowNode[] = JSON.parse(JSON.stringify(target.nodes));
      clonedNodes.forEach((n) => {
        n.data.status = "idle";
        n.data.output = undefined;
        n.data.error = undefined;
      });
      const clonedEdges = normalizeEdgesForPulse(JSON.parse(JSON.stringify(target.edges)));

      setNodes(clonedNodes);
      setEdges(clonedEdges);
      pushSnapshot(clonedNodes, clonedEdges);
      setTimeout(
        () => rfInstance?.fitView({ padding: 0.2, duration: prefersReduced ? 0 : 220 }),
        50
      );
    },
    [setNodes, setEdges, pushSnapshot, rfInstance, prefersReduced]
  );

  // Connection validation
  const isValidConnection = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return false;
      return isValidWorkflowConnection(
        {
          source: connection.source,
          target: connection.target,
          sourceHandle: connection.sourceHandle,
          targetHandle: connection.targetHandle,
        },
        nodes as WorkflowNode[]
      );
    },
    [nodes]
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      setErrorMessage(null);
      const newEdge: Edge = {
        ...connection,
        id: `e-${connection.source}-${connection.target}-${Date.now()}`,
        type: "pulse",
        animated: false,
        style: { stroke: "#2438F0", strokeWidth: 2 },
      } as Edge;
      setEdges((eds) => {
        const updated = addEdge(newEdge, eds);
        pushSnapshot(nodes, updated);
        return updated;
      });
    },
    [setEdges, nodes, pushSnapshot]
  );

  // Add node at viewport center (click)
  const handleAddNodeAtCenter = useCallback(
    (type: WorkflowNodeType) => {
      let position = { x: 180 + (nodes.length % 4) * 40, y: 180 + (nodes.length % 3) * 40 };
      if (rfInstance && reactFlowWrapper.current) {
        const rect = reactFlowWrapper.current.getBoundingClientRect();
        position = rfInstance.screenToFlowPosition({
          x: rect.left + rect.width / 2 - 140,
          y: rect.top + rect.height / 2 - 60,
        });
      }
      const newNode = createDefaultNode(type, position);
      const nextNodes = [...nodes, newNode];
      setNodes(nextNodes);
      pushSnapshot(nextNodes, edges);
    },
    [rfInstance, nodes, edges, setNodes, pushSnapshot]
  );

  // Drag and drop from palette
  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      const type = event.dataTransfer.getData("application/reactflow") as WorkflowNodeType;
      if (!type || !rfInstance) return;

      const position = rfInstance.screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });
      const newNode = createDefaultNode(type, position);
      const nextNodes = [...nodes, newNode];
      setNodes(nextNodes);
      pushSnapshot(nextNodes, edges);
    },
    [rfInstance, nodes, edges, setNodes, pushSnapshot]
  );

  // Auto-layout left-to-right by topological depth
  const handleAutoLayout = useCallback(() => {
    if (nodes.length === 0) return;
    const depth = new Map<string, number>();
    nodes.forEach((n) => depth.set(n.id, 0));

    for (let i = 0; i < nodes.length; i++) {
      edges.forEach((e) => {
        const dSrc = depth.get(e.source) ?? 0;
        const dTgt = depth.get(e.target) ?? 0;
        if (dTgt <= dSrc) {
          depth.set(e.target, dSrc + 1);
        }
      });
    }

    const rowCounts = new Map<number, number>();
    const arranged = nodes.map((n) => {
      const col = depth.get(n.id) ?? 0;
      const row = rowCounts.get(col) ?? 0;
      rowCounts.set(col, row + 1);
      return {
        ...n,
        position: { x: 60 + col * 380, y: 100 + row * 260 },
      };
    });

    setNodes(arranged);
    pushSnapshot(arranged, edges);
    setTimeout(
      () => rfInstance?.fitView({ padding: 0.2, duration: prefersReduced ? 0 : 250 }),
      40
    );
  }, [nodes, edges, setNodes, pushSnapshot, rfInstance, prefersReduced]);

  // Save to My Prompts
  const handleSaveToMyPrompts = useCallback(() => {
    const inputNode = nodes.find((n) => n.type === "userInput");
    const templateNode = nodes.find((n) => n.type === "promptTemplate");
    const outputNode = nodes.find((n) => n.type === "finalOutput");

    const promptBody =
      (templateNode?.data as PromptTemplateData | undefined)?.template ||
      (inputNode?.data as UserInputData | undefined)?.inputPrompt ||
      "Workflow pipeline";
    const outputText = outputNode?.data?.output ? `\n\n---\nLatest Output:\n${outputNode.data.output}` : "";

    savePrompt({
      title: `Workflow: ${currentTemplateId === "blank" ? "Custom Pipeline" : currentTemplateId.replace("template-", "")}`,
      content: `${promptBody}${outputText}`,
      tags: ["workflow"],
      notes: `Saved from Workflow Builder (${nodes.length} boxes).`,
    });

    setSavedPromptNotice("Saved to My Prompts.");
    setTimeout(() => setSavedPromptNotice(null), 4000);
  }, [nodes, currentTemplateId]);

  // Execute workflow
  const handleRunWorkflow = useCallback(async () => {
    if (isRunning) return;
    if (nodes.length === 0) {
      setErrorMessage("Add at least one box before running.");
      return;
    }
    setErrorMessage(null);

    const cycleCheck = detectWorkflowCycle(nodes as WorkflowNode[], edges as WorkflowEdge[]);
    if (cycleCheck.hasCycle) {
      setErrorMessage(
        "You cannot connect a box back to an earlier box. Remove the loop to run."
      );
      return;
    }

    setIsRunning(true);
    setNodes((nds) =>
      nds.map((n) => ({
        ...n,
        data: { ...n.data, status: "idle" as NodeExecutionStatus, error: undefined },
      }))
    );

    setEdges((eds) =>
      eds.map((e) => ({
        ...e,
        type: "pulse",
        animated: !prefersReduced,
        style: { stroke: "#2438F0", strokeWidth: 2.5 },
      }))
    );

    try {
      const result = await executeWorkflow(nodes as WorkflowNode[], edges as WorkflowEdge[], {
        callbacks: {
          onNodeStart: (nodeId) => {
            setNodes((nds) =>
              nds.map((n) =>
                n.id === nodeId
                  ? { ...n, data: { ...n.data, status: "running" as NodeExecutionStatus } }
                  : n
              )
            );
          },
          onNodeComplete: (nodeId, output, metrics, scores) => {
            setNodes((nds) =>
              nds.map((n) =>
                n.id === nodeId
                  ? {
                      ...n,
                      data: {
                        ...n.data,
                        status: "done" as NodeExecutionStatus,
                        output,
                        metrics,
                        scores:
                          scores ||
                          ("scores" in n.data ? (n.data as EvaluateData).scores : undefined),
                      },
                    }
                  : n
              )
            );
          },
          onNodeError: (nodeId, err) => {
            const plainErr = err.toLowerCase().includes("empty")
              ? "This box needs an input."
              : err;
            setNodes((nds) =>
              nds.map((n) =>
                n.id === nodeId
                  ? { ...n, data: { ...n.data, status: "failed" as NodeExecutionStatus, error: plainErr } }
                  : n
              )
            );
          },
        },
      });

      if (!result.success) {
        const msg = result.error || "Something went wrong while running this workflow.";
        setErrorMessage(
          msg.toLowerCase().includes("empty") ? "This box needs an input." : msg
        );
      } else {
        setExecutionSummary({
          latencyMs: result.totalLatencyMs,
          tokens: result.totalTokens,
          costUsd: result.totalCostUsd,
          nodeCount: nodes.length,
        });
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not run this workflow."
      );
    } finally {
      setIsRunning(false);
      setEdges((eds) =>
        eds.map((e) => ({
          ...e,
          type: "pulse",
          animated: false,
          style: { stroke: "#2438F0", strokeWidth: 2 },
        }))
      );
    }
  }, [isRunning, nodes, edges, prefersReduced, setNodes, setEdges]);

  // Keyboard shortcuts: Cmd/Ctrl+Enter runs, Cmd/Ctrl+Z undo, Cmd/Ctrl+Shift+Z redo
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingText =
        target && (target.tagName === "TEXTAREA" || target.tagName === "INPUT");

      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        if (!isRunning) handleRunWorkflow();
        return;
      }

      if (!isEditingText && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isRunning, handleRunWorkflow, handleUndo, handleRedo]);

  const mod4 = useMemo(() => CURRICULUM_MODULES.find((m) => m.number === 4), []);

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col bg-daylight text-navy">
      {/* Header & Starter Templates */}
      <header className="border-b border-navy/10 bg-white px-4 sm:px-6 py-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-ultramarine/10 text-ultramarine border border-ultramarine/20">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-sans text-lg font-bold text-navy">Workflow Builder</h1>
                {mod4 && (
                  <Link
                    href={`/academy/${mod4.id}`}
                    className="rounded-full border border-ultramarine/25 bg-ultramarine/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-ultramarine hover:bg-ultramarine/20 transition-colors"
                  >
                    Module {mod4.number}
                  </Link>
                )}
              </div>
              <p className="text-xs sm:text-sm text-navy/70">
                Drag boxes. Connect them. Press Run.
              </p>
            </div>
          </div>

          {/* Template Buttons + Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-navy/10 bg-daylight p-1">
              {QUICK_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleSelectTemplate(tpl.id)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                    currentTemplateId === tpl.id
                      ? "bg-white text-ultramarine shadow-xs"
                      : "text-navy/70 hover:text-navy"
                  }`}
                >
                  {tpl.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleSelectTemplate("blank")}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                  currentTemplateId === "blank"
                    ? "bg-white text-ultramarine shadow-xs"
                    : "text-navy/70 hover:text-navy"
                }`}
              >
                Blank
              </button>
            </div>

            <button
              type="button"
              onClick={handleUndo}
              disabled={historyIndex <= 0}
              className="rounded-lg border border-navy/10 bg-white p-2 text-navy/70 hover:text-navy disabled:opacity-35 transition-colors"
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={historyIndex >= history.length - 1}
              className="rounded-lg border border-navy/10 bg-white p-2 text-navy/70 hover:text-navy disabled:opacity-35 transition-colors"
              title="Redo (Ctrl+Shift+Z)"
              aria-label="Redo"
            >
              <Redo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleAutoLayout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-navy/10 bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:bg-daylight transition-colors"
              title="Auto-arrange boxes"
            >
              <LayoutGrid className="h-3.5 w-3.5 text-ultramarine" />
              <span className="hidden sm:inline">Auto-layout</span>
            </button>
            <button
              type="button"
              onClick={handleSaveToMyPrompts}
              className="inline-flex items-center gap-1.5 rounded-lg border border-navy/10 bg-white px-3 py-1.5 text-xs font-semibold text-navy hover:bg-daylight transition-colors"
            >
              <BookmarkPlus className="h-3.5 w-3.5 text-ultramarine" />
              <span className="hidden md:inline">Save to My Prompts</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectTemplate(currentTemplateId)}
              className="inline-flex items-center gap-1 rounded-lg border border-navy/10 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy/70 hover:text-navy transition-colors"
              title="Reset"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRunWorkflow}
              disabled={isRunning}
              className="inline-flex items-center gap-2 rounded-xl bg-ultramarine px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-ultramarine/90 disabled:opacity-60 transition-colors"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{isRunning ? "Running..." : "Run"}</span>
            </button>
          </div>
        </div>

        {/* 5-Box Node Palette */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] font-semibold text-navy/60">Boxes:</span>
            {PALETTE_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.type}
                  type="button"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData("application/reactflow", item.type);
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onClick={() => handleAddNodeAtCenter(item.type)}
                  className="inline-flex items-center gap-2 rounded-lg border border-navy/15 bg-daylight px-3 py-1.5 text-xs font-semibold text-navy hover:border-ultramarine/40 hover:bg-white transition-colors cursor-grab active:cursor-grabbing"
                  title={`Drag or click to add ${item.label}`}
                >
                  <span className={`flex h-5 w-5 items-center justify-center rounded ${item.badgeClass}`}>
                    <Icon className="h-3 w-3" />
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden lg:flex items-center gap-2 text-[11px] font-mono text-navy/55">
            <span>More templates:</span>
            <select
              value={currentTemplateId}
              onChange={(e) => handleSelectTemplate(e.target.value)}
              aria-label="More workflow templates"
              className="rounded-lg border border-navy/15 bg-daylight px-2 py-1 text-xs text-navy focus:outline-none"
            >
              <option value="template-m4-chain">M04: Chain</option>
              <option value="template-m3-reflection">M03: Reflection</option>
              <option value="template-m7-tool-call">M07: Tool call</option>
              <option value="template-m11-agent-loop">M11: Agent loop</option>
              <option value="template-m12-regression">M12: Regression check</option>
              {currentTemplateId === "blank" && <option value="blank">Blank canvas</option>}
            </select>
          </div>
        </div>
      </header>

      {/* Banners */}
      {errorMessage && (
        <div className="flex items-center justify-between border-b border-rose-300 bg-rose-50 px-4 sm:px-6 py-2.5 text-xs font-medium text-navy">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="font-mono text-xs text-navy/70 hover:text-navy"
          >
            Dismiss
          </button>
        </div>
      )}

      {savedPromptNotice && (
        <div className="flex items-center justify-between border-b border-mint-400 bg-mint/15 px-4 sm:px-6 py-2 text-xs font-medium text-navy">
          <div className="flex items-center gap-2">
            <Save className="h-4 w-4 text-mint-700" />
            <span>{savedPromptNotice}</span>
            <Link href="/my-prompts" className="font-bold text-ultramarine underline">
              Open My Prompts
            </Link>
          </div>
        </div>
      )}

      {executionSummary && (
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-mint-400/50 bg-white px-4 sm:px-6 py-2 text-xs font-mono text-navy">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 font-bold text-mint-700">
              <CheckCircle2 className="h-4 w-4" />
              Finished ({executionSummary.nodeCount} boxes)
            </span>
            <span className="flex items-center gap-1 text-navy/70">
              <Clock className="h-3.5 w-3.5" />
              {executionSummary.latencyMs}ms
            </span>
            <span className="flex items-center gap-1 text-navy/70">
              <Zap className="h-3.5 w-3.5" />
              {executionSummary.tokens} tokens
            </span>
            <span className="flex items-center gap-1 text-navy/70">
              <DollarSign className="h-3.5 w-3.5" />
              ${executionSummary.costUsd.toFixed(5)}
            </span>
          </div>
        </div>
      )}

      {/* React Flow Canvas */}
      <div
        ref={reactFlowWrapper}
        className={`relative flex-1 w-full h-full bg-daylight ${isConnecting ? "pf-connecting" : ""}`}
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onConnectStart={() => setIsConnecting(true)}
          onConnectEnd={() => setIsConnecting(false)}
          onDragOver={onDragOver}
          onDrop={onDrop}
          isValidConnection={isValidConnection}
          nodeTypes={workflowNodeTypes}
          edgeTypes={workflowEdgeTypes}
          onInit={setRfInstance}
          deleteKeyCode={["Backspace", "Delete"]}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          attributionPosition="bottom-left"
          className="bg-daylight"
        >
          <Background color="var(--forge-border)" gap={20} size={1} />
          <Controls className="!bg-white !border !border-navy/10 !rounded-lg !text-navy" />
          <MiniMap
            className="hidden md:block !bg-white !border !border-navy/10 !rounded-lg"
            nodeColor="#2438F0"
          />
        </ReactFlow>

        {nodes.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
            <div className="rounded-2xl border border-dashed border-navy/20 bg-white/90 px-8 py-6 text-center space-y-2 shadow-xs">
              <p className="font-sans text-base font-bold text-navy">Empty canvas</p>
              <p className="text-sm text-navy/70">
                Click or drag any box from above to start building your workflow.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function WorkflowStudioWrapper() {
  return (
    <ReactFlowProvider>
      <WorkflowStudio />
    </ReactFlowProvider>
  );
}

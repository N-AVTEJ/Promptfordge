"use client";

import React from "react";
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { NodeExecutionStatus } from "@/lib/workflow/types";

export function NodeStatusBadge({ status }: { status: NodeExecutionStatus }) {
  if (status === "running") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-ultramarine/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-ultramarine">
        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
        <span>Running</span>
      </span>
    );
  }
  if (status === "done") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-mint/25 px-2 py-0.5 font-mono text-[10px] font-semibold text-navy">
        <CheckCircle2 className="h-3 w-3 text-mint-700" aria-hidden="true" />
        <span>Done</span>
      </span>
    );
  }
  if (status === "failed") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose/25 px-2 py-0.5 font-mono text-[10px] font-semibold text-navy">
        <AlertCircle className="h-3 w-3 text-rose-700" aria-hidden="true" />
        <span>Error</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-navy/45">
      <span className="h-1.5 w-1.5 rounded-full bg-navy/25" aria-hidden="true" />
      <span>Ready</span>
    </span>
  );
}

export const NODE_STATUS_CLASSES: Record<NodeExecutionStatus, string> = {
  idle: "border-navy/15 bg-white shadow-sm",
  running: "border-ultramarine bg-white ring-2 ring-ultramarine/30 shadow-md",
  done: "border-mint-600/60 bg-white shadow-sm",
  failed: "border-rose-500 bg-rose-50/40 ring-1 ring-rose-400",
};

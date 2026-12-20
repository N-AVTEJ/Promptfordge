"use client";

import React, { memo } from "react";
import { Handle, Position, NodeProps } from "reactflow";
import { MessageSquare, Clock } from "lucide-react";
import { UserInputData } from "@/lib/workflow/types";
import { NodeStatusBadge, NODE_STATUS_CLASSES } from "./node-status";

export const UserInputNode = memo(function UserInputNode({
  data,
  isConnectable,
}: NodeProps<UserInputData>) {
  const [inputVal, setInputVal] = React.useState(data.inputPrompt || "");

  React.useEffect(() => {
    setInputVal(data.inputPrompt || "");
  }, [data.inputPrompt]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setInputVal(val);
    data.inputPrompt = val;
  };

  return (
    <div
      className={`relative w-80 rounded-xl border p-4 transition-colors duration-150 ${
        NODE_STATUS_CLASSES[data.status] || NODE_STATUS_CLASSES.idle
      }`}
    >
      {/* Node Header */}
      <div className="flex items-center justify-between border-b border-navy/10 pb-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-mint/20 text-navy">
            <MessageSquare className="h-3.5 w-3.5" />
          </div>
          <span className="font-mono text-xs font-semibold text-navy">
            {data.label || "Input"}
          </span>
        </div>
        <NodeStatusBadge status={data.status} />
      </div>

      {/* Node Body */}
      <div className="mt-3 space-y-2">
        <label className="block text-[11px] font-mono text-forge-muted">
          Input Prompt Text
        </label>
        <textarea
          rows={3}
          value={inputVal}
          onChange={handleChange}
          placeholder="Enter prompt input or parameters..."
          className="w-full resize-none rounded-md border border-navy/10 bg-daylight px-2.5 py-1.5 font-mono text-xs text-navy placeholder:text-navy/40 focus:border-teal focus:outline-none"
        />
        {data.educationalNote && (
          <p className="text-[10px] text-navy/70 italic leading-tight">
            {data.educationalNote}
          </p>
        )}
      </div>

      {/* Output preview when done */}
      {data.output && (
        <div className="mt-2.5 rounded border border-teal/30 bg-teal/10 p-2 font-mono text-[11px] text-teal">
          <div className="flex items-center justify-between text-[10px] text-teal/80 mb-1">
            <span>Payload Emitted</span>
            {data.metrics?.latencyMs !== undefined && (
              <span className="flex items-center gap-1">
                <Clock className="h-2.5 w-2.5" />
                {data.metrics.latencyMs}ms
              </span>
            )}
          </div>
          <p className="line-clamp-2">{data.output}</p>
        </div>
      )}

      {/* Error message */}
      {data.error && (
        <div className="mt-2 rounded border border-ultramarine/30 bg-ultramarine/10 p-2 text-[10px] text-ultramarine font-mono">
          {data.error}
        </div>
      )}

      {/* Output Handle */}
      <Handle
        type="source"
        position={Position.Right}
        id="text-out"
        isConnectable={isConnectable}
        data-datatype="text"
        title="Output: text"
        className="!h-3 !w-3 !rounded-full !border-2 !border-white !bg-teal hover:!scale-125 transition-transform"
      />
    </div>
  );
});

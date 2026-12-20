"use client";

import React, { memo } from "react";
import { EdgeProps, getBezierPath } from "reactflow";
import { useReducedMotion } from "@/lib/motion/use-reduced-motion";

export const PulseEdge = memo(function PulseEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style = {},
  markerEnd,
  animated,
}: EdgeProps) {
  const prefersReduced = useReducedMotion();
  const [edgePath] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  const strokeColor = (style.stroke as string) || "#2438F0";
  const strokeWidth = (style.strokeWidth as number) || 2;

  return (
    <g className="react-flow__edge-path-group">
      <path
        id={id}
        style={{
          ...style,
          stroke: animated ? "#2438F0" : strokeColor,
          strokeWidth: animated ? 2.5 : strokeWidth,
          transition: "stroke 150ms ease, stroke-width 150ms ease",
        }}
        className="react-flow__edge-path"
        d={edgePath}
        markerEnd={markerEnd}
        fill="none"
      />
      {animated && !prefersReduced && (
        <circle r="4.5" fill="#2438F0" className="pointer-events-none">
          <animateMotion dur="0.9s" repeatCount="indefinite" path={edgePath} />
        </circle>
      )}
    </g>
  );
});

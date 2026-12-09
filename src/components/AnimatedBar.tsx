"use client";

import { motion } from "framer-motion";

export function AnimatedVerticalBar({
  percent,
  color,
  delay = 0,
}: {
  percent: number;
  color: string;
  delay?: number;
}) {
  return (
    <motion.div
      className="w-full"
      style={{ backgroundColor: color }}
      initial={{ height: "0%" }}
      animate={{ height: `${percent}%` }}
      transition={{ duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] }}
    />
  );
}

export function AnimatedHorizontalBar({
  percent,
  colorClass,
  color,
  delay = 0,
}: {
  percent: number;
  colorClass?: string;
  color?: string;
  delay?: number;
}) {
  return (
    <motion.div
      className={`h-full ${colorClass ?? ""}`}
      style={color ? { backgroundColor: color } : undefined}
      initial={{ width: "0%" }}
      animate={{ width: `${percent}%` }}
      transition={{ duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] }}
    />
  );
}

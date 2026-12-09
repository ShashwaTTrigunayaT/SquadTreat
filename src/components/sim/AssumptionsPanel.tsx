"use client";

import { useState } from "react";
import type { Assumptions } from "@/lib/sim/types";
import { ASSUMPTION_META } from "@/lib/sim/assumptions";

export function AssumptionsPanel({
  assumptions,
  onChange,
  onReset,
}: {
  assumptions: Assumptions;
  onChange: (a: Assumptions) => void;
  onReset: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const keys = Object.keys(ASSUMPTION_META) as (keyof Assumptions)[];

  function update(k: keyof Assumptions, v: number) {
    onChange({ ...assumptions, [k]: v });
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(assumptions, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="bg-slate-900/80 rounded-xl border border-white/15 p-gutter-md flex flex-col gap-gutter-sm text-slate-100">
      <header className="flex items-center justify-between flex-wrap gap-gutter-sm">
        <h3 className="font-title text-title-md text-white">Assumptions</h3>
        <div className="flex gap-gutter-sm">
          <button
            type="button"
            onClick={onReset}
            className="px-gutter-md py-gutter-xs rounded-full border border-white/15 bg-white/10 font-label text-label-sm text-slate-100 hover:bg-white/20"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={copy}
            className="px-gutter-md py-gutter-xs rounded-full border border-white/15 bg-white/10 font-label text-label-sm text-slate-100 hover:bg-white/20"
          >
            {copied ? "Copied" : "Copy assumptions"}
          </button>
        </div>
      </header>
      <div className="grid grid-cols-1 gap-gutter-md">
        {keys.map((k) => {
          const m = ASSUMPTION_META[k];
          return (
            <div key={k} className="flex flex-col gap-gutter-xs border-b border-white/10 pb-2 last:border-0">
              <div className="flex items-center justify-between">
                <label className="font-label text-label-sm text-slate-100">{k}</label>
                <span className="font-mono text-mono-sm px-2 py-0.5 rounded-full bg-white/10 border border-white/10 text-amber-300">
                  {m.tag}
                </span>
              </div>
              <input
                type="range"
                min={m.min}
                max={m.max}
                step={m.max - m.min > 10 ? 1 : 0.01}
                value={assumptions[k]}
                onChange={(e) => update(k, Number(e.target.value))}
                className="accent-amber-400"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-mono-sm text-white tabular-nums">{assumptions[k]}</span>
                <span className="font-body text-body-sm text-slate-400 text-right">{m.note}</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

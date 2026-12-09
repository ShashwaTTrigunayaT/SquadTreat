"use client";

import { useState } from "react";

export function SimControls({
  playing,
  onPlayPause,
  currentTime,
  onTimeChange,
  min = 0,
  max = 300,
}: {
  playing: boolean;
  onPlayPause: () => void;
  currentTime: number;
  onTimeChange: (v: number) => void;
  min?: number;
  max?: number;
}) {
  const [expanded, setExpanded] = useState(false);

  const fmt = (m: number) => {
    const totalMin = Math.max(0, Math.floor(m));
    const h = 18 + Math.floor(totalMin / 60);
    const mm = totalMin % 60;
    const suffix = h >= 12 ? "PM" : "AM";
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${String(mm).padStart(2, "0")} ${suffix}`;
  };

  const pct = Math.min(100, Math.max(0, Math.round(((currentTime - min) / Math.max(1, max - min)) * 100)));

  return (
    <div
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
      className="inline-flex items-center gap-3 rounded-full border border-white/15 bg-slate-950/88 backdrop-blur-xl px-2.5 py-2 shadow-[0_14px_40px_rgba(0,0,0,0.6)] text-slate-100 transition-all duration-200"
    >
      <button
        type="button"
        onClick={onPlayPause}
        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-label text-xs font-semibold transition-all shadow-sm ${
          playing
            ? "bg-emerald-500 text-slate-950 shadow-emerald-500/30"
            : "bg-[#FC8019] text-white shadow-[#FC8019]/30 hover:opacity-95"
        }`}
      >
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
          {playing ? "pause" : "play_arrow"}
        </span>
        <span>{playing ? "Pause" : "Play"}</span>
      </button>

      {expanded && (
        <div className="flex items-center gap-2.5 pl-1 pr-1">
          <span className="font-mono text-[10px] text-slate-400 hidden sm:inline">6 PM</span>
          <input
            type="range"
            min={min}
            max={max}
            value={currentTime}
            onChange={(e) => onTimeChange(Number(e.target.value))}
            aria-label="Simulation time"
            className="w-44 sm:w-64 accent-[#FC8019] cursor-pointer"
          />
          <span className="font-mono text-[10px] text-slate-400 hidden sm:inline">11 PM</span>
        </div>
      )}

      <div className="flex items-center gap-2 pr-2">
        <span className="font-mono text-xs font-semibold text-white tabular-nums">
          {fmt(currentTime)}
        </span>
        {!expanded && (
          <div className="w-10 h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                playing ? "bg-emerald-400" : "bg-[#FC8019]"
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

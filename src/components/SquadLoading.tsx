"use client";

import { motion } from "framer-motion";

export function SquadLoading({
  title = "Racing Swiggy Food & Dineout…",
  subtitle = "Syncing campus menus, table slots & squad deals",
  dark = false,
  compact = false,
}: {
  title?: string;
  subtitle?: string;
  dark?: boolean;
  compact?: boolean;
}) {
  return (
    <div
      className={`w-full flex flex-col items-center justify-center px-6 ${
        compact ? "py-8" : "min-h-[65vh] py-16"
      } ${dark ? "bg-[#090d16] text-slate-100" : "bg-surface text-on-surface"}`}
    >
      <div
        className={`relative w-full max-w-md border p-8 flex flex-col items-center text-center gap-5 shadow-lg overflow-hidden ${
          dark
            ? "border-white/15 bg-slate-950/90"
            : "border-outline-variant bg-surface-container-lowest"
        }`}
      >
        {/* Top dual-tone accent bar */}
        <div className="absolute inset-x-0 top-0 h-1 flex">
          <div className="flex-1 bg-[#FC8019]" />
          <div className="flex-1 bg-[#5D3FD3]" />
          <div className="flex-1 bg-[#0F766E]" />
        </div>

        {/* Animated Orbital Emblem */}
        <div className="relative w-20 h-20 flex items-center justify-center">
          <motion.div
            className="absolute inset-0 rounded-full border-2 border-[#FC8019]/25 border-t-[#FC8019]"
            animate={{ rotate: 360 }}
            transition={{ repeat: Infinity, duration: 1.4, ease: "linear" }}
          />
          <motion.div
            className="absolute inset-2 rounded-full border-2 border-[#5D3FD3]/25 border-b-[#5D3FD3]"
            animate={{ rotate: -360 }}
            transition={{ repeat: Infinity, duration: 2.0, ease: "linear" }}
          />
          <motion.div
            className="w-11 h-11 rounded-2xl bg-[#FC8019] text-white flex items-center justify-center shadow-md"
            animate={{ scale: [1, 1.07, 1] }}
            transition={{ repeat: Infinity, duration: 1.6, ease: "easeInOut" }}
          >
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
              restaurant_menu
            </span>
          </motion.div>
        </div>

        {/* Title & Subtitle */}
        <div className="flex flex-col gap-1.5">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#FC8019] font-semibold">
            SQUADTREAT · NIT RAIPUR
          </span>
          <h2
            className={`font-headline text-xl font-bold ${
              dark ? "text-white" : "text-on-surface"
            }`}
          >
            {title}
          </h2>
          <p
            className={`font-body text-xs ${
              dark ? "text-slate-300" : "text-on-surface-variant"
            }`}
          >
            {subtitle}
          </p>
        </div>

        {/* Sharp Dual-Channel Progress Shimmer */}
        <div
          className={`w-full h-2 overflow-hidden relative ${
            dark ? "bg-white/10" : "bg-surface-container"
          }`}
        >
          <motion.div
            className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-[#FC8019] via-[#5D3FD3] to-[#0F766E]"
            animate={{ x: ["-100%", "220%"] }}
            transition={{ repeat: Infinity, duration: 1.35, ease: "easeInOut" }}
          />
        </div>

        {/* Channel Pills */}
        <div className="flex items-center justify-center gap-2 font-mono text-[10px]">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-[#FC8019]/30 bg-[#FC8019]/10 text-[#FC8019]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#FC8019] animate-pulse" />
            Food
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-[#5D3FD3]/30 bg-[#5D3FD3]/10 text-[#5D3FD3]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#5D3FD3] animate-pulse" />
            Dineout
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-[#0F766E]/30 bg-[#0F766E]/10 text-[#0F766E]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#0F766E] animate-pulse" />
            Squad Split
          </span>
        </div>
      </div>
    </div>
  );
}

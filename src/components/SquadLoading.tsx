"use client";

export interface SquadLoadingProps {
  title?: string;
  subtitle?: string;
  compact?: boolean;
  dark?: boolean;
}

export function SquadLoading({
  title = "SquadTreat",
  subtitle = "Racing Food & Dineout…",
  compact = false,
  dark = false,
}: SquadLoadingProps) {
  return (
    <div
      className={`${
        compact ? "py-6" : "min-h-[55vh]"
      } flex items-center justify-center px-4`}
    >
      <div
        className={`w-full max-w-[270px] rounded-2xl border p-4 shadow-[0_10px_30px_-10px_rgba(252,128,25,0.28)] flex flex-col items-center gap-3 ${
          dark
            ? "border-white/15 bg-slate-950/90 text-slate-100"
            : "border-[#FC8019]/25 bg-white/95 backdrop-blur-md text-on-surface"
        }`}
      >
        <div className="flex items-center gap-2.5 w-full">
          <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FC8019] text-white shadow-md shadow-[#FC8019]/30">
            <span
              className="material-symbols-outlined text-[18px] animate-bounce"
              aria-hidden="true"
            >
              two_wheeler
            </span>
          </span>
          <div className="flex flex-col leading-tight min-w-0">
            <span className="font-headline text-sm font-bold text-on-surface tracking-tight truncate">
              {title === "SquadTreat" ? (
                <>
                  Squad<span className="text-[#FC8019]">Treat</span>
                </>
              ) : (
                title
              )}
            </span>
            <span className="font-mono text-[10px] text-on-surface-variant truncate">
              {subtitle}
            </span>
          </div>
        </div>

        {/* Dual-channel animated race tracks */}
        <div className="w-full space-y-1.5">
          <div className="relative h-1.5 w-full rounded-full bg-[#FC8019]/15 overflow-hidden">
            <div className="absolute inset-y-0 left-0 w-1/2 rounded-full bg-gradient-to-r from-[#FC8019] to-amber-400 animate-[pulse_0.9s_ease-in-out_infinite]" />
          </div>
          <div className="relative h-1.5 w-full rounded-full bg-emerald-500/15 overflow-hidden">
            <div className="absolute inset-y-0 right-0 w-2/3 rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 animate-[pulse_1.2s_ease-in-out_infinite]" />
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { Assumptions, CampusNode, SimOutputs, Venue } from "@/lib/sim/types";
import { ASSUMPTION_DEFAULTS, clampAssumptions } from "@/lib/sim/assumptions";
import { runSimulation } from "@/lib/sim/engine";
import campusNodesJson from "../../../data/campus-geo.json";
import { SimControls } from "@/components/sim/SimControls";
import { SimCounters } from "@/components/sim/SimCounters";
import { AssumptionsPanel } from "@/components/sim/AssumptionsPanel";
import type { CameraCommand } from "@/components/sim/SimMap";
import { SquadLoading } from "@/components/SquadLoading";

const SimMap = dynamic(() => import("@/components/sim/SimMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-[#090d16]">
      <SquadLoading
        dark
        compact
        title="Loading 3D NIT Raipur Night Map…"
        subtitle="Initializing MapLibre & deck.gl layers"
      />
    </div>
  ),
});

const campusNodes = campusNodesJson as CampusNode[];

export default function SimulatorPage() {
  const [venues, setVenues] = useState<Venue[]>([]);
  const [surveyDefaults, setSurveyDefaults] = useState<Assumptions | null>(null);
  const [assumptions, setAssumptions] = useState(ASSUMPTION_DEFAULTS);
  const [policy, setPolicy] = useState<"OFF" | "ON">("OFF");
  const [currentTime, setCurrentTime] = useState(120); // start at 20:00 so night flows are immediately visible
  const [playing, setPlaying] = useState(false);
  const [showCounters, setShowCounters] = useState(false);
  const [showAssumptions, setShowAssumptions] = useState(false);
  const [leftCardOpen, setLeftCardOpen] = useState(false);
  const [cameraCommand, setCameraCommand] = useState<CameraCommand | null>(null);

  const rafRef = useRef<number | null>(null);
  const lastRef = useRef<number>(0);

  useEffect(() => {
    fetch("/api/sim/venues")
      .then((r) => r.json())
      .then((d) => setVenues(d.venues ?? []))
      .catch(() => setVenues([]));
  }, []);

  useEffect(() => {
    fetch("/api/survey")
      .then((r) => r.json())
      .then((d) => {
        if (d?.assumptions) {
          setSurveyDefaults(d.assumptions);
          setAssumptions(d.assumptions);
        }
      })
      .catch(() => {});
  }, []);

  const outputs: SimOutputs = useMemo(
    () => runSimulation(assumptions, campusNodes, venues),
    [assumptions, venues],
  );

  const timeline = policy === "OFF" ? outputs.off.timeline : outputs.on.timeline;

  useEffect(() => {
    if (!playing) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      return;
    }
    lastRef.current = performance.now();
    const tick = (now: number) => {
      const dt = (now - lastRef.current) / 1000;
      lastRef.current = now;
      setCurrentTime((t) => {
        const next = t + dt * 18; // smooth 18 sim-min per real-sec
        if (next >= 300) return 0; // loop the night smoothly
        return next;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [playing]);

  const flyTo = (center: [number, number], zoom: number, pitch: number, bearing: number) => {
    setCameraCommand({ center, zoom, pitch, bearing, seq: Date.now() });
  };

  const latestFetchedAt = useMemo(() => {
    const dates = venues
      .map((v) => v.fetchedAt)
      .filter((d): d is string => Boolean(d && d.trim()))
      .sort()
      .reverse();
    return dates[0] ? dates[0].slice(0, 10) : null;
  }, [venues]);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#090d16]">
      {/* Full-viewport 3D Night Map */}
      <div className="absolute inset-0">
        <SimMap
          venues={venues}
          nodes={campusNodes}
          timeline={timeline}
          currentTime={currentTime}
          policy={policy}
          cameraCommand={cameraCommand}
        />
      </div>

      {/* Top-Left HUD: Hover-to-open Dropdown Card */}
      <div
        className="absolute top-4 left-4 z-20 flex flex-col max-w-[360px]"
        onMouseEnter={() => setLeftCardOpen(true)}
        onMouseLeave={() => setLeftCardOpen(false)}
      >
        <div className="rounded-xl border border-white/15 bg-slate-950/85 backdrop-blur-md shadow-2xl text-slate-100 overflow-hidden transition-all duration-200">
          {/* Compact Always-Visible Trigger Bar */}
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <Link
                href="/"
                className="inline-flex items-center gap-1 rounded-full bg-white/10 border border-white/15 px-2.5 py-1 text-xs font-label text-slate-100 hover:bg-white/20 shrink-0"
              >
                ← SquadTreat
              </Link>
              <button
                type="button"
                onClick={() => setLeftCardOpen((o) => !o)}
                className="flex items-center gap-1.5 text-left min-w-0"
                aria-expanded={leftCardOpen}
              >
                <span className="font-headline text-sm text-white truncate">
                  3D Night Sim
                </span>
                <span
                  className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full font-semibold shrink-0 ${
                    policy === "ON"
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
                      : "bg-amber-500/20 text-amber-300 border border-amber-400/30"
                  }`}
                >
                  {policy}
                </span>
                <span
                  className={`material-symbols-outlined text-[18px] text-slate-300 transition-transform duration-200 ${
                    leftCardOpen ? "rotate-180" : ""
                  }`}
                  aria-hidden="true"
                >
                  expand_more
                </span>
              </button>
            </div>
          </div>

          {/* Hover-Expanded Dropdown Controls */}
          {leftCardOpen && (
            <div className="px-3.5 pb-3.5 pt-2 border-t border-white/10 flex flex-col gap-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h1 className="font-headline text-base leading-tight text-white">
                    Campus Night 3D Simulator
                  </h1>
                  <span className="font-mono text-[10px] text-amber-400 font-semibold">
                    NIT RAIPUR
                  </span>
                </div>
                <p className="font-body text-[11px] text-slate-300 mt-0.5">
                  Drag to orbit · Right-drag to tilt 3D · Click any building
                </p>
              </div>

              {/* SquadTreat OFF / ON Toggle */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-full bg-white/5 border border-white/10">
                <button
                  type="button"
                  onClick={() => setPolicy("OFF")}
                  className={`px-3 py-1.5 rounded-full font-label text-xs transition ${
                    policy === "OFF"
                      ? "bg-amber-500 text-slate-950 font-semibold shadow-sm"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  SquadTreat OFF
                </button>
                <button
                  type="button"
                  onClick={() => setPolicy("ON")}
                  className={`px-3 py-1.5 rounded-full font-label text-xs transition ${
                    policy === "ON"
                      ? "bg-emerald-500 text-slate-950 font-semibold shadow-sm"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  SquadTreat ON
                </button>
              </div>

              {/* 3D Camera Presets */}
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => flyTo([81.6048, 21.2496], 16.8, 81, 75)}
                  className="px-2.5 py-1 rounded-md bg-white/10 border border-white/15 text-[11px] font-label text-slate-100 hover:bg-white/20"
                >
                  NIT Raipur POV
                </button>
                <button
                  type="button"
                  onClick={() => flyTo([81.615, 21.249], 13.7, 60, -22)}
                  className="px-2.5 py-1 rounded-md bg-white/10 border border-white/15 text-[11px] font-label text-slate-100 hover:bg-white/20"
                >
                  All Restaurants
                </button>
                <button
                  type="button"
                  onClick={() => flyTo([81.615, 21.249], 13.4, 0, 0)}
                  className="px-2.5 py-1 rounded-md bg-white/10 border border-white/15 text-[11px] font-label text-slate-100 hover:bg-white/20"
                >
                  2D Top-Down
                </button>
              </div>

              {/* Legend */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1.5 border-t border-white/10 text-[11px] font-body text-slate-300">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#14B8A6]" /> NIT Raipur
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#8B5CF6]" /> Dineout
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#FC8019]" /> Delivery
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#10B981]" /> Convoy (ON)
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Top-Right HUD: Collapsible Live Counters */}
      <div className="absolute top-4 right-4 z-20 flex flex-col items-end gap-2 max-w-[380px]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCounters((s) => !s)}
            className="rounded-full border border-white/15 bg-slate-950/80 backdrop-blur-md px-3 py-1.5 text-xs font-label text-slate-100 shadow-lg hover:bg-slate-900"
          >
            {showCounters ? "Hide Counters" : "Show Counters"}
          </button>
          <button
            type="button"
            onClick={() => setShowAssumptions((s) => !s)}
            className="rounded-full border border-amber-400/50 bg-amber-500 text-slate-950 font-semibold px-3 py-1.5 text-xs font-label shadow-lg hover:bg-amber-400"
          >
            {showAssumptions ? "Close Assumptions" : "Assumptions"}
          </button>
        </div>

        {showCounters && (
          <div className="w-[360px] max-w-[92vw] shadow-2xl rounded-lg overflow-hidden">
            <SimCounters outputs={outputs} />
          </div>
        )}
      </div>

      {/* Bottom-Center HUD: Timeline Play/Pause & Scrubber */}
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 w-[560px] max-w-[92vw]">
        <div className="rounded-full border border-white/15 bg-slate-950/85 backdrop-blur-md px-5 py-2.5 shadow-2xl text-slate-100 [&_span]:text-slate-200">
          <SimControls
            playing={playing}
            onPlayPause={() => setPlaying((p) => !p)}
            currentTime={currentTime}
            onTimeChange={setCurrentTime}
          />
        </div>
      </div>

      {/* Bottom-Left Attribution */}
      <div className="pointer-events-none absolute bottom-3 left-4 z-10 rounded-md bg-slate-950/80 backdrop-blur-sm px-2.5 py-1 border border-white/15 text-[10px] font-mono text-slate-300">
        © OpenStreetMap contributors · © CARTO
        {latestFetchedAt ? ` · MCP venues fetched ${latestFetchedAt}` : " · MCP replay snapshot"}
      </div>

      {/* Slide-Over Assumptions Drawer */}
      {showAssumptions && (
        <div className="fixed inset-y-0 right-0 z-40 w-[440px] max-w-[95vw] bg-slate-950/92 backdrop-blur-xl border-l border-white/15 shadow-2xl overflow-y-auto p-4 text-slate-100">
          <div className="flex items-center justify-between mb-3">
            <span className="font-mono text-xs text-amber-400 font-semibold">
              SIMULATION ASSUMPTIONS
            </span>
            {surveyDefaults && (
              <span className="font-mono text-[10px] text-emerald-400">
                Calibrated from 500-student survey
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowAssumptions(false)}
              className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-label text-slate-100 hover:bg-white/20"
            >
              Close
            </button>
          </div>
          <AssumptionsPanel
            assumptions={assumptions}
            onChange={(a) => setAssumptions(clampAssumptions(a))}
            onReset={() => setAssumptions(surveyDefaults ?? ASSUMPTION_DEFAULTS)}
          />
        </div>
      )}
    </main>
  );
}

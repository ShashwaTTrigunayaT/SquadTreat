"use client";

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
  const fmt = (m: number) => {
    const totalMin = Math.max(0, Math.floor(m));
    const h = 18 + Math.floor(totalMin / 60);
    const mm = totalMin % 60;
    const suffix = h >= 12 ? "PM" : "AM";
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${String(mm).padStart(2, "0")} ${suffix}`;
  };
  return (
    <div className="flex items-center gap-gutter-md flex-wrap">
      <button
        type="button"
        onClick={onPlayPause}
        className="px-gutter-lg py-gutter-sm rounded-full bg-primary text-on-primary font-label text-label-lg"
      >
        {playing ? "Pause" : "Play"}
      </button>
      <input
        type="range"
        min={min}
        max={max}
        value={currentTime}
        onChange={(e) => onTimeChange(Number(e.target.value))}
        className="flex-1 min-w-[200px] accent-primary"
      />
      <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">{fmt(currentTime)}</span>
    </div>
  );
}

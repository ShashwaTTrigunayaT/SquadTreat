"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const DEFAULT_PROMPT = "Biryani for 8 at NIT Raipur, under ₹300, by 7:30 PM";

const TRY_CHIPS = [
  { label: "Biryani for 8 · 7:30 PM", prompt: DEFAULT_PROMPT, highlighted: true },
  {
    label: "Hostel curfew (6+2)",
    prompt: "Biryani for 8 at NIT Raipur, 6 dine out and 2 need a hostel curfew drop, under ₹300 each",
    highlighted: false,
  },
  { label: "Veg thali · 6 guests", prompt: "Veg thali for 6 at NIT Raipur, under ₹260 each", highlighted: false },
];

export function LandingLauncher() {
  const router = useRouter();
  const [prompt, setPrompt] = useState(DEFAULT_PROMPT);

  function start(value: string) {
    router.push(`/studio?prompt=${encodeURIComponent(value.trim() || DEFAULT_PROMPT)}`);
  }

  return (
    <div className="flex flex-col gap-gutter-sm max-w-2xl">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          start(prompt);
        }}
        className="bg-surface-container-lowest rounded-lg border border-outline-variant shadow-sm p-gutter-sm flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm"
      >
        <div className="flex-1 flex items-center gap-gutter-sm px-gutter-sm">
          <span className="material-symbols-outlined text-[20px] text-primary shrink-0" aria-hidden="true">
            auto_awesome
          </span>
          <input
            type="text"
            aria-label="Describe your squad treat"
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            className="w-full border-0 bg-transparent p-0 font-body text-body-md text-on-surface outline-none focus:ring-0"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm min-h-[40px] rounded-full bg-primary text-on-primary hover:bg-primary-container hover:text-on-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change ease-state-change shrink-0"
        >
          <span className="font-label text-label-lg">Start a treat</span>
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            arrow_forward
          </span>
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-gutter-xs">
        <span className="font-label text-label-sm text-on-surface-variant mr-gutter-xs">Try:</span>
        {TRY_CHIPS.map((chip) => (
          <button
            key={chip.label}
            type="button"
            onClick={() => {
              setPrompt(chip.prompt);
              start(chip.prompt);
            }}
            className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${
              chip.highlighted
                ? "bg-primary-tint border border-primary-container text-on-primary-tint"
                : "bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:text-on-surface"
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>
    </div>
  );
}

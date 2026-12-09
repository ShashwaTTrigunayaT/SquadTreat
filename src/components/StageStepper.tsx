"use client";

import Link from "next/link";
import type { TreatRoom } from "@/types/squadtreat";

interface StageStepperProps {
  room: TreatRoom;
  activeStep: 1 | 2 | 3 | 4;
}

export function StageStepper({ room, activeStep }: StageStepperProps) {
  const steps = [
    { step: 1 as const, label: "Channel Race", short: "Race", href: `/treat/${room.id}/race`, icon: "bolt" },
    { step: 2 as const, label: "Battle Board", short: "Battle", href: `/treat/${room.id}`, icon: "restaurant" },
    { step: 3 as const, label: "Squad & Verify", short: "Squad", href: `/treat/${room.id}/vote`, icon: "verified_user" },
    { step: 4 as const, label: "Confirm & Split", short: "Split", href: `/treat/${room.id}/confirm`, icon: "qr_code_2" },
  ];

  const verifiedCount = room.members.filter((m) => m.isStudentRewardsVerified).length;

  return (
    <nav
      aria-label="Treat stages"
      className="bg-surface-container-lowest rounded-xl border border-outline-variant shadow-sm px-2 sm:px-gutter-lg py-2 sm:py-gutter-md flex flex-wrap items-center justify-between gap-2 sm:gap-gutter-md"
    >
      <div className="grid grid-cols-4 sm:flex sm:flex-wrap items-center gap-1 sm:gap-gutter-sm w-full sm:w-auto">
        {steps.map((item, idx) => {
          const isActive = item.step === activeStep;
          const isDone = item.step < activeStep;
          return (
            <div key={item.step} className="flex items-center gap-gutter-sm min-w-0">
              <Link
                href={item.href}
                className={`w-full sm:w-auto inline-flex items-center justify-center sm:justify-start gap-1 sm:gap-gutter-xs px-1 sm:px-gutter-md py-1.5 sm:py-gutter-xs rounded-full font-label text-[11px] sm:text-label-sm transition-colors whitespace-nowrap ${
                  isActive
                    ? "bg-primary text-on-primary shadow-sm"
                    : isDone
                      ? "bg-tertiary-container text-on-tertiary-container hover:opacity-90"
                      : "bg-surface-container-low text-on-surface-variant hover:text-on-surface border border-outline-variant/70"
                }`}
              >
                <span className="material-symbols-outlined text-[13px] sm:text-[16px] shrink-0" aria-hidden="true">
                  {isDone ? "check_circle" : item.icon}
                </span>
                <span className="sm:hidden">{item.short}</span>
                <span className="hidden sm:inline">
                  {item.step}. {item.label}
                </span>
              </Link>
              {idx < steps.length - 1 && (
                <span className="hidden sm:inline-block w-4 h-px bg-outline-variant" aria-hidden="true" />
              )}
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 sm:gap-gutter-sm font-mono text-xs sm:text-mono-sm text-on-surface-variant">
        <span className="px-gutter-sm py-gutter-xs rounded-full bg-surface-container-low border border-outline-variant">
          {room.brief.occasion} · {room.brief.totalGuests} guests
        </span>
        <span className="px-gutter-sm py-gutter-xs rounded-full bg-tertiary-container text-on-tertiary-container">
          {verifiedCount}/{room.brief.totalGuests} verified
        </span>
      </div>
    </nav>
  );
}

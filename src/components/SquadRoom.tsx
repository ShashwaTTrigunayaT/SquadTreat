"use client";

import { useEffect, useMemo, useState } from "react";
import type { DietType, TreatRoom } from "@/types/squadtreat";
import { useRoom } from "@/lib/client/use-room";
import { inr } from "@/lib/format";
import { pickVenuePhoto } from "@/lib/photo-catalog";
import { StageStepper } from "@/components/StageStepper";
import { TreatCopilotBar } from "@/components/TreatCopilotBar";

const AVATARS = ["🦊", "🐼", "🐯", "🦁", "🐸", "🦉", "🐵", "🐧", "🐨", "🦄"];
const HOST_CAP_DEFAULT = 2000;

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function optionLabel(room: TreatRoom, optionId: string): string {
  const option = room.options.find((entry) => entry.optionId === optionId);
  if (!option) return "an option";
  return option.restaurantName;
}

export function SquadRoom({ initialRoom }: { initialRoom: TreatRoom }) {
  const room = useRoom(initialRoom);
  const storageKey = `squadtreat:member:${initialRoom.id}`;
  const [memberId, setMemberId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState(AVATARS[0]);
  const [diet, setDiet] = useState<DietType>("VEG");
  const [hostCapInput, setHostCapInput] = useState(initialRoom.brief.hostCapInr ?? HOST_CAP_DEFAULT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [otpTargetId, setOtpTargetId] = useState<string | null>(null);
  const [otpEmail, setOtpEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSentTo, setOtpSentTo] = useState<string | null>(null);
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpNotice, setOtpNotice] = useState<string | null>(null);
  const [joinClaimHost, setJoinClaimHost] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(storageKey);
    if (stored && room.members.some((member) => member.id === stored)) setMemberId(stored);
    else {
      if (stored) window.localStorage.removeItem(storageKey);
      setMemberId(null);
    }
  }, [room.members, storageKey]);

  useEffect(() => {
    setHostCapInput(room.brief.hostCapInr ?? HOST_CAP_DEFAULT);
  }, [room.brief.hostCapInr]);

  const me = room.members.find((member) => member.id === memberId) ?? null;

  const tally = useMemo(() => {
    const counts = new Map<string, number>();
    for (const member of room.members) {
      if (!member.votedOptionId) continue;
      counts.set(member.votedOptionId, (counts.get(member.votedOptionId) ?? 0) + 1);
    }
    return counts;
  }, [room.members]);

  const totalGuests = room.brief.totalGuests;
  const verified = room.members.filter((member) => member.isStudentRewardsVerified).length;
  const voted = room.members.filter((member) => member.votedOptionId).length;
  const leader = [...tally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? room.options[0]?.optionId;

  async function join() {
    if (busy) return;
    if (!name.trim()) {
      setError("Add your name so the squad knows who joined.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/treat/${room.id}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "join", name, diet, avatar }),
      });
      const data = (await response.json().catch(() => null)) as {
        memberId?: string;
        error?: string;
      } | null;
      if (!response.ok || !data?.memberId) {
        throw new Error(data?.error ?? "Could not join this squad room.");
      }
      window.localStorage.setItem(storageKey, data.memberId);
      setMemberId(data.memberId);
    } catch (joinError) {
      setError(joinError instanceof Error ? joinError.message : "Could not join this squad room.");
    } finally {
      setBusy(false);
    }
  }

  async function updateMember(payload: Record<string, unknown>) {
    if (!memberId || busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/treat/${room.id}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update", memberId, ...payload }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? "Could not update your squad profile.");
      }
    } catch (updateError) {
      setError(
        updateError instanceof Error ? updateError.message : "Could not update your squad profile.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function kickMember(targetMemberId: string) {
    if (!memberId || busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/treat/${room.id}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "kick", memberId, targetMemberId }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? "Could not remove squad member.");
      }
    } catch (kickError) {
      setError(
        kickError instanceof Error ? kickError.message : "Could not remove squad member.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function requestJoinOtp() {
    if (otpBusy) return;
    if (!name.trim()) {
      setError("Add your name first so the squad knows who joined.");
      return;
    }
    setOtpBusy(true);
    setError(null);
    setOtpNotice(null);
    try {
      const response = await fetch(`/api/treat/${room.id}/verify/request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: otpEmail }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
        maskedEmail?: string;
      } | null;
      if (!response.ok) {
        throw new Error(data?.error ?? "Could not send verification email.");
      }
      setOtpSentTo(data?.maskedEmail ?? otpEmail);
      setOtpNotice(`6-digit OTP sent to ${data?.maskedEmail ?? otpEmail}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send verification email.");
    } finally {
      setOtpBusy(false);
    }
  }

  async function confirmJoinWithOtp() {
    if (otpBusy) return;
    if (!name.trim()) {
      setError("Add your name first so the squad knows who joined.");
      return;
    }
    setOtpBusy(true);
    setError(null);
    setOtpNotice(null);
    try {
      const response = await fetch(`/api/treat/${room.id}/verify/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: otpEmail,
          otp: otpCode,
          join: { name, diet, avatar, claimHost: joinClaimHost },
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
        memberId?: string;
      } | null;
      if (!response.ok || !data?.memberId) {
        throw new Error(data?.error ?? "Could not verify OTP and join.");
      }
      window.localStorage.setItem(storageKey, data.memberId);
      setMemberId(data.memberId);
      setOtpSentTo(null);
      setOtpCode("");
      setOtpEmail("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not verify OTP and join.");
    } finally {
      setOtpBusy(false);
    }
  }

  async function requestEmailOtp(targetId: string) {
    if (otpBusy) return;
    setOtpBusy(true);
    setError(null);
    setOtpNotice(null);
    try {
      const response = await fetch(`/api/treat/${room.id}/verify/request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId: targetId, email: otpEmail }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
        maskedEmail?: string;
        alreadyVerified?: boolean;
      } | null;
      if (!response.ok) {
        throw new Error(data?.error ?? "Could not send verification email.");
      }
      if (data?.alreadyVerified) {
        setOtpNotice(`Already verified (${data.maskedEmail ?? "@nitrr.ac.in"}).`);
        setOtpTargetId(null);
      } else {
        setOtpSentTo(data?.maskedEmail ?? otpEmail);
        setOtpNotice(`6-digit OTP sent to ${data?.maskedEmail ?? otpEmail}.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send verification email.");
    } finally {
      setOtpBusy(false);
    }
  }

  async function confirmEmailOtp(targetId: string) {
    if (otpBusy) return;
    setOtpBusy(true);
    setError(null);
    setOtpNotice(null);
    try {
      const response = await fetch(`/api/treat/${room.id}/verify/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId: targetId, email: otpEmail, otp: otpCode }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
        maskedEmail?: string;
      } | null;
      if (!response.ok) {
        throw new Error(data?.error ?? "Could not verify OTP.");
      }
      setOtpNotice(`Verified ${data?.maskedEmail ?? "@nitrr.ac.in"}`);
      setOtpSentTo(null);
      setOtpCode("");
      setOtpEmail("");
      setOtpTargetId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not verify OTP.");
    } finally {
      setOtpBusy(false);
    }
  }

  if (!me) {
    const verifyPct = Math.min(100, Math.round((verified / Math.max(1, totalGuests)) * 100));
    return (
      <main className="flex-1 max-w-[1120px] w-full mx-auto px-2 sm:px-gutter-xl py-gutter-md sm:py-gutter-lg flex flex-col gap-gutter-lg">
        <StageStepper room={room} activeStep={3} />

        <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-outline-variant">
          {/* Left pane: Live Squad Showcase & Student Rewards Meter */}
          <aside className="lg:col-span-5 flex flex-col bg-surface-container-lowest">
            <div className="p-gutter-lg bg-primary text-on-primary flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-mono text-mono-sm px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-sm">
                  ROOM {room.id}
                </span>
                <span className="font-mono text-mono-sm px-2.5 py-0.5 rounded-full bg-black/25 backdrop-blur-sm">
                  {room.members.length}/{totalGuests} joined
                </span>
              </div>
              <div>
                <h1 className="font-headline text-headline-lg text-on-primary leading-tight">
                  {room.brief.occasion} Treat
                </h1>
                <p className="font-body text-body-sm text-on-primary/90 mt-1">
                  {room.brief.campusAnchor} · {room.brief.splitMode === "HOST_CAPPED" ? "Host-capped split" : "Fair Dutch split"}
                </p>
              </div>
              <div className="rounded-xl bg-black/20 backdrop-blur-sm p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs font-mono text-white/95">
                  <span>Student Rewards Unlock</span>
                  <span>
                    {verified}/{totalGuests} verified ({verifyPct}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-white/25 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-white transition-all duration-300"
                    style={{ width: `${verifyPct}%` }}
                  />
                </div>
                <span className="font-body text-xs text-white/85">
                  Verify your @nitrr.ac.in email to drop the per-head split for everyone.
                </span>
              </div>
            </div>

            {/* Live Badge Preview */}
            <div className="p-gutter-lg border-b border-outline-variant bg-surface-container-low/50 flex flex-col gap-gutter-sm">
              <span className="font-label text-label-sm text-on-surface-variant uppercase tracking-wider">
                Your Squad Badge Preview
              </span>
              <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-3 flex items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-11 h-11 rounded-full bg-primary-tint border border-primary/30 grid place-items-center text-xl shrink-0">
                    {avatar}
                  </span>
                  <div className="min-w-0">
                    <p className="font-title text-title-sm text-on-surface truncate">
                      {name.trim() || "Your Name"}
                    </p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span
                        className={`font-mono text-[11px] px-2 py-0.5 rounded-full ${
                          diet === "VEG"
                            ? "bg-tertiary-container text-on-tertiary-container"
                            : "bg-primary-tint text-on-primary-tint"
                        }`}
                      >
                        {diet === "VEG" ? "Veg" : "Non-veg"}
                      </span>
                      {joinClaimHost && otpSentTo && (
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-primary text-on-primary">
                          Host
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <span
                  className={`font-label text-label-sm px-2.5 py-1 rounded-full shrink-0 ${
                    otpSentTo
                      ? "bg-tertiary-container text-on-tertiary-container"
                      : "bg-surface-container text-on-surface-variant"
                  }`}
                >
                  {otpSentTo ? "Verifying @nitrr" : "Not verified"}
                </span>
              </div>
            </div>

            {/* Who's already in the room */}
            <div className="p-gutter-lg flex flex-col gap-gutter-sm">
              <span className="font-label text-label-sm text-on-surface-variant uppercase tracking-wider">
                Already in squad ({room.members.length})
              </span>
              <div className="flex flex-col gap-2 max-h-52 overflow-y-auto pr-1">
                {room.members.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-surface-container-low/70 border border-outline-variant/60"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded-full bg-surface-container-lowest border border-outline-variant grid place-items-center text-sm shrink-0">
                        {member.avatar || initials(member.name)}
                      </span>
                      <span className="font-body text-body-sm text-on-surface truncate">
                        {member.name}
                      </span>
                      {member.isHost && (
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-primary-tint text-on-primary-tint">
                          HOST
                        </span>
                      )}
                    </div>
                    <span
                      className={`font-mono text-[11px] px-2 py-0.5 rounded-full ${
                        member.isStudentRewardsVerified
                          ? "bg-tertiary-container text-on-tertiary-container"
                          : "bg-surface-container text-on-surface-variant"
                      }`}
                    >
                      {member.isStudentRewardsVerified ? "Verified" : "Unverified"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </aside>

          {/* Right pane: Identity + @nitrr.ac.in OTP Form */}
          <div className="lg:col-span-7 flex flex-col bg-surface-container-lowest">
            <header className="px-3 sm:px-gutter-lg py-gutter-md bg-primary text-on-primary flex flex-wrap items-center justify-between gap-gutter-sm">
              <div>
                <h2 className="font-headline text-headline-md text-on-primary">
                  Join the treat squad
                </h2>
                <p className="font-body text-body-sm text-on-primary/90">
                  Set your diet &amp; verify your NIT Raipur email in seconds.
                </p>
              </div>
              <span className="material-symbols-outlined text-on-primary text-[26px]" aria-hidden="true">
                group_add
              </span>
            </header>

            <div className="p-gutter-lg flex flex-col gap-gutter-lg">
              {/* Step 1: Name & Diet */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <label htmlFor="member-name" className="font-label text-label-sm text-on-surface-variant">
                    1. Your name
                  </label>
                  <input
                    id="member-name"
                    value={name}
                    onChange={(event) => setName(event.target.value.slice(0, 24))}
                    placeholder="e.g., Shashwat"
                    className="rounded-xl border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm min-h-[44px] font-body text-body-md text-on-surface focus:border-primary focus:ring-primary"
                  />
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-on-surface-variant">2. Diet preference</span>
                  <div className="grid grid-cols-2 gap-gutter-sm">
                    {(["VEG", "NON_VEG"] as DietType[]).map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setDiet(option)}
                        className={`rounded-xl border px-gutter-md min-h-[44px] font-label text-label-sm transition-colors ${
                          diet === option
                            ? option === "VEG"
                              ? "border-tertiary bg-tertiary-container text-on-tertiary-container shadow-xs"
                              : "border-primary bg-primary-tint text-on-primary-tint shadow-xs"
                            : "border-outline-variant bg-surface-container-low text-on-surface-variant hover:border-primary/50"
                        }`}
                      >
                        {option === "VEG" ? "🥬 Veg" : "🍗 Non-veg"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Step 2: Avatar */}
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-on-surface-variant">3. Pick your avatar</span>
                <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                  {AVATARS.map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setAvatar(option)}
                      aria-label={`Choose avatar ${option}`}
                      className={`grid h-11 place-items-center rounded-xl border text-xl transition-all ${
                        avatar === option
                          ? "border-primary bg-primary-tint ring-2 ring-primary/30 scale-105"
                          : "border-outline-variant bg-surface-container-low hover:border-primary/60"
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>

              {/* Step 3: NITRR Email OTP */}
              <div className="p-gutter-md rounded-xl border-2 border-tertiary/35 bg-gradient-to-br from-tertiary-container/25 to-surface-container-lowest flex flex-col gap-gutter-sm">
                <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-tertiary text-[20px]" aria-hidden="true">
                      verified_user
                    </span>
                    <span className="font-title text-title-sm text-on-surface">
                      Verify NIT Raipur Email
                    </span>
                  </div>
                  <span className="font-mono text-mono-sm px-2.5 py-0.5 rounded-full bg-tertiary text-on-tertiary">
                    Unlocks Student Rewards
                  </span>
                </div>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Enter your <span className="font-mono text-on-surface">@nitrr.ac.in</span> email
                  for a 6-digit OTP. Verified students unlock Student Rewards and can claim host.
                </p>

                {!otpSentTo ? (
                  <div className="flex flex-col sm:flex-row gap-gutter-sm">
                    <input
                      type="email"
                      value={otpEmail}
                      onChange={(event) => setOtpEmail(event.target.value)}
                      placeholder="you@nitrr.ac.in"
                      className="flex-1 rounded-xl border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm min-h-[44px] font-body text-body-md text-on-surface focus:border-tertiary focus:ring-tertiary"
                    />
                    <button
                      type="button"
                      onClick={() => void requestJoinOtp()}
                      disabled={otpBusy || !otpEmail.trim()}
                      className="px-gutter-lg py-gutter-sm min-h-[44px] rounded-full bg-tertiary text-on-tertiary font-label text-label-md hover:opacity-90 disabled:opacity-50 shrink-0"
                    >
                      {otpBusy ? "Sending OTP…" : "Send OTP"}
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-gutter-sm">
                    <div className="flex items-center justify-between gap-gutter-xs">
                      <span className="font-mono text-mono-sm text-tertiary">
                        6-digit code sent to {otpSentTo}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setOtpSentTo(null);
                          setOtpCode("");
                        }}
                        className="font-label text-label-sm text-on-surface-variant hover:text-on-surface underline"
                      >
                        Change email
                      </button>
                    </div>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otpCode}
                      onChange={(event) => setOtpCode(event.target.value.replace(/\D/g, ""))}
                      placeholder="• • • • • •"
                      className="w-full rounded-xl border border-tertiary/50 bg-surface-container-lowest px-gutter-md py-gutter-sm min-h-[48px] font-mono text-xl text-center tracking-[0.5em] text-on-surface"
                    />
                    <label className="flex items-center gap-gutter-sm cursor-pointer select-none px-3 py-2 rounded-lg bg-surface-container-low border border-outline-variant/60">
                      <input
                        type="checkbox"
                        checked={joinClaimHost}
                        onChange={(event) => setJoinClaimHost(event.target.checked)}
                        className="h-4 w-4 rounded border-outline-variant text-primary focus:ring-primary"
                      />
                      <span className="font-body text-body-sm text-on-surface">
                        Become room host once verified <span className="text-on-surface-variant">(replaces placeholder host &amp; unlocks Kick)</span>
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => void confirmJoinWithOtp()}
                      disabled={otpBusy || otpCode.length !== 6}
                      className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm min-h-[46px] rounded-full bg-primary text-on-primary hover:bg-primary-container font-label text-label-lg shadow-sm disabled:opacity-50"
                    >
                      <span>{otpBusy ? "Verifying & Joining…" : "Verify & join squad"}</span>
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        verified_user
                      </span>
                    </button>
                  </div>
                )}
                {otpNotice && (
                  <p className="font-body text-body-sm text-tertiary">{otpNotice}</p>
                )}
              </div>

              {error && (
                <div className="rounded-xl border border-error-container bg-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-error-container">
                  {error}
                </div>
              )}

              {/* Step 4: Join without verification */}
              <div className="pt-gutter-xs border-t border-outline-variant flex flex-col gap-2">
                <button
                  type="button"
                  onClick={join}
                  disabled={busy || otpBusy}
                  className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm min-h-[42px] rounded-full bg-surface-container-low text-on-surface border border-outline-variant hover:border-primary font-label text-label-md disabled:opacity-60"
                >
                  <span>{busy ? "Joining…" : "Join without verification"}</span>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </button>
                <p className="font-body text-body-sm text-on-surface-variant text-center">
                  <span className="inline-block font-mono text-[11px] px-2 py-0.5 rounded-full bg-error-container text-on-error-container mr-1.5">
                    Not Student Rewards
                  </span>
                  Joining without <span className="font-mono">@nitrr.ac.in</span> verification won&apos;t unlock Student Rewards or host access.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>
    );
  }

  const hostelCount = room.brief.hostelCount ?? 0;
  const hostelIds = new Set(
    room.members
      .filter((member) => !member.isHost)
      .slice(-hostelCount)
      .map((member) => member.id),
  );

  return (
    <main className="flex-1 max-w-[1600px] w-full mx-auto px-2 sm:px-gutter-xl py-gutter-md sm:py-gutter-lg flex flex-col gap-gutter-lg">
      <StageStepper room={room} activeStep={3} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left 7 cols: Squad Roster + Settlement */}
        <section className="lg:col-span-7 bg-surface-container-lowest rounded-2xl border border-outline-variant shadow-sm overflow-hidden flex flex-col">
          <header className="px-3 sm:px-gutter-lg py-gutter-md bg-primary text-on-primary flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                groups
              </span>
              <div>
                <h1 className="font-headline text-headline-md text-on-primary leading-tight">
                  Squad Room · {room.members.length} Members
                </h1>
                <p className="font-body text-body-sm text-on-primary/90">
                  {room.members.filter((m) => m.diet === "VEG").length} veg ·{" "}
                  {room.members.filter((m) => m.diet === "NON_VEG").length} non-veg · Veg never
                  subsidizes non-veg
                </p>
              </div>
            </div>
            <a
              href={`/treat/${room.id}/confirm`}
              className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded-full bg-white text-primary font-label text-label-sm hover:opacity-95 shadow-xs"
            >
              <span>Confirm &amp; Split</span>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                arrow_forward
              </span>
            </a>
          </header>

          {/* Compact Student Rewards Unlock bar */}
          <div className="px-3 sm:px-gutter-lg py-gutter-md border-b border-outline-variant bg-surface-container-low/50 flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <span className="font-mono text-mono-md text-tertiary tabular-nums">
                {verified}/{totalGuests} Verified
              </span>
              <span className="font-body text-body-sm text-on-surface-variant">
                · {room.options[0] ? `Best split ${inr(room.options[0].avgPerHeadInr)}/head` : ""}
              </span>
            </div>
            <div className="w-full sm:w-56 h-2.5 rounded-full bg-surface-container overflow-hidden">
              <div
                className="h-full rounded-full bg-tertiary transition-all duration-300"
                style={{
                  width: `${Math.min(100, Math.round((verified / Math.max(1, totalGuests)) * 100))}%`,
                }}
              />
            </div>
          </div>

          {/* Member cards grid */}
          <div className="p-3 sm:p-gutter-lg grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            {room.members.map((member) => {
              const pending = !member.isStudentRewardsVerified;
              const hostel = hostelIds.has(member.id);
              const isMe = member.id === me.id;
              return (
                <div
                  key={member.id}
                  className={`rounded-xl border p-gutter-md flex flex-col justify-between gap-gutter-sm transition-colors ${
                    isMe
                      ? "border-primary/50 bg-primary-tint/20 shadow-xs"
                      : "border-outline-variant bg-surface-container-low/40 hover:bg-surface-container-low"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-10 h-10 rounded-full flex items-center justify-center text-lg shrink-0 border ${
                          isMe
                            ? "bg-primary-tint border-primary/40"
                            : "bg-surface-container-lowest border-outline-variant"
                        }`}
                      >
                        {member.avatar ?? initials(member.name)}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="font-title text-title-sm text-on-surface truncate">
                            {member.name}
                          </h3>
                          {member.isHost && (
                            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-primary text-on-primary">
                              HOST
                            </span>
                          )}
                          {isMe && (
                            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-surface-container border border-outline-variant text-on-surface">
                              YOU
                            </span>
                          )}
                        </div>
                        <p className="font-mono text-[11px] text-on-surface-variant truncate mt-0.5">
                          <span className={member.diet === "VEG" ? "text-tertiary" : "text-primary"}>
                            {member.diet === "VEG" ? "🥬 Veg" : "🍗 Non-veg"}
                          </span>
                          {" · "}
                          {hostel
                            ? "Hostel Drop"
                            : member.votedOptionId
                              ? optionLabel(room, member.votedOptionId)
                              : "No vote"}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-outline-variant/60">
                    {pending ? (
                      <button
                        type="button"
                        onClick={() => {
                          setOtpTargetId(otpTargetId === member.id ? null : member.id);
                          setOtpSentTo(null);
                          setOtpCode("");
                          setOtpNotice(null);
                        }}
                        disabled={otpBusy}
                        className="px-2.5 py-1 rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface hover:border-primary font-label text-label-sm"
                      >
                        {otpTargetId === member.id ? "Close OTP" : "Verify @nitrr.ac.in"}
                      </button>
                    ) : (
                      <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-tertiary-container text-on-tertiary-container truncate">
                        ✓ {member.verifiedEmail ?? "Verified"}
                      </span>
                    )}
                    {me.isHost && !isMe && (
                      <button
                        type="button"
                        onClick={() => void kickMember(member.id)}
                        disabled={busy}
                        title={`Remove ${member.name} from squad`}
                        className="px-2.5 py-1 rounded-full bg-error-container text-on-error-container hover:opacity-85 font-label text-label-sm disabled:opacity-50 shrink-0"
                      >
                        Kick
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Settlement mode */}
          <div className="px-3 sm:px-gutter-lg py-gutter-md border-t border-outline-variant bg-surface-container-low/60 flex flex-wrap items-center justify-between gap-gutter-md">
            <div>
              <p className="font-label text-label-md text-on-surface">
                Settlement · {room.brief.splitMode === "HOST_CAPPED" ? "Host capped" : "Dutch split"}
              </p>
              <p className="font-body text-body-sm text-on-surface-variant">
                {room.brief.splitMode === "HOST_CAPPED"
                  ? `Host covers ${inr(room.brief.hostCapInr ?? HOST_CAP_DEFAULT)}; squad splits the rest.`
                  : "Everyone pays their dish-level share."}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-sm">
              {(["DUTCH", "HOST_CAPPED"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() =>
                    updateMember(
                      mode === "HOST_CAPPED"
                        ? { splitMode: mode, hostCapInr: hostCapInput }
                        : { splitMode: mode },
                    )
                  }
                  disabled={busy}
                  className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm ${
                    room.brief.splitMode === mode
                      ? "bg-primary text-on-primary"
                      : "bg-surface-container-lowest border border-outline-variant text-on-surface"
                  }`}
                >
                  {mode === "DUTCH" ? "Dutch split" : "Host treats"}
                </button>
              ))}
              {room.brief.splitMode === "HOST_CAPPED" && (
                <span className="inline-flex items-center gap-gutter-xs rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-sm py-gutter-xs">
                  <span className="font-mono text-mono-sm text-on-surface-variant">₹</span>
                  <input
                    type="number"
                    min={0}
                    max={20000}
                    value={hostCapInput}
                    onChange={(event) => setHostCapInput(Number(event.target.value) || 0)}
                    className="w-20 bg-transparent font-mono text-mono-md text-on-surface outline-none tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => updateMember({ hostCapInr: hostCapInput })}
                    disabled={busy}
                    className="px-gutter-sm py-gutter-xs rounded-sm bg-primary text-on-primary font-label text-label-sm"
                  >
                    Apply
                  </button>
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Right 5 cols: Interactive Vote Card + Your Profile & Verification Card */}
        <div className="lg:col-span-5 flex flex-col gap-gutter-lg">
          {/* Card 1: Interactive Vote Tally */}
          <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant shadow-sm overflow-hidden">
            <header className="px-3 sm:px-gutter-lg py-gutter-md bg-primary text-on-primary flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  how_to_vote
                </span>
                <h2 className="font-headline text-headline-md text-on-primary">Live Vote Tally</h2>
              </div>
              <span className="font-mono text-mono-sm px-2.5 py-0.5 rounded-full bg-white/20 text-on-primary">
                {voted}/{totalGuests} voted
              </span>
            </header>

            <div className="p-gutter-lg flex flex-col gap-gutter-sm">
              {room.options.map((option) => {
                const count = tally.get(option.optionId) ?? 0;
                const isMyVote = me.votedOptionId === option.optionId;
                const pct = Math.round((count / Math.max(1, totalGuests)) * 100);
                const thumb =
                  typeof option.rawMetadata?.imageUrl === "string" && option.rawMetadata.imageUrl
                    ? option.rawMetadata.imageUrl
                    : pickVenuePhoto(option.restaurantName);
                return (
                  <button
                    key={option.optionId}
                    type="button"
                    onClick={() => updateMember({ optionId: option.optionId })}
                    disabled={busy}
                    className={`w-full text-left rounded-xl border p-3 flex items-center gap-3 transition-all ${
                      isMyVote
                        ? "border-primary bg-primary-tint/25 ring-1 ring-primary/30"
                        : "border-outline-variant bg-surface-container-low/40 hover:border-primary/60"
                    }`}
                  >
                    <img
                      src={thumb}
                      alt={option.restaurantName}
                      className="w-12 h-12 rounded-lg object-cover shrink-0 border border-outline-variant"
                    />
                    <div className="flex-1 min-w-0 flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-title text-title-sm text-on-surface truncate">
                          {option.restaurantName}
                        </span>
                        <span className="font-mono text-mono-sm text-tertiary shrink-0 tabular-nums">
                          {count} vote{count === 1 ? "" : "s"}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-surface-container overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isMyVote ? "bg-primary" : "bg-tertiary"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-mono text-on-surface-variant">
                        <span>
                          {option.channel === "DINEOUT" ? "Dineout" : "Hostel Delivery"} ·{" "}
                          {inr(option.avgPerHeadInr)}/head
                        </span>
                        {isMyVote && <span className="text-primary font-semibold">Your vote ✓</span>}
                      </div>
                    </div>
                  </button>
                );
              })}

              {me.votedOptionId && (
                <button
                  type="button"
                  onClick={() => updateMember({ clearVote: true })}
                  disabled={busy}
                  className="mt-1 self-end font-label text-label-sm text-on-surface-variant hover:text-on-surface"
                >
                  Clear my vote
                </button>
              )}
            </div>
          </section>

          {/* Card 2: Your Profile & @nitrr.ac.in Verification */}
          <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant shadow-sm overflow-hidden">
            <header className="px-3 sm:px-gutter-lg py-gutter-md bg-primary text-on-primary flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-2">
                <span className="text-xl">{me.avatar ?? "🙂"}</span>
                <h2 className="font-headline text-headline-md text-on-primary">
                  Your Profile &amp; Verify
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  window.localStorage.removeItem(storageKey);
                  setMemberId(null);
                  setName("");
                }}
                className="font-label text-label-sm px-2.5 py-1 rounded-full bg-white/20 text-on-primary hover:bg-white/30"
              >
                Switch
              </button>
            </header>

            <div className="p-gutter-lg flex flex-col gap-gutter-md">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                <input
                  defaultValue={me.name}
                  onBlur={(event) => {
                    const next = event.target.value.trim();
                    if (next && next !== me.name) updateMember({ name: next });
                  }}
                  aria-label="Your name"
                  className="rounded-xl border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-xs min-h-[40px] font-body text-body-sm text-on-surface focus:border-primary focus:ring-primary"
                />
                <div className="grid grid-cols-2 gap-1.5">
                  {(["VEG", "NON_VEG"] as DietType[]).map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => updateMember({ diet: option })}
                      disabled={busy}
                      className={`rounded-xl border px-2 min-h-[40px] font-label text-label-sm ${
                        me.diet === option
                          ? "border-primary bg-primary-tint text-on-primary-tint"
                          : "border-outline-variant bg-surface-container-low text-on-surface-variant"
                      }`}
                    >
                      {option === "VEG" ? "🥬 Veg" : "🍗 Non-veg"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-5 sm:grid-cols-10 gap-1">
                {AVATARS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => {
                      if (option !== me.avatar) updateMember({ avatar: option });
                    }}
                    className={`grid h-8 place-items-center rounded-lg border text-base ${
                      me.avatar === option
                        ? "border-primary bg-primary-tint"
                        : "border-outline-variant bg-surface-container-low hover:border-primary"
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>

              {!me.isStudentRewardsVerified ? (
                <div className="p-gutter-md rounded-xl bg-tertiary-container/20 border border-tertiary/35 flex flex-col gap-gutter-sm">
                  <div className="flex items-center justify-between gap-gutter-xs">
                    <span className="font-label text-label-sm text-on-surface">
                      Verify NIT Raipur Email
                    </span>
                    <span className="font-mono text-mono-sm text-tertiary">@nitrr.ac.in</span>
                  </div>
                  {!otpSentTo || otpTargetId !== me.id ? (
                    <div className="flex flex-col sm:flex-row gap-gutter-xs">
                      <input
                        type="email"
                        value={otpEmail}
                        onChange={(e) => {
                          setOtpTargetId(me.id);
                          setOtpEmail(e.target.value);
                        }}
                        placeholder="you@nitrr.ac.in"
                        className="flex-1 px-gutter-sm py-gutter-xs min-h-[40px] rounded-xl border border-outline-variant bg-surface-container-lowest font-body text-body-sm text-on-surface"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setOtpTargetId(me.id);
                          void requestEmailOtp(me.id);
                        }}
                        disabled={otpBusy || !otpEmail.trim()}
                        className="px-gutter-md py-gutter-xs min-h-[40px] rounded-full bg-tertiary text-on-tertiary font-label text-label-sm disabled:opacity-60 shrink-0"
                      >
                        {otpBusy ? "Sending…" : "Send OTP"}
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-gutter-xs">
                      <span className="font-mono text-mono-sm text-tertiary">
                        Code sent to {otpSentTo}
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                        placeholder="6-digit OTP"
                        className="w-full px-gutter-sm py-gutter-xs min-h-[42px] rounded-xl border border-outline-variant bg-surface-container-lowest font-mono text-mono-md text-center tracking-widest text-on-surface"
                      />
                      <div className="flex items-center gap-gutter-xs">
                        <button
                          type="button"
                          onClick={() => void confirmEmailOtp(me.id)}
                          disabled={otpBusy || otpCode.length !== 6}
                          className="flex-1 px-gutter-md py-gutter-xs min-h-[40px] rounded-full bg-tertiary text-on-tertiary font-label text-label-sm disabled:opacity-60"
                        >
                          {otpBusy ? "Checking…" : "Verify OTP"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOtpSentTo(null);
                            setOtpCode("");
                          }}
                          className="px-gutter-sm py-gutter-xs font-label text-label-sm text-on-surface-variant hover:text-on-surface"
                        >
                          Resend
                        </button>
                      </div>
                    </div>
                  )}
                  {otpNotice && (
                    <p className="font-body text-body-sm text-tertiary">{otpNotice}</p>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 px-gutter-md py-gutter-sm rounded-xl bg-tertiary-container text-on-tertiary-container">
                  <span className="font-label text-label-sm">
                    ✓ Verified · {me.verifiedEmail ?? "@nitrr.ac.in"}
                  </span>
                  {!me.isHost && (
                    <button
                      type="button"
                      onClick={() => updateMember({ claimHost: true })}
                      disabled={busy}
                      className="px-3 py-1 rounded-full bg-surface-container-lowest border border-outline-variant hover:border-primary text-on-surface font-label text-label-sm disabled:opacity-60"
                    >
                      Become host
                    </button>
                  )}
                </div>
              )}

              {otpTargetId && otpTargetId !== me.id && (
                <div className="p-gutter-md rounded-xl bg-surface-container-low border border-primary/40 flex flex-col gap-gutter-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-sm text-on-surface">
                      Verify {room.members.find((m) => m.id === otpTargetId)?.name ?? "squadie"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOtpTargetId(null);
                        setOtpSentTo(null);
                        setOtpCode("");
                      }}
                      className="font-mono text-mono-sm text-on-surface-variant hover:text-on-surface"
                    >
                      Cancel
                    </button>
                  </div>
                  {!otpSentTo ? (
                    <div className="flex flex-col sm:flex-row gap-gutter-xs">
                      <input
                        type="email"
                        value={otpEmail}
                        onChange={(e) => setOtpEmail(e.target.value)}
                        placeholder="friend@nitrr.ac.in"
                        className="flex-1 px-gutter-sm py-gutter-xs min-h-[40px] rounded-xl border border-outline-variant bg-surface-container-lowest font-body text-body-sm text-on-surface"
                      />
                      <button
                        type="button"
                        onClick={() => void requestEmailOtp(otpTargetId)}
                        disabled={otpBusy || !otpEmail.trim()}
                        className="px-gutter-md py-gutter-xs min-h-[40px] rounded-full bg-tertiary text-on-tertiary font-label text-label-sm disabled:opacity-60 shrink-0"
                      >
                        {otpBusy ? "Sending…" : "Send OTP"}
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="font-mono text-mono-sm text-tertiary">
                        Code sent to {otpSentTo}
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                        placeholder="6-digit OTP"
                        className="w-full px-gutter-sm py-gutter-xs min-h-[42px] rounded-xl border border-outline-variant bg-surface-container-lowest font-mono text-mono-md text-center tracking-widest text-on-surface"
                      />
                      <button
                        type="button"
                        onClick={() => void confirmEmailOtp(otpTargetId)}
                        disabled={otpBusy || otpCode.length !== 6}
                        className="w-full px-gutter-md py-gutter-xs min-h-[40px] rounded-full bg-tertiary text-on-tertiary font-label text-label-sm disabled:opacity-60"
                      >
                        {otpBusy ? "Checking…" : "Verify OTP"}
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      <TreatCopilotBar treatId={room.id} />

      {error && (
        <div className="rounded-xl border border-error-container bg-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-on-error-container">
          {error}
        </div>
      )}
    </main>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { HybridOption, TreatRoom } from "@/types/squadtreat";
import { useRoom } from "@/lib/client/use-room";
import { computeFairSplit } from "@/lib/solvers/fair-split";
import { inr } from "@/lib/format";
import { pickVenuePhoto } from "@/lib/photo-catalog";
import { StageStepper } from "@/components/StageStepper";
import { TreatCopilotBar } from "@/components/TreatCopilotBar";

export function ConfirmPanel({
  initialRoom,
  upiVpa,
}: {
  initialRoom: TreatRoom;
  upiVpa: string;
}) {
  const router = useRouter();
  const room = useRoom(initialRoom);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const winner = useMemo<HybridOption | null>(() => {
    if (room.execution) {
      return room.options.find((option) => option.optionId === room.execution?.optionId) ?? null;
    }
    const tally = new Map<string, number>();
    for (const member of room.members) {
      if (!member.votedOptionId) continue;
      tally.set(member.votedOptionId, (tally.get(member.votedOptionId) ?? 0) + 1);
    }
    const leader = [...tally.entries()].sort((a, b) => b[1] - a[1])[0];
    if (leader) {
      const voted = room.options.find((option) => option.optionId === leader[0]);
      if (voted) return voted;
    }
    return [...room.options].sort((a, b) => a.avgPerHeadInr - b.avgPerHeadInr)[0] ?? null;
  }, [room]);

  const winnerVotes = useMemo(() => {
    if (!winner) return 0;
    return room.members.filter((member) => member.votedOptionId === winner.optionId).length;
  }, [room.members, winner]);

  const split = useMemo(() => {
    if (room.execution) return room.execution.fairSplit;
    if (!winner) return null;
    return computeFairSplit({
      items: winner.items,
      netTotalInr: winner.netTotalInr,
      brief: room.brief,
      members: room.members,
      upiVpa,
      paymentNote: `SquadTreat ${room.id}`,
    });
  }, [room.execution, room.brief, room.members, room.id, upiVpa, winner]);

  const executionSummary = useMemo(() => {
    if (!room.execution) return [];
    const details = room.execution.details;
    if (room.execution.mode === "DINEOUT") {
      return [
        { label: "Booking", value: String(details.booking_id ?? room.execution.reference) },
        { label: "Status", value: String(details.status ?? "CONFIRMED") },
        { label: "Guests", value: String(details.guests ?? room.brief.totalGuests) },
      ];
    }
    return [
      { label: "Cart", value: room.execution.reference },
      {
        label: "To pay",
        value: typeof details.to_pay_inr === "number" ? inr(details.to_pay_inr) : "—",
      },
      { label: "Coupon", value: String(details.coupon_code ?? "None") },
    ];
  }, [room.execution, room.brief.totalGuests]);

  async function execute() {
    if (busy || !winner) return;
    let confirmLiveBooking = false;
    if (winner.channel === "DINEOUT") {
      const ok = window.confirm(
        "This may create a real reservation if live booking is enabled. Proceed? (Demo mode uses cached booking.)",
      );
      if (!ok) return;
      confirmLiveBooking = true;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/treat/${room.id}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ optionId: winner.optionId, confirmLiveBooking }),
      });
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        throw new Error(data?.error ?? "Swiggy execution failed. No paid order was placed.");
      }
      router.refresh();
    } catch (executeError) {
      setError(
        executeError instanceof Error
          ? executeError.message
          : "Swiggy execution failed. No paid order was placed.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function copyLinks() {
    if (!split) return;
    const payload = split.members
      .filter((member) => member.upiLink)
      .map((member) => `${member.name}: ${member.upiLink}`)
      .join("\n");
    try {
      await navigator.clipboard.writeText(payload || `${upiVpa} · ${inr(split.totalNetInr)}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  if (!winner) {
    return (
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-2 sm:px-gutter-xl py-gutter-md sm:py-gutter-lg">
        <div className="bg-surface-container-lowest rounded-lg border border-outline-variant p-gutter-lg text-center">
          <p className="font-title text-title-md text-on-surface">No treat option to execute yet.</p>
          <Link href={`/treat/${room.id}`} className="mt-gutter-md inline-flex font-label text-label-sm text-primary">
            Back to battle board
          </Link>
        </div>
      </main>
    );
  }

  const executed = Boolean(room.execution);
  const reference = room.execution?.reference ?? "DT-1001";
  const toCollect = split ? split.totalNetInr - split.hostPaysInr : 0;
  const winnerPhoto =
    typeof winner.rawMetadata?.imageUrl === "string" && winner.rawMetadata.imageUrl
      ? winner.rawMetadata.imageUrl
      : pickVenuePhoto(winner.restaurantName);

  return (
    <main className="flex-1 max-w-[1600px] w-full mx-auto px-2 sm:px-gutter-xl py-gutter-md sm:py-gutter-lg flex flex-col gap-gutter-lg">
      <StageStepper room={room} activeStep={4} />
      <section className="bg-surface-container-lowest rounded-xl border border-outline-variant shadow-sm overflow-hidden divide-y divide-outline-variant">
        <div className="flex flex-col">
          <div className="px-3 sm:px-gutter-lg py-gutter-md bg-primary text-on-primary flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-md">
              <img
                src={winnerPhoto}
                alt={winner.restaurantName}
                className="w-14 h-14 rounded-xl object-cover border-2 border-white/40 shadow-sm shrink-0"
              />
              <div>
                <h1 className="font-headline text-headline-md text-on-primary">
                  {executed ? `Booking ${reference} confirmed` : `Winner locked · ${winner.restaurantName}`}
                </h1>
                <p className="font-body text-body-sm text-on-primary">
                  Table for {room.brief.totalGuests} ·{" "}
                  {executed
                    ? "Cached booking, no real reservation was made."
                    : "Ready to execute on Swiggy MCP."}{" "}
                  Live booking is off.
                </p>
              </div>
            </div>
            <span className="font-mono text-mono-md px-gutter-md py-gutter-xs rounded-full bg-tertiary-container text-on-tertiary-container">
              {reference}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-outline-variant border-t border-outline-variant bg-surface-container-low/40">
            <div className="px-3 sm:px-gutter-lg py-gutter-md flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-tertiary">
                Execution · {winner.channel === "DINEOUT" ? "Swiggy Dineout" : "Swiggy Food"}
              </span>
              <span className="font-title text-title-md text-on-surface">
                {winner.restaurantName} · {inr(winner.avgPerHeadInr)}/head
              </span>
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                {winner.slotOrEta} · {winnerVotes} vote{winnerVotes === 1 ? "" : "s"} · No paid order placed
              </span>
            </div>
            <div className="px-3 sm:px-gutter-lg py-gutter-md flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-secondary">Rewards applied</span>
              <span className="font-title text-title-md text-on-surface">
                {winner.appliedOfferLabel}
              </span>
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                Squad verified {room.members.filter((member) => member.isStudentRewardsVerified).length} of{" "}
                {room.brief.totalGuests} · @nitrr.ac.in Email OTP
              </span>
            </div>
          </div>
        </div>

        {error && (
          <div className="px-gutter-lg py-gutter-sm bg-error-container text-on-error-container font-body text-body-sm">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-outline-variant">
          <div className="lg:col-span-8 p-gutter-lg flex flex-col gap-gutter-md">
            <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div>
                <h2 className="font-title text-title-md text-on-surface">
                  Fair split receipt · Reconciles to the cent
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {split?.members.filter((member) => member.paidByHost).length ?? 0} of{" "}
                  {split?.members.length ?? 0} covered by host · Pay to {upiVpa}
                </p>
              </div>
              <span className="font-mono text-mono-md text-on-surface tabular-nums">
                Total: {split ? inr(split.totalNetInr) : "—"}
              </span>
            </header>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-variant">
                    {["MEMBER", "CHANNEL", "DIET", "STATUS", "AMOUNT"].map((heading) => (
                      <th
                        key={heading}
                        className={`py-gutter-sm font-label text-label-sm text-on-surface-variant ${
                          heading === "AMOUNT" ? "text-right" : ""
                        }`}
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {split?.members.map((member) => (
                    <tr key={member.memberId}>
                      <td className="py-gutter-sm font-body text-body-md text-on-surface">
                        {member.name}
                      </td>
                      <td className="py-gutter-sm font-mono text-mono-sm text-tertiary">
                        {member.channel === "FOOD_DELIVERY" ? "Food" : "Dineout"}
                      </td>
                      <td
                        className={`py-gutter-sm font-body text-body-sm ${
                          member.diet === "VEG" ? "text-tertiary" : "text-on-surface-variant"
                        }`}
                      >
                        {member.diet === "VEG" ? "Veg" : "Non-veg"}
                      </td>
                      <td className="py-gutter-sm">
                        <span
                          className={`font-label text-label-sm px-gutter-sm py-gutter-xs rounded-full ${
                            member.paidByHost
                              ? "bg-tertiary-container text-on-tertiary-container"
                              : "bg-surface-container-low text-on-surface-variant"
                          }`}
                        >
                          {member.paidByHost ? "Host" : "Pending"}
                        </span>
                      </td>
                      <td className="py-gutter-sm font-mono text-mono-md text-on-surface text-right tabular-nums">
                        {inr(member.payableInr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-outline-variant">
                    <td
                      colSpan={4}
                      className="pt-gutter-sm font-label text-label-sm text-on-surface-variant"
                    >
                      Reconciled across {split?.members.length ?? 0} members · Host pays{" "}
                      {split ? inr(split.hostPaysInr) : "—"}
                    </td>
                    <td className="pt-gutter-sm font-mono text-mono-md text-on-surface text-right tabular-nums">
                      {split ? inr(split.totalNetInr) : "—"}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          <aside className="lg:col-span-4 p-gutter-lg bg-surface-container-low/40 flex flex-col items-center justify-center text-center gap-gutter-md">
            <span className="font-label text-label-sm text-tertiary">UPI Fair-Split Settlement</span>
            <h2 className="font-headline text-headline-md text-on-surface">Scan to pay share</h2>

            <div className="p-gutter-md rounded-lg bg-surface-container-lowest border border-outline-variant shadow-sm">
              <QRCodeSVG
                value={`upi://pay?pa=${upiVpa}&pn=SquadTreat&am=${split?.totalNetInr ?? 0}&cu=INR&tn=SquadTreat%20${room.id}`}
                size={160}
                level="M"
                bgColor="#FFFFFF"
                fgColor="#0F172A"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-mono text-mono-md text-on-surface">{upiVpa}</span>
              <span className="font-body text-body-sm text-on-surface-variant">
                Collect {inr(toCollect)} from {split?.members.filter((m) => !m.paidByHost).length ?? 0}{" "}
                squadmates
              </span>
            </div>

            <button
              type="button"
              onClick={copyLinks}
              className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm min-h-[44px] rounded-full bg-primary text-on-primary hover:bg-primary-container transition-colors duration-state-change ease-state-change"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                content_copy
              </span>
              <span className="font-label text-label-lg">
                {copied ? "Split links copied" : "Copy UPI Split Links"}
              </span>
            </button>

            {!executed && (
              <button
                type="button"
                disabled={true}
                title="Live MCP data is on, but order/booking execution is disabled for safety."
                className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm min-h-[44px] rounded-full bg-surface-container-lowest text-on-surface-variant border border-outline-variant font-label text-label-lg opacity-60 cursor-not-allowed"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  verified_user
                </span>
                <span>Execute disabled (live MCP, safe mode)</span>
              </button>
            )}
          </aside>
        </div>
      </section>

      <TreatCopilotBar treatId={room.id} />

      {executed && room.execution && (
        <section className="bg-surface-container-lowest rounded-lg border border-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span className="material-symbols-outlined text-[20px] text-tertiary" aria-hidden="true">
              check_circle
            </span>
            <p className="font-title text-title-md text-on-surface">Swiggy execution confirmed</p>
          </div>
          <p className="font-body text-body-sm text-on-surface-variant">
            {room.execution.headline} · Reference{" "}
            <span className="font-mono text-mono-sm text-on-surface">{room.execution.reference}</span>
          </p>
          <div className="grid gap-gutter-sm sm:grid-cols-3">
            {executionSummary.map((item) => (
              <div
                key={item.label}
                className="rounded-md border border-outline-variant bg-surface-container-low p-gutter-md"
              >
                <p className="font-mono text-mono-sm text-on-surface-variant uppercase">
                  {item.label}
                </p>
                <p className="mt-gutter-xs truncate font-title text-title-md text-on-surface">
                  {item.value}
                </p>
              </div>
            ))}
          </div>
          <details>
            <summary className="cursor-pointer font-label text-label-sm text-on-surface-variant">
              Raw MCP execution payload
            </summary>
            <pre className="scroll-thin mt-gutter-sm max-h-64 overflow-auto rounded-md bg-on-surface p-gutter-md font-mono text-mono-sm leading-relaxed text-surface-container">
{JSON.stringify(room.execution.details, null, 2)}
            </pre>
          </details>
          <div className="flex flex-wrap gap-gutter-sm">
            <Link
              href={`/treat/${room.id}`}
              className="px-gutter-lg py-gutter-sm rounded-full bg-surface-container-low text-on-surface border border-outline-variant hover:border-primary font-label text-label-sm"
            >
              Battle board
            </Link>
            <Link
              href="/studio"
              className="px-gutter-lg py-gutter-sm rounded-full bg-primary text-on-primary hover:bg-primary-container font-label text-label-sm"
            >
              Plan another treat
            </Link>
          </div>
        </section>
      )}
    </main>
  );
}

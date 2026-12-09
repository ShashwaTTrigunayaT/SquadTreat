"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { CAMPUS_CONFIG } from "@/lib/campus-config";

export function DemoDirectorBand() {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);

  const treatId = pathname.match(/^\/treat\/([^/]+)/)?.[1] ?? null;

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("demo") === "1") {
        setVisible(true);
        window.localStorage.setItem("squadtreat:demo", "1");
        return;
      }
      if (window.localStorage.getItem("squadtreat:demo") === "1") {
        setVisible(true);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey && event.shiftKey && (event.key === "D" || event.key === "d")) {
        event.preventDefault();
        setVisible((v) => {
          const next = !v;
          try {
            if (next) window.localStorage.setItem("squadtreat:demo", "1");
            else window.localStorage.removeItem("squadtreat:demo");
          } catch {
            // ignore
          }
          return next;
        });
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const flash = (message: string) => {
    setStatus(message);
    setTimeout(() => setStatus(null), 2600);
  };

  const verifyTwo = useCallback(async () => {
    if (!treatId || busy) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/treat/${treatId}`);
      const room = (await response.json()) as {
        members?: { id: string; isStudentRewardsVerified: boolean }[];
      };
      const pending = (room.members ?? [])
        .filter((member) => !member.isStudentRewardsVerified)
        .slice(0, 2);
      for (const member of pending) {
        await fetch(`/api/treat/${treatId}/vote`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "update", memberId: member.id, verified: true }),
        });
      }
      flash(`Verified ${pending.length} (Demo: simulated verification)`);
      router.refresh();
    } catch {
      flash("Could not verify members");
    } finally {
      setBusy(false);
    }
  }, [busy, router, treatId]);

  const applyHostCap = useCallback(async () => {
    if (!treatId || busy) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/treat/${treatId}`);
      const room = (await response.json()) as {
        members?: { id: string; isHost?: boolean }[];
      };
      const host = room.members?.find((member) => member.isHost) ?? room.members?.[0];
      if (!host) throw new Error("no host");
      await fetch(`/api/treat/${treatId}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          memberId: host.id,
          splitMode: "HOST_CAPPED",
          hostCapInr: 1000,
        }),
      });
      flash("Host covers first ₹1,000");
      router.refresh();
    } catch {
      flash("Could not apply the host cap");
    } finally {
      setBusy(false);
    }
  }, [busy, router, treatId]);

  const resetRoom = useCallback(async () => {
    if (!treatId || busy) return;
    setBusy(true);
    try {
      await fetch(`/api/treat/${treatId}/reset`, { method: "POST" });
      flash("Room reset");
      router.refresh();
    } catch {
      flash("Could not reset the room");
    } finally {
      setBusy(false);
    }
  }, [busy, router, treatId]);

  const isStudio = pathname === "/studio";

  async function runScenario(scenario: (typeof CAMPUS_CONFIG.demoScenarios)[number]) {
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/treat/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: scenario.prompt,
          hostName: "Host",
          controls: { hostelCount: scenario.hostelCount },
        }),
      });
      const data = (await response.json()) as { room?: { id: string }; error?: string };
      if (!response.ok || !data.room?.id) throw new Error(data.error ?? "Could not run scenario.");
      router.push(`/treat/${data.room.id}`);
    } catch {
      flash("Could not run scenario");
    } finally {
      setBusy(false);
    }
  }

  if (!visible) return null;
  if (!treatId && !isStudio) return null;

  const next =
    pathname === `/treat/${treatId}`
      ? { href: `/treat/${treatId}/vote`, label: "Next Step: Squad" }
      : pathname === `/treat/${treatId}/vote`
        ? { href: `/treat/${treatId}/confirm`, label: "Next Step: Confirm" }
        : { href: `/treat/${treatId}`, label: "Next Step: Battle" };

  return (
    <div className="border-t border-outline-variant bg-on-surface text-surface-container-lowest">
      <div className="max-w-[1360px] mx-auto px-gutter-xl py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs rounded-sm bg-primary text-on-primary">
            DEMO DIRECTOR
          </span>
          <span className="font-body text-body-sm text-surface-container">
            Demo: simulated verification
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => router.push("/simulator")}
            className="px-gutter-md py-gutter-xs rounded-full bg-surface-container-high/20 text-surface-container-lowest hover:bg-surface-container-high/30 font-label text-label-sm"
          >
            Open simulator
          </button>
          {isStudio &&
            CAMPUS_CONFIG.demoScenarios.map((scenario) => (
              <button
                key={scenario.name}
                type="button"
                disabled={busy}
                onClick={() => runScenario(scenario)}
                className="px-gutter-md py-gutter-xs rounded-full bg-surface-container-high/20 text-surface-container-lowest hover:bg-surface-container-high/30 font-label text-label-sm disabled:opacity-50"
              >
                {scenario.name}
              </button>
            ))}
          {!isStudio && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={verifyTwo}
                className="px-gutter-md py-gutter-xs rounded-full bg-surface-container-high/20 text-surface-container-lowest hover:bg-surface-container-high/30 font-label text-label-sm disabled:opacity-50"
              >
                Verify +2 Members
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={applyHostCap}
                className="px-gutter-md py-gutter-xs rounded-full bg-surface-container-high/20 text-surface-container-lowest hover:bg-surface-container-high/30 font-label text-label-sm disabled:opacity-50"
              >
                Host covers first ₹1,000
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={resetRoom}
                className="px-gutter-md py-gutter-xs rounded-full bg-surface-container-high/20 text-surface-container-lowest hover:bg-surface-container-high/30 font-label text-label-sm disabled:opacity-50"
              >
                Reset Room
              </button>
              <button
                type="button"
                onClick={() => router.push(next.href)}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm"
              >
                <span>{next.label}</span>
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </>
          )}
        </div>
      </div>
      {status && (
        <div className="max-w-[1360px] mx-auto px-gutter-xl pb-gutter-xs">
          <span className="font-mono text-mono-sm text-tertiary-container">{status}</span>
        </div>
      )}
    </div>
  );
}

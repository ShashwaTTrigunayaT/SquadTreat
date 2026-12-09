import { CAMPUS_CONFIG, gateCloseMinutes, hostelCutoffMinutes } from "@/lib/campus-config";

export interface CurfewGuardInput {
  scheduledTime: string; // ISO or "HH:MM"
  hostelCount: number;
  dineoutPerHeadInr: number;
  deliveryPerHeadInr: number;
}

export interface CurfewGuardResult {
  fires: boolean;
  badge: string | null;
  reason: string;
}

function parseMinutes(time: string): number {
  const m = time.match(/(\d{1,2}):(\d{2})/);
  if (!m) return 0;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function evaluateCurfewGuard(input: CurfewGuardInput): CurfewGuardResult {
  const mins = parseMinutes(input.scheduledTime);
  const gate = gateCloseMinutes();
  const cutoff = hostelCutoffMinutes();

  // Rule fires only when a hostel drop is needed and the slot is late enough.
  if (input.hostelCount <= 0) {
    return { fires: false, badge: null, reason: "no hostel drop requested" };
  }
  if (mins < cutoff) {
    return { fires: false, badge: null, reason: "before hostel delivery cutoff" };
  }
  if (mins >= gate) {
    return { fires: false, badge: null, reason: "after gate close; no dine-out" };
  }
  const savings = Math.max(0, input.deliveryPerHeadInr - input.dineoutPerHeadInr);
  const badge = `Dineout saves ₹${savings}/head vs delivery · hostel drop before ${CAMPUS_CONFIG.gateCloseHour}:${String(
    CAMPUS_CONFIG.gateCloseMinute
  ).padStart(2, "0")} gate`;
  return { fires: true, badge, reason: "curfew hybrid applies" };
}
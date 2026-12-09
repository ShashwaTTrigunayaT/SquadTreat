import type { TreatRoom } from "@/types/squadtreat";
import { buildOptions } from "@/lib/solvers/rewards-engine";

export interface CopilotResult {
  changed: string;
  room: TreatRoom;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function applyCopilotMessage(
  room: TreatRoom,
  message: string
): { briefPatch: Partial<TreatRoom["brief"]>; memberDelta: number; vegDelta: number; addDessert: boolean; capValue?: number } {
  const lower = message.toLowerCase();
  const patch: Partial<TreatRoom["brief"]> = {};
  let memberDelta = 0;
  let vegDelta = 0;
  let addDessert = false;
  let capValue: number | undefined;

  // +2 veg friends
  if (/\+?\s*2\s*veg|two\s*veg|add\s*2\s*veg/i.test(lower)) {
    memberDelta = 2;
    vegDelta = 2;
  } else {
    const m = lower.match(/add\s*(\d+)\s*veg/i);
    if (m) {
      const n = Number(m[1]);
      memberDelta = n;
      vegDelta = n;
    }
  }

  // cap at Rs N/head
  const capMatch = lower.match(/cap\s*(?:at)?\s*(?:rs\.?\s*)?(\d{2,4})/i);
  if (capMatch) {
    capValue = clamp(Number(capMatch[1]), 150, 1000);
    patch.maxPerHeadInr = capValue;
  }

  // add dessert
  if (/dessert|sweet|meetha/i.test(lower)) {
    addDessert = true;
  }

  return { briefPatch: patch, memberDelta, vegDelta, addDessert, capValue };
}

export function mutateRoomWithCopilot(room: TreatRoom, message: string): CopilotResult {
  const { briefPatch, memberDelta, vegDelta, addDessert, capValue } = applyCopilotMessage(
    room,
    message
  );

  const draft = structuredClone(room);
  Object.assign(draft.brief, briefPatch);

  if (memberDelta > 0) {
    draft.brief.totalGuests = clamp(draft.brief.totalGuests + memberDelta, 2, 16);
    draft.brief.vegCount = clamp(draft.brief.vegCount + vegDelta, 0, draft.brief.totalGuests);
    draft.brief.nonVegCount = draft.brief.totalGuests - draft.brief.vegCount;
    // Add squad members
    for (let i = 0; i < memberDelta; i++) {
      draft.members.push({
        id: `member_copilot_${Date.now()}_${i}`,
        name: "Squadie",
        avatar: "🦊",
        diet: "VEG",
        isStudentRewardsVerified: false,
        isHost: false,
        joinedAt: new Date().toISOString(),
      });
    }
  }

  if (addDessert) {
    // Mark in rawPrompt vibe
    draft.brief.vibe = (draft.brief.vibe ? draft.brief.vibe + ", " : "") + "dessert";
  }

  draft.options = buildOptions({
    brief: draft.brief,
    members: draft.members,
    engine: draft.engine,
  });
  draft.version = room.version + 1;
  draft.updatedAt = new Date().toISOString();

  const changes: string[] = [];
  if (memberDelta > 0) changes.push(`+${memberDelta} veg friends`);
  if (capValue !== undefined) changes.push(`cap ₹${capValue}/head`);
  if (addDessert) changes.push("added dessert");
  const changed = changes.length > 0 ? changes.join(", ") : "no change";

  return { changed, room: draft };
}
import { z } from "zod";
import type {
  Occasion,
  PaymentSplitMode,
  TreatBrief,
} from "@/types/squadtreat";
import { clamp } from "@/lib/format";

export type TreatDraft = Omit<TreatBrief, "id">;

export interface TreatControls {
  totalGuests?: number;
  vegCount?: number;
  nonVegCount?: number;
  maxPerHeadInr?: number;
  campusAnchor?: string;
  splitMode?: PaymentSplitMode;
  hostCapInr?: number;
  hostelCount?: number;
}

const draftSchema = z.object({
  occasion: z.enum(["Birthday", "Placement", "Farewell", "Exam-End"]),
  totalGuests: z.number().int().min(2).max(16),
  vegCount: z.number().int().min(0).max(16),
  nonVegCount: z.number().int().min(0).max(16),
  maxPerHeadInr: z.number().min(150).max(1000),
  campusAnchor: z.string().min(1),
  scheduledTime: z.string().min(1),
  splitMode: z.enum(["DUTCH", "HOST_CAPPED"]),
  hostCapInr: z.number().min(0).optional(),
  hostelCount: z.number().int().min(0).max(16).optional(),
  vibe: z.string().optional(),
  rawPrompt: z.string().optional(),
});

function detectOccasion(prompt: string): Occasion {
  if (/placement|internship|job offer|first job/i.test(prompt)) return "Placement";
  if (/birthday|bday|born day/i.test(prompt)) return "Birthday";
  if (/farewell|goodbye|send[\s-]?off/i.test(prompt)) return "Farewell";
  if (/exam|semester|end of sem|minor|major/i.test(prompt)) return "Exam-End";
  return "Birthday";
}

function detectGuests(prompt: string): number | undefined {
  const patterns = [
    /(\d{1,2})\s*(?:people|friends|guests|folks|pax|students)\b/i,
    /(?:for|group of|party of)\s*(\d{1,2})\b/i,
    /(?:we are|squad of)\s*(\d{1,2})\b/i,
  ];
  for (const pattern of patterns) {
    const match = prompt.match(pattern);
    if (match) {
      const value = Number(match[1]);
      if (Number.isFinite(value)) return value;
    }
  }
  return undefined;
}

function detectCount(prompt: string, diet: "VEG" | "NON_VEG"): number | undefined {
  const pattern =
    diet === "VEG"
      ? /(\d{1,2})\s*(?:veg(?:etarian)?s?|v)\b/i
      : /(\d{1,2})\s*(?:non[\s-]?veg(?:etarian)?s?|nv)\b/i;
  const match = prompt.match(pattern);
  if (!match) return undefined;
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : undefined;
}

function detectBudget(prompt: string): number | undefined {
  const patterns = [
    /(?:max|maximum|budget(?: of)?|under|upto|up to)\s*(?:₹|rs\.?|inr)?\s*(\d{2,5})/i,
    /(?:₹|rs\.?|inr)\s*(\d{2,5})\s*(?:\/\s*head|per\s*head|each)/i,
    /(\d{2,5})\s*(?:\/\s*head|per\s*head)/i,
  ];
  for (const pattern of patterns) {
    const match = prompt.match(pattern);
    if (match) {
      const value = Number(match[1]);
      if (Number.isFinite(value)) return value;
    }
  }
  return undefined;
}

function detectAnchor(prompt: string): string {
  if (/samta\s*colony|pg\s*lane/i.test(prompt)) return "Samta Colony PG Lane";
  if (/kota\s*chowk|\bkota\b/i.test(prompt)) return "Kota Chowk";
  if (/civil\s*lines/i.test(prompt)) return "Civil Lines";
  if (/telibandha/i.test(prompt)) return "Telibandha";
  if (/pandri/i.test(prompt)) return "Pandri";
  if (/ge\s*road/i.test(prompt)) return "GE Road";
  return "NIT Raipur Gate 1";
}

function detectVibe(prompt: string): string {
  const keywords = [
    "biryani",
    "north indian",
    "mughlai",
    "chinese",
    "south indian",
    "continental",
    "buffet",
    "bbq",
    "multi-cuisine",
    "pizza",
    "pasta",
  ];
  const lower = prompt.toLowerCase();
  const hits = keywords.filter((keyword) => lower.includes(keyword));
  if (hits.length === 0) return "North Indian";
  return hits
    .slice(0, 3)
    .map((hit) => hit.replace(/\b\w/g, (char) => char.toUpperCase()))
    .join(" · ");
}

function detectTime(prompt: string): { hour: number; minute: number } {
  const match = prompt.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (!match) return { hour: 20, minute: 0 };
  let hour = Number(match[1]);
  const minute = Number(match[2] ?? "0");
  const meridiem = match[3].toLowerCase();
  if (meridiem === "pm" && hour < 12) hour += 12;
  if (meridiem === "am" && hour === 12) hour = 0;
  return {
    hour: clamp(hour, 0, 23),
    minute: clamp(minute, 0, 59),
  };
}

function todayInIstIso(hour: number, minute: number): string {
  const datePart = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  return `${datePart}T${hh}:${mm}:00+05:30`;
}

/**
 * Deterministic structured-output parser: turns a messy human treat prompt
 * into the same TreatBrief shape an LLM structured-output call would produce.
 */
export function parseTreatPrompt(
  rawPrompt: string,
  controls?: TreatControls
): TreatDraft {
  const prompt = rawPrompt.trim();
  const parsedVeg = detectCount(prompt, "VEG");
  const parsedNonVeg = detectCount(prompt, "NON_VEG");

  let totalGuests = controls?.totalGuests ?? detectGuests(prompt) ?? 6;
  if (
    controls?.totalGuests === undefined &&
    parsedVeg !== undefined &&
    parsedNonVeg !== undefined
  ) {
    totalGuests = Math.max(totalGuests, parsedVeg + parsedNonVeg);
  }
  totalGuests = clamp(Math.round(totalGuests), 2, 16);

  let vegCount: number;
  let nonVegCount: number;

  if (parsedVeg === undefined && parsedNonVeg === undefined) {
    vegCount = Math.round(totalGuests * 0.6);
    nonVegCount = totalGuests - vegCount;
  } else {
    vegCount = parsedVeg ?? 0;
    nonVegCount = parsedNonVeg ?? 0;
    if (parsedVeg === undefined) vegCount = Math.max(0, totalGuests - nonVegCount);
    if (parsedNonVeg === undefined) {
      nonVegCount = Math.max(0, totalGuests - vegCount);
    }
    if (vegCount + nonVegCount !== totalGuests) {
      nonVegCount = Math.max(0, totalGuests - vegCount);
      vegCount = totalGuests - nonVegCount;
    }
  }

  if (controls?.totalGuests !== undefined) {
    totalGuests = clamp(Math.round(controls.totalGuests), 2, 16);
    vegCount = clamp(vegCount, 0, totalGuests);
    nonVegCount = totalGuests - vegCount;
  }

  if (controls?.vegCount !== undefined) {
    vegCount = clamp(Math.round(controls.vegCount), 0, totalGuests);
    nonVegCount = totalGuests - vegCount;
  } else if (controls?.nonVegCount !== undefined) {
    nonVegCount = clamp(Math.round(controls.nonVegCount), 0, totalGuests);
    vegCount = totalGuests - nonVegCount;
  }

  const hostCapped =
    /host\s+(?:treats|pays|covers|treat|is paying)|host\s+cap|host\s+treat/i.test(
      prompt
    );
  const splitMode: PaymentSplitMode =
    controls?.splitMode ?? (hostCapped ? "HOST_CAPPED" : "DUTCH");

  const capMatch = prompt.match(
    /(?:host[^\d]{0,24}|cap(?:ped)?(?:\s*at)?[^\d]{0,12})(\d{3,5})/i
  );
  const parsedCap = capMatch ? Number(capMatch[1]) : undefined;
  const budget = clamp(
    Math.round(controls?.maxPerHeadInr ?? detectBudget(prompt) ?? 350),
    150,
    1000
  );
  const parsedTime = detectTime(prompt);

  const draft = {
    occasion: detectOccasion(prompt),
    totalGuests,
    vegCount,
    nonVegCount,
    maxPerHeadInr: budget,
    campusAnchor: controls?.campusAnchor ?? detectAnchor(prompt),
    scheduledTime: todayInIstIso(parsedTime.hour, parsedTime.minute),
    splitMode,
    hostCapInr:
      splitMode === "HOST_CAPPED"
        ? Math.round(controls?.hostCapInr ?? parsedCap ?? 2000)
        : undefined,
    vibe: detectVibe(prompt),
    rawPrompt: prompt,
    hostelCount: controls?.hostelCount,
  };

  return draftSchema.parse(draft);
}

const GEMINI_MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];

function geminiApiKey(): string | undefined {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key && key.length > 0 ? key : undefined;
}

function buildGeminiPrompt(prompt: string, controls?: TreatControls): string {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const anchors = [
    "NIT Raipur Gate 1",
    "Samta Colony PG Lane",
    "Kota Chowk",
    "Civil Lines",
    "Telibandha",
    "Pandri",
  ];
  return [
    "You are a structured-output extractor for a campus treat planner.",
    `Today's date in IST is ${today}.`,
    "Extract the treat constraints from the user prompt into JSON.",
    "Rules:",
    "- occasion: one of Birthday, Placement, Farewell, Exam-End.",
    "- totalGuests: integer 2..16.",
    "- vegCount/nonVegCount: integers 0..16 summing to totalGuests.",
    "- maxPerHeadInr: number 150..1000 (default 350 if missing).",
    "- campusAnchor: one of: " + anchors.join(", ") + " (default NIT Raipur Gate 1).",
    "- scheduledTime: ISO string with +05:30 offset for today, using the time in the prompt (default 20:00).",
    "- splitMode: DUTCH or HOST_CAPPED (HOST_CAPPED if host treats/pays/covers).",
    "- hostCapInr: number if HOST_CAPPED (default 2000).",
    "- vibe: short comma-separated cuisine/vibe keywords (default North Indian).",
    "- rawPrompt: the original prompt.",
    "Controls override prompt when provided: " + JSON.stringify(controls ?? {}),
    "User prompt: " + JSON.stringify(prompt),
  ].join("\n");
}

const geminiResponseSchema = {
  type: "object",
  properties: {
    occasion: {
      type: "string",
      enum: ["Birthday", "Placement", "Farewell", "Exam-End"],
    },
    totalGuests: { type: "integer" },
    vegCount: { type: "integer" },
    nonVegCount: { type: "integer" },
    maxPerHeadInr: { type: "number" },
    campusAnchor: { type: "string" },
    scheduledTime: { type: "string" },
    splitMode: { type: "string", enum: ["DUTCH", "HOST_CAPPED"] },
    hostCapInr: { type: "number" },
    hostelCount: { type: "integer" },
    vibe: { type: "string" },
    rawPrompt: { type: "string" },
  },
  required: [
    "occasion",
    "totalGuests",
    "vegCount",
    "nonVegCount",
    "maxPerHeadInr",
    "campusAnchor",
    "scheduledTime",
    "splitMode",
  ],
};

export async function parseTreatPromptAsync(
  rawPrompt: string,
  controls?: TreatControls
): Promise<TreatDraft> {
  const key = geminiApiKey();
  if (!key) {
    return parseTreatPrompt(rawPrompt, controls);
  }

  const prompt = rawPrompt.trim();
  let lastError: unknown;
  for (const model of GEMINI_MODELS) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
          key
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: buildGeminiPrompt(prompt, controls) }] }],
            generationConfig: {
              responseMimeType: "application/json",
              responseSchema: geminiResponseSchema,
              temperature: 0.2,
            },
          }),
        }
      );

      if (!response.ok) {
        throw new Error(`Gemini HTTP ${response.status} (${model})`);
      }

      const payload = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = payload.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error(`Gemini returned no text (${model})`);

      const parsed = JSON.parse(text) as Record<string, unknown>;
      const merged: Record<string, unknown> = { ...parsed, rawPrompt: prompt };
      if (controls?.totalGuests !== undefined)
        merged.totalGuests = controls.totalGuests;
      if (controls?.vegCount !== undefined) merged.vegCount = controls.vegCount;
      if (controls?.nonVegCount !== undefined)
        merged.nonVegCount = controls.nonVegCount;
      if (controls?.maxPerHeadInr !== undefined)
        merged.maxPerHeadInr = controls.maxPerHeadInr;
      if (controls?.campusAnchor !== undefined)
        merged.campusAnchor = controls.campusAnchor;
      if (controls?.splitMode !== undefined) merged.splitMode = controls.splitMode;
      if (controls?.hostCapInr !== undefined)
        merged.hostCapInr = controls.hostCapInr;
      if (controls?.hostelCount !== undefined)
        merged.hostelCount = controls.hostelCount;

      const total = clamp(Math.round(Number(merged.totalGuests)), 2, 16);
      merged.totalGuests = total;
      merged.vegCount = clamp(Math.round(Number(merged.vegCount)), 0, total);
      merged.nonVegCount = total - Number(merged.vegCount);
      merged.maxPerHeadInr = clamp(
        Math.round(Number(merged.maxPerHeadInr)),
        150,
        1000
      );

      return draftSchema.parse(merged);
    } catch (error) {
      lastError = error;
      console.warn(
        `[intent-parser] Gemini model ${model} failed:`,
        error instanceof Error ? error.message : error
      );
    }
  }

  console.warn(
    "[intent-parser] All Gemini models failed, falling back to deterministic parser:",
    lastError instanceof Error ? lastError.message : lastError
  );
  return parseTreatPrompt(rawPrompt, controls);
}

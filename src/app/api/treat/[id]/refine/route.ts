import { NextResponse } from "next/server";
import { getRoom, mutateRoom } from "@/lib/store/squad-store";
import { mutateRoomWithCopilot } from "@/lib/parser/copilot-mutator";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function tryGemini(message: string): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  const models = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
  for (const model of models) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
          key
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text:
                      "Extract the user's treat change request into a short instruction. " +
                      "Return only one of: '+2 veg friends', 'cap at Rs N/head', 'add dessert', or a short paraphrase. " +
                      "User: " +
                      JSON.stringify(message),
                  },
                ],
              },
            ],
            generationConfig: { temperature: 0.1, maxOutputTokens: 40 },
          }),
        }
      );
      clearTimeout(timeout);
      if (!res.ok) continue;
      const payload = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = payload.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) return text.trim();
    } catch {
      // fall back to deterministic
    }
  }
  return null;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = (await request.json().catch(() => ({}))) as { message?: unknown };
  const message = typeof body.message === "string" ? body.message.slice(0, 200) : "";
  if (!message.trim()) {
    return NextResponse.json({ error: "message required" }, { status: 400 });
  }

  const room = await getRoom(id);
  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  // Gemini optional, 4s timeout, falls back to deterministic.
  const geminiHint = await tryGemini(message);
  const effectiveMessage = geminiHint || message;

  const result = mutateRoomWithCopilot(room, effectiveMessage);

  const updated = await mutateRoom(id, (draft) => {
    Object.assign(draft, result.room);
    draft.id = id; // preserve id
  });

  return NextResponse.json({
    room: updated ?? result.room,
    changed: result.changed,
    source: geminiHint ? "gemini+deterministic" : "deterministic",
  });
}
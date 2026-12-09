# SquadTreat - Extended Spec v2 (prototype only)

Replaces `extented.md`. Same four upgrades, new order, with fixes. Read the Ground Rules before building anything.

## 0. Ground rules (apply to every task)

1. `USE_REPLAY_VAULT=true` stays the default. Replay mode must keep working after every task. Run `npm run typecheck` and `npm run build` after each one.
2. Never call `place_food_order` or any paid `confirm_order`, in any mode.
3. NEW booking guard: live Dineout `book_table` only runs when `ALLOW_LIVE_BOOKING=true` is set in `.env.local` (default `false`) AND the host confirms in a modal that says "This creates a real reservation". In every other case, `/execute` returns the replay booking. This prevents another accidental real reservation.
4. No invented data on screen:
   - Replay mode shows the latencies recorded in `.mcp-replay-vault.json`. If a call has no recorded latency, show "n/a". Do not generate random jitter.
   - Every mode pill says what it is: `REPLAY (recorded snapshot)` or `LIVE (OAuth)`.
   - Squad verification is simulated. Label it "Demo: simulated verification" wherever it appears.
   - Synthesised dishes (Dineout live mode) carry an "illustrative menu" tag.
   - Savings and badge amounts are computed from option prices. No hardcoded rupee values in badge text.
5. Tool names come from one constant map, `src/lib/mcp/tool-names.ts`, filled from the real live probe (Food: 20 tools, Dineout: 11). Do not type tool names inline anywhere else.
6. Campus facts (gate times, hostel names, localities) live in one file, `src/lib/campus-config.ts`, so they can be corrected in one place once your teammates' survey is in. Mark every value there as `// TO VERIFY` until confirmed.
7. Keep the repo private. Run only on `http://localhost:3000`.

## 1. Build order and time budget

| Order | Task | Est. time | Why this order |
|---|---|---|---|
| 0 | Multi-page restructure | 4-5 h | HUD, Director bar and mode pill live in the shared layout, so do this first |
| A | MCP X-Ray HUD | 3-4 h | Cheapest, and it proves Swiggy MCP usage, which is scored |
| B | Curfew Drop hybrid | 6-8 h | The differentiating idea; needs campus-config |
| C | Demo Director bar | 2-3 h | Makes recording a clean take easy |
| D | Treat Copilot (optional) | 5-6 h | Only if A-C are solid. Free-text can be flaky on camera |

Code freeze: end of 14 Dec. After that, only bug fixes.

## 1a. Task 0 - Multi-page restructure (do this first)

Goal: turn the single page into a small multi-page Next.js 15 App Router site. Keep every existing API route, solver and the replay vault unchanged. Only the UI is split into routes.

Pages

| Route | Purpose |
|---|---|
| `/` | Landing page: the one-line pitch, a 3-step "how it works", preset scenario buttons, a "Start a treat" button |
| `/studio` | Treat Studio: prompt box, headcount, veg split, budget, campus anchor, payment mode (and `hostelCount` after Task B) |
| `/treat/[id]` | Battle board: the 3 option cards, unlock meter, copy-room-link |
| `/treat/[id]/vote` | Squad room: members join, set diet, verify, vote |
| `/treat/[id]/confirm` | Execute, booking or cart confirmation, fair-split receipt with UPI QR |
| `/rewards` | Student Rewards explainer: how the unlock tiers work, labelled as a proposed incentive with simulated verification |
| `/partner` | Restaurant partner view built from replay data: group bookings arriving in off-peak slots (mock, labelled as such) |

Shared layout (`src/app/layout.tsx`)
- Top navbar: logo, Studio, Rewards, Partner, and a step indicator (Studio, Battle, Squad, Confirm) shown on `/treat/[id]/*` pages.
- Mount here, once: the mode pill (`REPLAY` or `LIVE`), the X-Ray HUD (Task A) and the Demo Director bar (Task C), so they persist across page changes.

State rules
- The room id in the URL is the only thing pages share. Each page loads the room from `GET /api/treat/[id]` (add this route if it does not exist) and subscribes to the SSE stream for live updates.
- Keep `squad-store.ts` as a `globalThis` singleton, backed by a JSON file. Without this, Next.js dev hot-reloads can create a second copy of the store and rooms vanish between routes.
- Navigating with `router.push` after generate, vote and execute. A direct URL visit to any `/treat/[id]` page must work after a browser refresh.

Acceptance
- [ ] Every route above loads on its own URL and survives a refresh.
- [ ] Studio to Battle to Squad to Confirm works end to end in replay mode with the same numbers as before (for example 6/8 verified moves Rs 294 to Rs 276).
- [ ] The navbar and mode pill appear on every page; the layout contains no per-page duplicates.
- [ ] Opening `/treat/[id]/vote` in a second window shows live changes from the first (SSE still works).
- [ ] `/partner` and `/rewards` render with no live MCP calls (static or replay data only).
- [ ] The video demo path needs no more than one click between screens (the Demo Director bar should be able to jump to the next step, see Task C).

Prompt for the agent
> Read Section 0 and Task 0 of squadtreat_extended_v2.md. Restructure the existing single-page UI into the routes listed in Task 0 using the Next.js 15 App Router. Do not change API routes, solvers or the replay vault. Move shared chrome into src/app/layout.tsx. Make squad-store a globalThis singleton with JSON persistence and add GET /api/treat/[id] if missing. Reuse existing components. Run typecheck and build, then walk the full flow in replay mode and confirm the numbers match the single-page version.

## 2. Task A - MCP X-Ray HUD

Scope
- Wrap `callMcpTool` to record a `McpToolTrace` per call (provider, tool, durationMs, mode, argsSummary, responsePreview, status).
- Attach traces and a `ParallelRaceSummary` to the room. Truncate arrays in `responsePreview` to the first 3 items plus `totalCount`.
- `McpXrayHud.tsx`: collapsed pill plus an expandable drawer with two swimlane bars (Food orange `#FC8019`, Dineout purple `#5D3FD3`), clickable tool pills that open a request/response JSON viewer, and the mode pill from rule 4.

Acceptance
- [ ] Generating a treat in replay mode shows at least 6 traces across both providers.
- [ ] Latencies match the vault values (or "n/a").
- [ ] Clicking a tool pill shows args and response.
- [ ] Pill text reads `REPLAY (recorded snapshot)` in replay mode.
- [ ] SSE payload stays under 15 KB.

Prompt for the agent
> Read Section 0 and Task A of squadtreat_extended_v2.md. Add McpToolTrace and ParallelRaceSummary to src/types/squadtreat.ts. Instrument callMcpTool in src/lib/mcp/client-manager.ts to record one trace per call, using recorded latencies in replay mode and never random jitter. Attach traces to the generated room in squad-store.ts, and build src/components/McpXrayHud.tsx as specified. Create src/lib/mcp/tool-names.ts and replace inline tool-name strings with it. Keep replay mode default. Run typecheck and build.

## 3. Task B - Curfew Drop hybrid

Scope
- Add `hostelCount` (guests who can only get a delivery drop) to `TreatBrief`, with an input on Screen 1 and the Demo Director presets.
- New archetype `HYBRID_CURFEW_SPLIT`, generated when `hostelCount > 0` and `totalGuests >= 4`: `totalGuests - hostelCount` go to the best Dineout slot, `hostelCount` go to a Food delivery bundle for the campus drop address.
- Both sub-orders count toward one squad-verification threshold and produce one combined fair-split table (member, channel, diet, amount).
- `curfew-guard.ts` reads values from `campus-config.ts` (gate time, evening cutoff). It returns a badge only when the rule fires, and the badge text includes computed values, for example `Dineout saves Rs {computed}/head vs delivery`.

Acceptance
- [ ] With `hostelCount = 0`, the third card does not appear.
- [ ] With `hostelCount = 2` of 8, the hybrid card shows two channels and one combined per-head table that sums to the card total.
- [ ] Verifying members raises the shared unlock meter once, across both channels.
- [ ] Veg members never pay for non-veg dishes in either channel.
- [ ] Changing the gate time in `campus-config.ts` changes when the curfew badge appears.

Prompt for the agent
> Read Section 0 and Task B of squadtreat_extended_v2.md. Add hostelCount to TreatBrief and the Screen 1 form. Create src/lib/campus-config.ts (all values marked TO VERIFY) and src/lib/solvers/curfew-guard.ts. Add the HYBRID_CURFEW_SPLIT option in rewards-engine.ts and extend fair-split.ts to produce one combined table across Dineout and delivery members. Badge amounts must be computed from option prices. Add unit tests for the split math (totals reconcile to the cent, veg members pay no non-veg cost).

## 4. Task C - Demo Director bar

Scope
- Hidden by default. Shown with `?demo=1` or `Ctrl+Shift+D`.
- Preset buttons for three campus scenarios (names and times come from `campus-config.ts`).
- "Verify +2 members" calls the real verify endpoint for the next two unverified avatars, labelled "Demo: simulated verification".
- "Host covers first Rs 1,000" toggle that sets `hostCapInr` and recalculates the split.
- "Reset room" button that restores the replay state in one click.

Acceptance
- [ ] A full demo run (preset, verify, host cap, execute) works with no second browser tab.
- [ ] Reset returns to the same starting numbers every time.
- [ ] The bar does not appear without `?demo=1` or the shortcut.
- [ ] "Next step" button jumps between Studio, Battle, Squad and Confirm, so recording needs no manual navigation.
- [ ] The bar is mounted in the root layout and keeps its state when the page changes.

Prompt for the agent
> Read Section 0 and Task C of squadtreat_extended_v2.md. Build src/components/DemoDirectorBar.tsx wired to the existing generate, verify and execute routes. Add the Reset control. Label simulated verification on screen.

## 5. Task D - Treat Copilot (optional)

Scope
- `POST /api/treat/[id]/refine` with `{ message }`. The deterministic keyword/regex parser is the primary path and handles the three quick-tap chips (`+2 veg friends`, `cap at Rs N/head`, `add dessert`). Gemini is optional, with a 4-second timeout, falling back to the deterministic parser on any error.
- Changes reuse menu items already cached in the room (no new MCP calls), then re-run rewards-engine and fair-split and broadcast over SSE.

Acceptance
- [ ] Each chip works with no `GEMINI_API_KEY` set.
- [ ] With the key set and the network cut, the request falls back within 4 seconds and still applies the change.
- [ ] The inline status pill states what changed.

Prompt for the agent
> Read Section 0 and Task D of squadtreat_extended_v2.md. Build src/lib/parser/copilot-mutator.ts (deterministic first, Gemini optional with a 4 s timeout and fallback), the refine route, and TreatCopilotBar.tsx with the three chips.

## 6. Pre-recording checklist (after code freeze)

- [ ] `npm run build` and `npm run typecheck` pass; no console errors.
- [ ] Fresh browser profile, 1920x1080, zoom 100%, notifications off.
- [ ] `.env.local` shows `USE_REPLAY_VAULT=true` and `ALLOW_LIVE_BOOKING=false`.
- [ ] `.mcp-tokens.json` and `.env.local` are not visible in the screen recording (close the editor and terminal tabs showing them).
- [ ] Reset room, then do a full rehearsal at least twice, timed.
- [ ] Say on camera: replay data is a recorded snapshot of real Raipur MCP responses, verification is simulated, and the Student Rewards squad bonus is a proposed incentive.

## 7. Video flow (about 2.5-3 min)

1. 0:00-0:25 Problem (your teammates' survey headline), pick a preset.
2. 0:25-1:05 X-Ray HUD: both MCP servers in parallel, open one payload, show the three cards.
3. 1:05-1:50 Curfew hybrid card: dine-out group plus hostel drop, one combined split. Verify +2 and watch prices drop.
4. 1:50-2:30 Host-cap toggle, execute (replay booking), fair-split receipt.
5. 2:30-3:00 Close with the pilot idea and what Swiggy gains. Your teammates supply the figures.

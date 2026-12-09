# SquadTreat — Remaining / Intended Work (tomorrow)

**Rule (safety):** Never call `place_food_order` or any paid `confirm_order`. Keep `ALLOW_LIVE_BOOKING=false`. Accidental Dineout booking `255627600178970` must be cancelled manually in the Swiggy/Dineout app (no MCP cancel tool).

## 1) Core flow (wired)
| Item | Status | Notes |
|---|---|---|
| Generate room (`/api/treat/generate`) | YES (done) | Prompt + controls → 4 options (DINEOUT_VALUE/VIBE, HOSTEL_FEAST, HYBRID_CURFEW_SPLIT). |
| Battle Board vote | YES (done) | Host vote via `/api/treat/[id]/vote`. |
| Squad Room join/roster/tally/SSE | YES (done) | `useRoom` + `/api/treat/[id]/stream`. |
| Member edits (name/avatar/diet/clear vote/verify) | YES (done) | API supports; UI wired post-join. |
| Host cap / split mode controls | YES (done) | `hostCapInr`, `splitMode` update via vote route. |
| Execute + fair-split receipt + UPI QR | PARTIAL (done, button disabled) | Fair split + QR shown; execute button disabled (live MCP, safe mode). Payment confirmation simulated. |
| Copilot refine | YES (done) | `TreatCopilotBar` on Battle, Squad, Confirm (`/api/treat/[id]/refine`). |
| Demo Director (verify+2, host cap, reset, next step) | YES (done) | On `/treat/*`. |
| Demo Director scenario presets | YES (done) | On `/studio`; uses `CAMPUS_CONFIG.demoScenarios`. |
| OAuth start links (Food/Dineout) | YES (done) | Footer links to `/api/mcp/auth?provider=...`; tokens exist. |

## 2) Wiring / environment (do tomorrow)
| Item | Intended | Notes |
|---|---|---|
| Run on live Swiggy MCP (`USE_REPLAY_VAULT=false`) | YES (done) | Flipped on; MCP live; execute button disabled for safety. Rate-limit risk remains (429 seen earlier). |
| Keep replay vault as fallback (`USE_REPLAY_VAULT=true`) | NO (currently off) | Switched to live per request; flip back to true for deterministic demo. |
| Real Dineout booking (`book_table` live) | NO (blocked) | Only allowed if `ALLOW_LIVE_BOOKING=true` AND host confirms; currently false. Do NOT enable unless explicitly decided; no cancel tool. |
| `place_food_order` / paid `confirm_order` | NO (never) | Never call. Cart build only. |
| DB for room persistence (replace in-memory store) | YES (done) | Mongo Atlas, separate `squadtreat` DB; verified survives restart. |
| Deploy / public URL | NO (for now) | Repo private; no public deploy/screenshots without Swiggy approval. |

## 3) Mock / static data — can be wired
| Item | Where | Intended to wire? | How |
|---|---|---|---|
| Landing sample card (DT-1001, ₹294→₹276, 6/8) | `SquadTreatLanding.tsx` | YES (done) | Now pulls latest room from Mongo (prices/verified/room id); falls back to static. |
| Rewards tier progress (6/8, squad initials) | `rewards/page.tsx` | YES (done) | Verified/total from latest Mongo room; active tier now derived from verified count. |
| Partner KPIs / slot grid / bookings | `partner/page.tsx` | PARTIAL (done) | KPIs from Mongo; slots fetched once from Dineout MCP then cached in Mongo (`partner_snapshots`, 6h) and reused (no refetch on refresh unless forced); bookings from stored executed rooms (none while live booking disabled) with mock fallback. |
| Menu restaurant cards | `menu/page.tsx` | YES (done) | Now fetches from Food MCP (`get_addresses` + `search_restaurants`) with fallback to replay data on 429/error. |
| Offers | `offers/page.tsx` | YES (done) | Wired to `fetch_food_coupons` (live). |
| Campus anchors/scenarios/facts seeded from survey | `campus-config.ts` | YES | Use collected survey data (pending). |
| Demo scenario prompts/chips from survey insights | `LandingLauncher`, `TreatStudio`, config | YES | After survey data arrives. |
| Booking ref becomes real on live booking | execute route | YES (only if live booking ever enabled) | Real id comes from MCP response; currently demo/ref. |
| Orders (live) / Reviews (removed) | `orders/page.tsx` | YES (done) | Orders: live food orders + Mongo rooms. Reviews removed (no MCP tool). |

## 4) Mock / static — will remain mock (blocked or by design)
| Item | Where | Wire? | Reason |
|---|---|---|---|
| Student Rewards 1-tap verification | Squad Room / vote API | NO | No Swiggy Student Rewards verification API; simulated. |
| UPI payment confirmation ("I’ve paid") | Confirm panel | NO | No payment gateway; QR is real, confirmation simulated. |
| Avatar emoji set | `SquadRoom.tsx` | NO | UI constant. |
| Payment-mode options | `TreatStudio.tsx` | NO | UI constant. |
| About page marketing copy | `about/page.tsx` | NO | Static content. |
| Reviews/Orders without backend | `reviews/orders` pages | NO (until DB) | No user/order backend. |
| Replay vault recorded responses | `replay-vault.ts` / `replay-data.ts` | NO (keep as fallback) | Deterministic demo; live path exists separately. |

## 5) Pages / UI polish (tomorrow)
| Item | Intended | Notes |
|---|---|---|
| Browser visual QA (all 7+ pages) | YES | Check hero over `screen.jpeg`, card bands, tables, QR panel, responsive. |
| Stitch-template fidelity for extra pages (menu/offers/reviews/orders/about) | YES | Replaced with Stitch (3) templates; verify visually. |
| Interactive click-through: preset → generate → vote → join/verify → execute → receipt | YES (partial) | Step labels in header now clickable links for flow navigation; copilot Apply now refreshes room. |
| Copilot apply/result UX | YES (done) | `TreatCopilotBar` calls `router.refresh()` after refine so room/options update. |
| Demo Director visibility rule (`?demo=1` / Ctrl+Shift+D) | YES (done) | Hidden by default; `?demo=1` or Ctrl+Shift+D toggles (persisted). |
| Nav active states / mobile layout | PARTIAL (done) | Primary nav active state + clickable treat-flow step links; mobile pass not visually verified. |

## 6) Data you are collecting (pending)
| Item | Intended | Notes |
|---|---|---|
| Survey CSV/summary (NIT Raipur group treats) | YES | You will share when complete. |
| Turn survey into config + insight summary + chart-ready aggregates | YES | Seed `campus-config` / landing / demo copy with real medians. |
| Optional: small “live stats” block on landing | YES (optional) | Only if you want it shown in demo. |

## 7) Known operational notes
- Dev server: `npm run dev` on `http://localhost:3000` (background). If it stops, restart: kill port 3000 → `rm -rf .next` → `npm run dev`. (OneDrive `.next` readlink EINVAL workaround.)
- `.env.local`: `USE_REPLAY_VAULT=true`, `ALLOW_LIVE_BOOKING=false` (values not printed).
- Build/typecheck: `npx tsc --noEmit` and `npm run build` pass.

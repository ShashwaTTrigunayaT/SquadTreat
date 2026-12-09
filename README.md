<div align="center">
  <br/>
  <pre>
   ____                      _ _     _   _                       _
  / ___| _   _  __ _  __ _ (_) |_  | |_| |__   ___ _ __ ___  ___| |_
  \___ \| | | |/ _` |/ _` || | __| | __| '_ \ / _ \ '__/ _ \/ __| __|
   ___) | |_| | (_| | (_| || | |_  | |_| | | |  __/ | |  __/\__ \ |_
  |____/ \__,_|\__, |\__,_||_|\__|  \__|_| |_|\___|_|  \___||___/\__|
               |___/
  </pre>
  <h3 align="center">Swiggy Campus Treat Prototype — SquadTreat</h3>
  <p align="center">
    Dual-MCP race (Food vs Dineout) · @nitrr.ac.in Email OTP · 500-student NIT Raipur survey · 3D Campus Night Simulator · Fair UPI splitting
  </p>
  <p align="center">
    <a href="https://squadtreat.vercel.app"><strong>Live Demo (squadtreat.vercel.app)</strong></a>
  </p>
  <br/>

  <p align="center">
    <img src="https://img.shields.io/badge/Next.js-15.4-000000?style=flat-square&logo=next.js" alt="Next.js 15" />
    <img src="https://img.shields.io/badge/React-19.1-61DAFB?style=flat-square&logo=react" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-5.6-3178C6?style=flat-square&logo=typescript" alt="TypeScript 5" />
    <img src="https://img.shields.io/badge/MongoDB-Atlas-47A248?style=flat-square&logo=mongodb" alt="MongoDB Atlas" />
    <img src="https://img.shields.io/badge/Tailwind-3.4-06B6D4?style=flat-square&logo=tailwindcss" alt="Tailwind 3" />
    <img src="https://img.shields.io/badge/MapLibre_+_deck.gl-3D_Sim-14B8A6?style=flat-square" alt="MapLibre + deck.gl" />
    <img src="https://img.shields.io/badge/NIT_Raipur_Survey-n%3D500-FC8019?style=flat-square" alt="NIT Raipur Survey" />
  </p>
</div>

---

## Overview

**SquadTreat** is a Next.js 15 application for the **Swiggy Food for Thought 2.0** hackathon (deployed on Vercel at [squadtreat.vercel.app](https://squadtreat.vercel.app)), grounded in a **500-student NIT Raipur campus dining survey**. It races **Swiggy Dineout** vs **Swiggy Food Delivery** via MCP (OAuth 2.1 PKCE backed by MongoDB Atlas or cached replay vault), verifies NIT Raipur students via real **`@nitrr.ac.in` Gmail OTP**, enforces hostel curfew & nutrition/knapsack constraints, computes veg-safe UPI splits, and simulates campus-wide evening impact in a full-screen 3D night map.

### Key Capabilities

| Capability | Tech Stack | Why It Matters |
|---|---|---|
| **Treat generation & solvers** | Swiggy Food + Dineout MCP, `curfew-guard`, `menu-knapsack`, `nutrition` | Parallel race returning 4 archetypes (`DINEOUT_VALUE`, `DINEOUT_VIBE`, `HOSTEL_FEAST`, `HYBRID_CURFEW_SPLIT`) |
| **Animated Treat Race** | `DuelReplay` + Framer Motion | Full-page winding dual-lane Food vs Dineout race revealing the top recommended option |
| **Squad verification & copilot** | `@nitrr.ac.in` Gmail OTP (`nodemailer`), SSE (`/stream`), MongoDB | Real student email OTP verification, host claim & kick controls, live voting, and copilot refinements |
| **Fair UPI split** | `fair-split` + `qrcode.react` | Per-member UPI QR codes (`squadtreat@upi`), Dutch or host-capped splits, veg-safe allocation |
| **500-student NITRR survey** | `nitrr_campus_dining_500.csv` + `src/lib/survey.ts` | Calibrates Studio defaults, Menu/Offers/Orders/Rewards/Partner/Restaurants, Landing, and 3D Simulator |
| **Campus Night 3D Simulator** | MapLibre GL + Overture Maps `buildings.pmtiles` + deck.gl (`TripsLayer`, `SimpleMeshLayer`) | Real 3D Raipur skyline, street-routed 3D Swiggy scooters (`raipur-roads`), hover HUDs & `%` deltas |
| **MCP X-Ray** | SSE trace feed (`/api/trace/stream`) | Full JSON-RPC call visibility and 429 rate-limit countdown |
| **AI intent parser** | Deterministic + optional Gemini | Converts natural-language treat prompts into structured `TreatBrief` objects |

---

## End-to-End User Journey

1. **Landing (`/`)** — Hero over `public/screen.jpeg`, live room preview from MongoDB, 3 quick-start scenarios, Swiggy MCP channel summary, and the **NIT Raipur Campus Survey (`n = 500`)** proof band.
2. **Treat Studio (`/studio`)** — Prefilled from `/api/survey` (`6` guests, `₹268/head`, `5` hostel-curfew members, real NITRR hostels & anchors). Supports natural-language prompts (`parseTreatPromptAsync`) and structured controls (`DUTCH`, `HOST_CAPPED`, `HOST_PAYS`).
3. **Parallel MCP Race (`/treat/[id]/race`)** — Runs `food-feast-agent` and `dineout-scout` in parallel, rendered as a full-page dual-lane winding race (`DuelReplay`) with human-readable stages and a winner reveal card before entering the Battle Board.
4. **Battle Board (`/treat/[id]`)** — Compares 4 generated options with real venue photography, `StageStepper` navigation, `~22.4m saved vs 26.4m campus baseline`, host voting, live `TreatCopilotBar` refinements (`/api/treat/[id]/refine`), and `McpXRayDrawer` trace inspection.
5. **Squad Room (`/treat/[id]/vote`)** — Real-time SSE room (`/api/treat/[id]/stream`) where friends join with `@nitrr.ac.in` Email OTP verification (or join unverified without Student Rewards), optionally claim host (removing the seeded placeholder host and unlocking **Kick** controls), set `VEG` / `NON_VEG` diet, and vote (`SQUAD_VERIFY_THRESHOLD = 0.75` unlocks `STUDENT_BASE_DISCOUNT = 20%` + `SQUAD_BONUS_DISCOUNT = 5%`).
6. **Confirm & Fair Split (`/treat/[id]/confirm`)** — Computes veg-safe per-person shares (`computeFairSplit`), applies host cap if set, generates per-member UPI deep-link QR codes (`buildUpiLink` → `squadtreat@upi`), and executes safely (`/api/treat/[id]/execute`, cart-only for Food / gated for Dineout).

---

## Architecture

```
┌────────────────────────────────────────────────────────────────────────┐
│                         SQUADTREAT ARCHITECTURE                        │
├────────────────────────────────────────────────────────────────────────┤
│                                                                        │
│  ┌──────────────┐     ┌────────────────────┐     ┌──────────────────┐  │
│  │   Frontend   │     │      Backend       │     │   Data & Infra   │  │
│  │ (Next.js 15) │     │ (Next.js API Rts)  │     │                  │  │
│  │              │     │                    │     │  ┌────────────┐  │  │
│  │ · App Router │ ──▶ │ · /api/treat/*     │ ──▶ │  │  MongoDB   │  │  │
│  │ · Tailwind   │◀─── │ · /api/mcp/auth    │◀─── │  │   Atlas    │  │  │
│  │ · MapLibre   │     │ · /api/sim/venues  │     │  └────────────┘  │  │
│  │ · deck.gl    │     │ · /api/survey      │     │  ┌────────────┐  │  │
│  │ · qrcode     │     │ · SSE streams      │     │  │ Swiggy MCP │  │  │
│  └──────────────┘     └────────────────────┘     │  └────────────┘  │  │
│                                                  │  ┌────────────┐  │  │
│                                                  │  │ NITRR 500  │  │  │
│                                                  │  │ Survey CSV │  │  │
│                                                  │  └────────────┘  │  │
│                                                  └──────────────────┘  │
└────────────────────────────────────────────────────────────────────────┘
```

### Directory Layout

```
├── data/
│   ├── campus-geo.json         — 10 NIT Raipur nodes (Gate 1, Sirpur, Mainpat, Chitrakot, Malhar,
│   │                             Kotumsar, Tirathgarh, Girls Hostels, Kota, Samta) with exact nodeCounts/500
│   └── venue-geo.json          — 11 Raipur restaurant coordinates across 7 localities
├── survey/                   — Placeholder folder for local survey CSVs (raw *.csv gitignored)
├── public/
│   ├── maplibre-gl-worker.mjs  — Local MapLibre GL web worker
│   └── screen.jpeg             — Landing hero image
└── src/
    ├── app/                    — App Router pages & API routes
    ├── components/             — AppChrome, ShellHeader/Footer, BattleBoard, SquadRoom, ConfirmPanel,
    │                             DuelReplay, TreatStudio, TreatCopilotBar, DemoDirectorBand,
    │                             McpXRayDrawer/Hud, AnimatedBar, and sim/*
    ├── lib/
    │   ├── client/             — use-room (SSE room state), use-trace (MCP X-Ray stream)
    │   ├── mcp/                — client-manager, food-feast-agent, dineout-scout, payload-utils,
    │   │                         replay-data, replay-vault, token-store, tool-names, trace-bus
    │   ├── parser/             — intent-parser (parseTreatPrompt / parseTreatPromptAsync),
    │   │                         copilot-mutator (applyCopilotMessage / mutateRoomWithCopilot)
    │   ├── sim/                — engine (runSimulation, generateSquads), assumptions, rng (mulberry32),
    │   │                         types, venues (123 MongoDB restaurants), raipur-roads (31-node Dijkstra),
    │   │                         rider-mesh (3D scooter mesh), engine.test (6 Vitest tests)
    │   ├── solvers/            — curfew-guard (evaluateCurfewGuard), fair-split (computeFairSplit,
    │   │                         poolsFromItems, buildUpiLink), menu-knapsack (optimizeFoodBundle,
    │   │                         pickBestCoupon, computeCouponDiscount), nutrition (estimateNutrition,
    │   │                         estimateCarbonKg), rewards-engine (buildOptions, squadUnlockStats)
    │   ├── store/              — squad-store (MongoDB + SSE room persistence)
    │   ├── campus-config.ts    — Survey-calibrated NIT Raipur anchors, hostels, curfew & demoScenarios
    │   ├── live-data.ts        — Mongo-backed rooms, partner snapshots (6h TTL), offers, orders, stats
    │   ├── menu-data.ts        — Food MCP + replay restaurant loader
    │   ├── mongo.ts            — MongoDB Atlas client singleton
    │   └── survey.ts           — CSV parser, aggregator, and simulator assumption mapper
    └── types/                  — squadtreat.ts shared domain types
```

---

## Solvers & Intelligence Layer (`src/lib/solvers/` & `src/lib/parser/`)

* **`curfew-guard.ts` (`evaluateCurfewGuard`)**: Enforces NIT Raipur hostel gate close (`22:00`) and delivery cutoff (`21:30`), flagging when a squad needs a `HYBRID_CURFEW_SPLIT` (dine-out + hostel drop).
* **`menu-knapsack.ts` (`optimizeFoodBundle`, `pickBestCoupon`, `computeCouponDiscount`)**: Selects a balanced `STARTER` / `MAIN` / `BREAD_SIDE` / `DESSERT` bundle respecting `vegCount`, `nonVegCount`, and `maxPerHeadInr`, paired with the highest-saving applicable coupon.
* **`rewards-engine.ts` (`buildOptions`, `squadUnlockStats`)**: Constructs the 4 treat options and computes tiered discounts (`STUDENT_BASE_DISCOUNT = 0.2`, `SQUAD_BONUS_DISCOUNT = 0.05` at `SQUAD_VERIFY_THRESHOLD = 0.75`).
* **`fair-split.ts` (`computeFairSplit`, `poolsFromItems`, `buildUpiLink`)**: Separates `VEG`, `NON_VEG`, and `SHARED` item pools so veg members never pay for non-veg dishes, applies optional `hostCapInr`, and generates `upi://pay` links.
* **`nutrition.ts` (`estimateNutrition`, `estimateCarbonKg`)**: Estimates calories, protein, carbs, fat, and carbon footprint per option.
* **`copilot-mutator.ts` (`applyCopilotMessage`, `mutateRoomWithCopilot`)**: Applies natural-language tweaks (e.g., `"+2 veg friends"`, `"cap at Rs 268/head"`, `"move to off-peak slot"`, `"add dessert"`) directly on a live room.

---

## NIT Raipur Survey Integration (`n = 500`)

[SquadTreat.csv](SquadTreat.csv) is parsed by `src/lib/survey.ts` (`loadSurvey`, `surveyAggregates`, `surveyAssumptions`, `topEntries`) and powers:

* **Key Survey Findings**: `78%` hostel residents · `6.43` avg squad size · `₹260/head` avg spend · `27.7 min` avg group decision time without SquadTreat · `1.80` treats/month · `2.13` orders/week · `36 min` max delivery wait SLA · `3.88★` rating floor · `59%` baseline dine-out share (`275` walk-in, `20` prebooked, `205` delivery) · Top cuisines: **Fast Food & Cafe**, **North Indian**, **Pizza**, **Indo-Chinese**, **Biryani**.
* **Where It Is Wired**:
  * `/` — **NIT Raipur Campus Survey (`n = 500`)** proof band with Swiggy-orange header, top campus blocks, `36m` SLA, and `3.88★` rating floor.
  * `/studio` & `TreatCopilotBar` — Prefills headcount (`6`), budget (`₹260/head`), hostel count (`5`), real NITRR hostels/anchors, and top-cuisine quick chips.
  * `/treat/[id]/race` & `/treat/[id]` — Displays time saved (`~23.7m saved vs 27.7m campus baseline`).
  * `/menu` — Vertical animated bar chart (`AnimatedVerticalBar`) with `0%–30%` gridlines, price-sensitivity stacked bar, and kitchens sorted by `Campus favorite` survey counts.
  * `/restaurants` — **Most Sought-After Restaurants on Campus** ranked cards at the top, 8 survey KPI tiles, cuisine mix bar, `Campus floor ≥ 3.88★`, and `Campus preferred` badges.
  * `/offers` — `High / Med / Low` price-sensitivity segmentation and `Most requested on campus` coupon tags.
  * `/orders` — `Campus delivery SLA ≤ 36m (survey)` benchmark badge.
  * `/rewards` — `Campus Regular` benchmark (`1.80 treats/mo`, `2.13 orders/wk`).
  * `/partner` — Sharp animated horizontal & stacked bar charts (`AnimatedHorizontalBar`) for **Demand by Campus Node**, **Cuisine Demand Mix**, and **Top Onboarding Targets**, plus visual booking cards and off-peak slot fill bars.
  * `/simulator` — Calibrated baseline assumptions via `/api/survey` and exact `nodeCounts / 500` weights in `data/campus-geo.json`.

---

## Campus Night 3D Simulator (`/simulator`)

A full-viewport (`100vw × 100vh`) **MapLibre GL + deck.gl** nighttime 3D simulation centered in **street-level NIT Raipur horizon POV** (`zoom: 16.8`, `pitch: 81°`, `bearing: 75°`, `maxPitch: 85°`):

* **Nighttime 3D Environment**: Uses CARTO Dark Matter (`dark-matter-gl-style`) with warm directional night lighting, 3D extruded city buildings (`fill-extrusion`), amber-lit major/secondary roads, streetlamp pools, and animated moving squad/delivery light particles.
* **3D Modelled Buildings (`PolygonLayer`)**: Multi-part extruded architectural footprints for NIT Raipur (sandstone main academic block, illuminated teal crown, Gate 1 arch, L-shaped hostels, PG blocks) and all 11 Raipur restaurants (base dining hall, illuminated rooftop terrace, entrance awning).
* **Camera Presets & HUD**: Includes `NIT Raipur POV`, `All Restaurants`, and `2D Top-Down` presets; `SquadTreat OFF / ON` toggle; collapsible `SimCounters`; bottom `18:00–23:00` scrubber (`SimControls`); and slide-over `AssumptionsPanel` (all off by default for an unobstructed 3D view).
* **Policy-Aware Hover Cards**: Hovering any restaurant shows distance from NIT Gate 1, rating, cost for two, active squads, data source/timestamp, and why it is chosen under `OFF` vs `ON`.
* **Deterministic Engine & 6 Unit Tests (`src/lib/sim/engine.ts`, `engine.test.ts`)**: Seeded `mulberry32` RNG runs identical squads through **SquadTreat OFF** vs **SquadTreat ON** (Gate 1 Convoy batching, off-peak slot fill, curfew routing) and computes `riderTripsSaved`, `offPeakSeatsGained`, `deliveryCostSavedInr`, and `minutesSavedPerSquad`. Every assumption carries a `survey`, `mcp`, `public`, or `assumption` tag.

---

## Quick Start

### Prerequisites

* **Node.js 18+** and **npm**
* **MongoDB Atlas** account (or local Mongo) for room & partner snapshot persistence
* (Optional) **Google Gemini API key** for AI intent parsing
* (Optional) Swiggy MCP OAuth for live mode

### Setup & Run

```bash
npm install
cp .env.example .env.local
# edit .env.local (see Environment)
npm run dev          # http://localhost:3000
```

### Scripts

```bash
npm run dev          # dev server on :3000
npm run build        # production build
npm run typecheck    # tsc --noEmit
npm test             # vitest run (6/6 tests in src/lib/sim/engine.test.ts)
```

---

## Environment (`.env.local`)

| Variable | Default | Notes |
|---|---|---|
| `USE_REPLAY_VAULT` | `true` | `true` = cached Raipur snapshot (zero-risk demo). `false` = live Swiggy MCP. |
| `SWIGGY_FOOD_MCP_URL` | `https://mcp.swiggy.com/food` | Swiggy Food MCP endpoint. |
| `SWIGGY_DINEOUT_MCP_URL` | `https://mcp.swiggy.com/dineout` | Swiggy Dineout MCP endpoint. |
| `MCP_AUTH_CALLBACK_URL` | `http://localhost:3000/api/mcp/auth` | Single route handles start + callback via OAuth `state`. |
| `MCP_TOKEN_FILE` | `.mcp-tokens.json` | Where OAuth tokens are persisted (gitignored). |
| `UPI_DEMO_VPA` | `squadtreat@upi` | Payee used for fair-split QR codes. |
| `GEMINI_API_KEY` | (optional) | Enables Gemini structured-output parser (falls back to deterministic). |
| `MONGO_ATLAS_URL` | (required) | MongoDB Atlas connection string. |
| `MONGO_DB_NAME` | `squadtreat` | Separate DB in the same cluster. |
| `GMAIL_USER` | (required for OTP) | Gmail sender address for `@nitrr.ac.in` OTP emails. |
| `GMAIL_APP_PASSWORD` | (required for OTP) | Gmail App Password for `nodemailer` SMTP. |
| `ALLOW_LIVE_BOOKING` | `false` | Hard safety guard. Keep `false`. |

---

## Modes, OAuth & Demo Director

* **Cached (default, `USE_REPLAY_VAULT=true`)** — uses recorded Raipur MCP snapshot data (`src/lib/mcp/replay-data.ts`). Full end-to-end demo with zero rate-limit risk.
* **Live (`USE_REPLAY_VAULT=false`)** — requires both Swiggy MCP servers authorized via `/api/mcp/auth?provider=food` and `?provider=dineout` (OAuth 2.1 PKCE; tokens and PKCE verifiers persist in MongoDB Atlas `mcp_tokens` on deployment, or `.mcp-tokens.json` locally).
* **Demo Director (`DemoDirectorBand`)** — Hidden by default; append `?demo=1` or press `Ctrl+Shift+D` to toggle quick demo actions (verify +2 members, host cap, reset room, step shortcuts).

---

## Safety Rules & Rate-Limit (429) Handling

* **Never** call `place_food_order` or a paid `confirm_order` during the demo.
* Live Food execute is **cart-only** (flush → update → optional coupon → get cart); no order placement.
* Live Dineout execute creates a **real free reservation** — only run it intentionally (`ALLOW_LIVE_BOOKING=false` is a hard guard; do not flip it).
* Accidental booking cleanup: there is **no MCP cancel tool**. Cancel in the Swiggy/Dineout app or support.
* **429 Handling**: Persistent `globalThis` singletons (Food then Dineout), shared 30s `Retry-After` gate, sequential calls with ~1.5–2s gap, and explicit `McpRateLimitError` countdown in the UI (never silently swaps data).

---

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/mode` | Returns `{ replay, label }` for the mode badge. |
| `GET` | `/api/mcp/auth` | OAuth 2.1 PKCE start + callback (`?provider=food\|dineout`). |
| `POST` | `/api/treat/generate` | Runs Food + Dineout agents in parallel, builds 4 options, persists room in MongoDB. |
| `GET` | `/api/treat/[id]` | Fetch a treat room. |
| `POST` | `/api/treat/[id]/vote` | Join room, update diet/profile, claim host (verified only), kick member (host only), cast vote, or set split mode. |
| `POST` | `/api/treat/[id]/verify/request` | Sends a 6-digit OTP via Gmail SMTP to an `@nitrr.ac.in` email (pre-join or in-room). |
| `POST` | `/api/treat/[id]/verify/confirm` | Verifies the 6-digit OTP from MongoDB `email_otps`, marks member verified, and recalculates splits. |
| `POST` | `/api/treat/[id]/refine` | Natural-language copilot refinement of options. |
| `POST` | `/api/treat/[id]/execute` | Executes the chosen option (cart-only Food; free reservation Dineout live). |
| `POST` | `/api/treat/[id]/reset` | Resets demo room state. |
| `GET` | `/api/treat/[id]/stream` | SSE live room updates. |
| `GET` | `/api/trace/stream` | SSE MCP X-Ray trace feed. |
| `GET` | `/api/sim/venues` | Loads Raipur venues from MongoDB + `data/venue-geo.json` + replay fallback. |
| `GET` | `/api/survey` | Returns 500-student survey aggregates, calibrated simulator assumptions, and top rankings. |

---

## MongoDB Schema

* **`rooms`**: `{ _id, id, brief, options, members, verification, execution, parallelRace, traces, createdAt, updatedAt }`
* **`partner_snapshots`**: `{ key, restaurantName, source, fetchedAt, slots[], bookings[], note }` (6h freshness TTL)
* **`mcp_cache`**: `{ key, server, tool, args, payload, fetchedAt, updatedAt }` (persists every live `DISCOVERY` MCP response via `src/lib/mcp-cache.ts` and serves it automatically on 429/cooldown/error)
* **`mcp_tokens`**: `{ _id: "oauth_vault", vault: { food, dineout }, updatedAt }` (persists Swiggy MCP OAuth tokens and PKCE verifiers across Vercel serverless invocations)
* **`email_otps`**: `{ _id: "${roomId}:${memberId}", email, otpHash, attempts, expiresAt, createdAt }` (10-minute TTL index for `@nitrr.ac.in` verification)

---

## Pages

| Route | Purpose |
|---|---|
| `/` | Landing page with `screen.jpeg` hero, scenarios, and NIT Raipur `n=500` survey proof band. |
| `/studio` | Treat studio (survey-calibrated intent → brief → parallel MCP generate). |
| `/treat/[id]/race` | Full-page dual-lane winding race animation (`DuelReplay`) with chosen option reveal. |
| `/treat/[id]` | Battle board (4 options, time-saved badge, copilot bar, X-Ray traces). |
| `/treat/[id]/vote` | Squad room (real-time presence, diet tags, verification, voting). |
| `/treat/[id]/confirm` | Confirm split (per-member UPI QR codes, host cap, receipt breakdown). |
| `/simulator` | Full-page 3D Campus Night Simulator (Overture 3D Raipur buildings, street-routed 3D riders, hover HUD & `%` counters). |
| `/restaurants` | Survey-ranked sought-after restaurants, KPI tiles, Delivery MCP, and Dineout venues. |
| `/menu` | Vertical animated cuisine demand chart, price sensitivity, and survey-sorted kitchens. |
| `/offers` | Live delivery coupons segmented by campus price sensitivity. |
| `/orders` | MongoDB treat rooms and live food order history with `41m` delivery SLA. |
| `/rewards` | Tiered Student Rewards with `Campus Regular` (`1.66 treats/mo`) benchmark. |
| `/partner` | Partner capacity, off-peak slot fill, booking cards, and survey demand bar charts. |
| `/about` | Project overview & architecture info. |

---

## Troubleshooting & OneDrive Note

* **EINVAL readlink `.next`** — The project lives under OneDrive; `.next` occasionally hits `EINVAL: readlink`. Workaround: `rm -rf .next && npm run dev`. Long-term fix: move the folder to a non-synced path (e.g. `C:\dev\swiggy`).
* **429 / mock data** — Wait for the 30s cooldown, then refresh. Avoid hammering MCP.
* **OAuth token expired** — Re-run `/api/mcp/auth?provider=food` or `...?provider=dineout`.
* **Dev server on wrong port** — Use `npm run dev -- --port 3000`.

---

<div align="center">
  <sub>SquadTreat · Swiggy Food for Thought 2.0 · NIT Raipur</sub>
</div>

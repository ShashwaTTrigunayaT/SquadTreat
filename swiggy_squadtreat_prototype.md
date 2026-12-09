# Swiggy SquadTreat — Autonomous Campus Treat Engine (`prototype.md`)

> **Competition:** Swiggy Food for Thought 2.0 (30% Prototype Demonstration Track)
>
> **Campus Anchor:** NIT Raipur (GE Road, Samta Colony, Devendra Nagar, Civil Lines, Pandri, Telibandha)
>
> **Target Audience:** AI Coding Agents (Cursor / Claude Code / Windsurf) & Full-Stack Engineering Team
>
> **Compliance Rule:** Keep repository **private** and run strictly on `http://localhost:3000`. Do **not** deploy publicly or showcase screenshots/videos online without prior written approval from Swiggy.

## 1. Strategic Vision & Three Signature Hero Features

**Swiggy SquadTreat** is an **Autonomous Multi-Agent Campus Treat Engine** embedded inside **Swiggy Student Rewards**. Instead of forcing college groups to waste 45 minutes debating restaurants on WhatsApp—only to walk into a random offline spot—an autonomous orchestrator negotiates live across **Swiggy Dineout MCP** and **Swiggy Food MCP** simultaneously.

### Hero Feature 1: "Split-Brain" Hybrid Treat Battle (Dineout vs. Hostel Feast)

* **What it does:** A **Parallel Dual-MCP Solver** races two live Swiggy worlds against each other in real time:

  * **Team Dineout (`mcp.swiggy.com/dineout`):** Queries live Raipur table inventory (`search_restaurants_dineout` $\rightarrow$ `get_restaurant_details` $\rightarrow$ `get_available_slots`), stacks restaurant pre-book discounts with **Swiggy Student Rewards (+20% off)**, and computes exact per-head dining economics.

  * **Team Delivery (`mcp.swiggy.com/food`):** Pulls live restaurant menus (`search_restaurants` $\rightarrow$ `get_restaurant_menu`), runs a **Constrained Knapsack Menu Optimizer** to assemble a balanced multi-course feast matching exact Veg/Non-Veg ratios, applies the highest-value live promo code (`fetch_food_coupons`), and prices out a hostel/PG delivery drop.

* **Why judges will remember it:** Every card displays a live **Effective Per-Head Cost & Savings Badge** side by side, turning a messy WhatsApp debate into a 30-second head-to-head showdown.

### Hero Feature 2: "TreatPass" Viral Student Rewards Multiplier & Live Squad Consensus Room

* **What it does:** Generates an instant multiplayer room (`/treat/[id]/vote`) powered by **Server-Sent Events (SSE)** where friends join on mobile/tabs, lock their dietary tag (`Veg` / `Non-Veg`), toggle **"Host Treats Base"** vs. **"Dutch Split"**, and vote in real time.

* **The Viral Growth Mechanic:** Displays a live **Squad Unlock Meter** (`5/8 Friends Verified on Swiggy Student Rewards`). Every unverified friend who completes a 1-tap NIT Raipur college ID verification inside the room dynamically unlocks an extra tier of group savings (e.g., *75%+ verified = +5% Group Bonus*), visibly dropping everyone's per-head price across all connected screens in real time.

### Hero Feature 3: "Vibe-to-Cart" AI Menu Architect + Live Swiggy MCP X-Ray HUD

* **Natural-Language Treat Prompting:** The host types a messy human prompt—*"Placement treat for 8 people near NIT Raipur tonight at 8:00 PM, 5 veg 3 non-veg, max ₹350/head, North Indian + biryani vibe"*—and an LLM structured-output parser converts it into constraints and fires live Swiggy MCP calls.

* **Dish-Level Fair Split & Instant UPI Links:** Automatically separates shared starters/beverages from Veg vs. Non-Veg mains so vegetarian students never subsidize non-veg platters, generating individual UPI deep-links (`upi://pay?...`) and QR codes.

* **Live Swiggy MCP X-Ray HUD:** A persistent, toggleable right-hand telemetry drawer streaming live JSON-RPC tool calls, latency (`ms`), server badges (`DINEOUT MCP` vs. `FOOD MCP`), and expandable raw payloads so judges can visually verify real dual-MCP orchestration.

## 2. Multi-Agent System Architecture

```
flowchart TD
    subgraph Client ["Next.js 15 App Router (http://localhost:3000)"]
        PromptUI["Screen 1: AI Treat Studio (Prompt + Sliders)"]
        BattleUI["Screen 2: Split-Brain Hybrid Battle Board"]
        MultiRoom["Screen 3: Multiplayer Squad Room (SSE Live Sync)"]
        ConfirmUI["Screen 4: Live Swiggy Execution + Fair-Split UPI Card"]
        XRayHUD["Persistent HUD: Live Swiggy MCP X-Ray Drawer"]
    end

    subgraph AgentCore ["Agentic Orchestration Layer (TypeScript)"]
        Parser["1. Intent & Constraint Extractor (Zod Structured Output)"]
        DineoutAgent["2A. Dineout Scout Agent"]
        FoodAgent["2B. Food Feast Knapsack Agent"]
        RewardsEngine["3. Student Rewards Multiplier & Fair-Split Math"]
        Executor["4. Transactional Executor (Book Table / Build Cart)"]
    end

    subgraph Infra ["Local Persistence & Resilience"]
        AuthStore["OAuth 2.1 PKCE Token Vault (.mcp-tokens.json)"]
        SSEBus["Multiplayer Room Event Bus (SSE)"]
        ReplayVault["Recorded Raipur MCP Snapshot Vault"]
    end

    subgraph SwiggyMCP ["Swiggy Builders Club MCP Servers (Streamable HTTP)"]
        DineoutServer["POST https://mcp.swiggy.com/dineout\n(search_restaurants_dineout, get_restaurant_details, get_available_slots, book_table)"]
        FoodServer["POST https://mcp.swiggy.com/food\n(get_addresses, search_restaurants, get_restaurant_menu, fetch_food_coupons, update_food_cart, apply_food_coupon)"]
    end

    PromptUI --> Parser
    Parser --> DineoutAgent
    Parser --> FoodAgent
    DineoutAgent <--> AuthStore
    FoodAgent <--> AuthStore
    DineoutAgent <-->|"Parallel JSON-RPC 2.0"| DineoutServer
    FoodAgent <-->|"Parallel JSON-RPC 2.0"| FoodServer
    DineoutAgent --> RewardsEngine
    FoodAgent --> RewardsEngine
    RewardsEngine --> BattleUI
    BattleUI <-->|"Live SSE"| MultiRoom
    MultiRoom -->|"Winner Locked"| Executor
    Executor --> DineoutServer
    Executor --> FoodServer
    Executor --> ConfirmUI
    DineoutAgent -.->|"Telemetry"| XRayHUD
    FoodAgent -.->|"Telemetry"| XRayHUD
    Executor -.->|"Telemetry"| XRayHUD

```

## 3. Exact Dual-MCP Pipeline & Mathematical Models

### 3.1 Connection & Protocol Rules

* **Transport:** `@modelcontextprotocol/sdk` (`StreamableHTTPClientTransport`) over `POST`.

* **Endpoints:**

  * `SWIGGY_FOOD_MCP_URL=https://mcp.swiggy.com/food`

  * `SWIGGY_DINEOUT_MCP_URL=https://mcp.swiggy.com/dineout`

* **OAuth 2.1 PKCE:** Authenticate each server independently on `http://localhost:3000`. Persist tokens in `.mcp-tokens.json` (gitignored) so dev restarts do not force re-login mid-demo.

* **Payload Extraction Helper:** Always read `result.structuredContent` first; fall back to `JSON.parse(result.content[0].text)`.

* **Strict ID Preservation:** Copy `restaurant_id`, `menu_item_id`, `variationId`, `groupId`, and `slotId` verbatim from discovery responses—never fabricate or mutate IDs.

### 3.2 Parallel Agent Execution Flow

#### Phase A: Dineout Scout Agent (`mcp.swiggy.com/dineout`)

1. `search_restaurants_dineout` $\rightarrow$ Search Raipur clusters (**Samta Colony, Devendra Nagar, Civil Lines, Telibandha, Pandri**) matching cuisine & vibe tags.

2. `get_restaurant_details` $\rightarrow$ Extract live pre-book discount %, average cost for two, ratings, and signature dishes for the top 4 candidates.

3. `get_available_slots` $\rightarrow$ Filter strictly for restaurants with live table inventory for `totalGuests` within $\pm 30\text{ mins}$ of `scheduledTime`.

4. **Dineout Net Pricing Formula:**
   

   $$
   B_{\text{dineout}} = \left(\frac{\text{CostForTwo}}{2} \times N\right) \times (1 - d_{\text{offer}}) \times (1 - d_{\text{student}})
   $$

   
   where $N$ is headcount, $d_{\text{offer}}$ is the live Dineout pre-book discount, and $d_{\text{student}} = 0.20 + 0.05 \cdot \mathbb{I}(N_{\text{verified}} \ge 0.75 N)$ captures the Student Rewards base 20% off plus the 5% Squad Unlock bonus.

#### Phase B: Food Feast Knapsack Agent (`mcp.swiggy.com/food`)

1. `get_addresses` $\rightarrow$ Resolve the host's **NIT Raipur Gate 1 (GE Road)** or **Samta Colony PG** `addressId`.

2. `search_restaurants` $\rightarrow$ Fetch top-rated open delivery restaurants ($\ge 4.1\star$, ETA $\le 45\text{ mins}$).

3. `get_restaurant_menu` $\rightarrow$ Extract items with `menu_item_id`, `variationId`, `groupId`, `price`, and `isVeg`.

4. **Constrained Menu Knapsack Solver:** Select a balanced bundle of starters ($S$), mains/biryanis ($M$), breads/sides ($B$), and desserts ($D$) maximizing rating/variety subject to:
   

   $$
   \sum_{i \in \text{Bundle}} q_i \cdot p_i - C_{\text{coupon}} + F_{\text{pack+gst}} \le N \cdot P_{\max}
   $$

   
   while satisfying exact Veg ($N_{\text{veg}}$) and Non-Veg ($N_{\text{nonveg}}$) portion ratios.

5. `fetch_food_coupons` $\rightarrow$ Apply the highest-yield live coupon code to compute exact net cart value.

#### Phase C: Dish-Level Fair Split Engine (No-Subsidy Math)

Eliminate the #1 campus friction point—veg students overpaying for non-veg platters:

$$
P_{\text{veg}} = \frac{C_{\text{shared}}}{N} + \frac{C_{\text{veg\_only}}}{N_{\text{veg}}}, \qquad P_{\text{nonveg}} = \frac{C_{\text{shared}}}{N} + \frac{C_{\text{nonveg\_only}}}{N_{\text{nonveg}}}
$$


If the host toggles **Host Treats Base** (e.g., host covers up to ₹2,000, squad splits the remainder), dynamically recalculate each friend's exact UPI link.

#### Phase D: Transactional Execution (Zero-Risk Demo Guardrail)

* **If Dineout Option Wins:** Invoke `book_table` (for free table reservations) and render a live **Dineout VIP Table Pass** with booking reference ID and individual UPI split QR codes.

* **If Food Delivery Option Wins:** Invoke `flush_food_cart` $\rightarrow$ `update_food_cart` $\rightarrow$ `apply_food_coupon` $\rightarrow$ `get_food_cart` and render the **Live Verified Swiggy Cart**.

* **CRITICAL SAFETY RULE:** Never call `place_food_order` or paid `confirm_order` during demo recording.

## 4. Screen-by-Screen UI & Experience Blueprint

### Screen 1: AI Treat Studio (`/`)

* **Hero Input:** Natural-language prompt box with 1-click NIT Raipur presets:

  * *"Placement Treat @ Civil Lines • 8 Friends (5V / 3NV) • ₹350/head"*

  * *"Late-Night Hostel Birthday Feast • 10 Friends (6V / 4NV) • ₹250/head"*

  * *"Club Farewell Dinner • 12 Friends (7V / 5NV) • ₹400/head"*

* **Interactive Controls:** Headcount (`2–16`), Veg/Non-Veg splitter bar, Per-Head Budget (`₹150–₹1,000`), Campus Anchor (`NIT Raipur Gate 1`, `Samta Colony PG Lane`, `Kota Chowk`), and Payment Mode (`Dutch Split` vs. `Host Treat Cap`).

### Screen 2: Split-Brain Hybrid Battle Board (`/treat/[id]`)

* **Top Banner:** Live Squad Unlock Meter (`6/8 Verified on Swiggy Student Rewards — 2 more to unlock +5% Group Bonus!`) + `Copy Multiplayer Room Link` button.

* **3 High-Contrast Battle Cards:**

  1. **DINEOUT VALUE PICK:** Best net per-head restaurant near NIT Raipur with live table slot + stacked Student Rewards discount.

  2. **DINEOUT VIBE PICK:** Top-rated celebratory venue (Civil Lines / Telibandha / Pandri) for group seating.

  3. **HOSTEL / PG FEAST (SWIGGY FOOD):** Auto-curated multi-course delivery bundle with applied coupon & itemized veg/non-veg breakdown.

* Each card displays: **Effective ₹/Head**, **Total Savings vs. Walk-In**, **Live Slot / Delivery ETA**, **Expandable Itemized Menu**, and a live **Vote Counter**.

### Screen 3: Multiplayer Squad Consensus Room (`/treat/[id]/vote`)

* Open side-by-side in a second browser window during your demo video.

* Friends pick their avatar, set `Veg` / `Non-Veg`, click **1-Tap Student Rewards College Verify** (watch the Squad Unlock Meter jump and every card's price drop live via SSE), and cast their vote.

### Screen 4: Execution & Fair-Split Settlement (`/treat/[id]/confirm`)

* Host clicks **`Execute Winner on Swiggy MCP`**.

* Displays the live Swiggy reservation/cart confirmation, itemized Veg vs. Non-Veg per-head breakdown, and scannable UPI QR codes per friend.

### Persistent Right Drawer: `Swiggy MCP X-Ray HUD`

* Floating toggle pill (`MCP X-Ray: 9 Calls • 1.4s`).

* Displays a live waterfall of parallel `DINEOUT` (purple) and `FOOD` (orange) JSON-RPC calls, exact arguments, latency badges, and collapsible raw JSON payloads.

## 5. Repository Structure & TypeScript Contracts

```
squadtreat/
├── src/
│   ├── app/
│   │   ├── page.tsx                        # Screen 1: AI Treat Studio
│   │   ├── treat/[id]/
│   │   │   ├── page.tsx                    # Screen 2: Split-Brain Hybrid Battle Board
│   │   │   ├── vote/page.tsx               # Screen 3: Multiplayer Squad Room (SSE)
│   │   │   └── confirm/page.tsx            # Screen 4: Live Swiggy Confirmation + UPI Split
│   │   └── api/
│   │       ├── mcp/auth/route.ts           # OAuth 2.1 PKCE flow + token persistence
│   │       ├── treat/generate/route.ts     # Natural-language parser + Parallel Dual-MCP
│   │       ├── treat/[id]/stream/route.ts  # Server-Sent Events (SSE) for real-time votes
│   │       ├── treat/[id]/vote/route.ts    # Vote + Student Rewards verification mutation
│   │       └── treat/[id]/execute/route.ts # Live book_table OR update_food_cart + coupon
│   ├── lib/
│   │   ├── mcp/
│   │   │   ├── client-manager.ts           # Singleton StreamableHTTP clients (Food + Dineout)
│   │   │   ├── dineout-scout.ts            # Search -> Details -> Slots -> Book Table
│   │   │   ├── food-feast-agent.ts         # Search -> Menu -> Knapsack -> Coupons -> Cart
│   │   │   ├── trace-bus.ts                # Emits live MCP telemetry events to X-Ray HUD
│   │   │   └── replay-vault.ts             # Recorded Raipur MCP responses for offline safety
│   │   ├── solvers/
│   │   │   ├── menu-knapsack.ts            # Veg/Non-Veg balanced combo optimizer
│   │   │   └── fair-split.ts               # Dish-level Veg/Non-Veg + Host-Cap split math
│   │   └── store/
│   │       └── squad-store.ts              # In-memory + JSON-backed multiplayer room state
│   ├── components/
│   │   ├── TreatPromptStudio.tsx
│   │   ├── HybridBattleCard.tsx
│   │   ├── SquadUnlockMeter.tsx
│   │   ├── FairSplitReceipt.tsx
│   │   └── McpXRayDrawer.tsx
│   └── types/
│       └── squadtreat.ts
├── .env.local
└── prototype.md

```

### Core TypeScript Contracts (`src/types/squadtreat.ts`)

```
export type DietType = "VEG" | "NON_VEG";
export type PaymentSplitMode = "DUTCH" | "HOST_CAPPED";

export interface TreatBrief {
  id: string;
  rawPrompt?: string;
  occasion: "Birthday" | "Placement" | "Farewell" | "Exam-End";
  totalGuests: number;
  vegCount: number;
  nonVegCount: number;
  maxPerHeadInr: number;
  campusAnchor: string;
  scheduledTime: string;
  splitMode: PaymentSplitMode;
  hostCapInr?: number;
}

export interface SquadMember {
  id: string;
  name: string;
  diet: DietType;
  isStudentRewardsVerified: boolean;
  votedOptionId?: string;
}

export interface CuratedMenuItem {
  menuItemId?: string;
  variationId?: string;
  groupId?: string;
  name: string;
  category: "STARTER" | "MAIN" | "BREAD_SIDE" | "DESSERT";
  qty: number;
  diet: DietType | "SHARED";
  unitPriceInr: number;
}

export interface HybridOption {
  optionId: string;
  channel: "DINEOUT" | "FOOD_DELIVERY";
  archetype: "DINEOUT_VALUE" | "DINEOUT_VIBE" | "HOSTEL_FEAST";
  restaurantId: string;
  restaurantName: string;
  locality: string;
  rating: number;
  slotOrEta: string;
  appliedOfferLabel: string;
  grossTotalInr: number;
  netTotalInr: number;
  vegPerHeadInr: number;
  nonVegPerHeadInr: number;
  avgPerHeadInr: number;
  savingsTotalInr: number;
  items: CuratedMenuItem[];
  rawMetadata: Record<string, unknown>;
}

export interface McpTraceEvent {
  id: string;
  timestamp: string;
  server: "DINEOUT" | "FOOD";
  toolName: string;
  phase: "DISCOVERY" | "OPTIMIZATION" | "EXECUTION";
  status: "RUNNING" | "SUCCESS" | "ERROR";
  latencyMs: number;
  requestArgs: Record<string, unknown>;
  responsePreview: Record<string, unknown>;
}

```

## 6. Copy-Paste Prompts for Your Coding Agent

Run these four sequential prompts in Cursor / Claude Code to build the app cleanly:

### Prompt 1: Scaffold App & Dual-MCP Client Manager

> *"Initialize a Next.js 15 (App Router, TypeScript, Tailwind CSS) project called `squadtreat`. Install `@modelcontextprotocol/sdk`, `lucide-react`, and `zod`. Create `src/lib/mcp/client-manager.ts` implementing two singleton Streamable HTTP MCP clients (`foodClient` pointing to `https://mcp.swiggy.com/food` and `dineoutClient` pointing to `https://mcp.swiggy.com/dineout`) with OAuth 2.1 PKCE authentication on `http://localhost:3000`, token persistence to `.mcp-tokens.json`, a helper `extractMcpJson(result)` that prefers `result.structuredContent` over `JSON.parse(result.content[0].text)`, and a `trace-bus.ts` emitter that logs every tool call's server, toolName, latencyMs, requestArgs, and responsePreview."*

### Prompt 2: Build Parallel Dineout Scout & Food Feast Knapsack Agents

> *"Using `src/types/squadtreat.ts` from `prototype.md`, implement `src/lib/mcp/dineout-scout.ts` and `src/lib/mcp/food-feast-agent.ts`. `dineout-scout.ts` must call `search_restaurants_dineout`, `get_restaurant_details`, and `get_available_slots` for Raipur locations near NIT Raipur, returning two `HybridOption` objects (`DINEOUT_VALUE` and `DINEOUT_VIBE`) with stacked Dineout + Student Rewards pricing. `food-feast-agent.ts` must call `get_addresses`, `search_restaurants`, `get_restaurant_menu`, and `fetch_food_coupons`, run `src/lib/solvers/menu-knapsack.ts` to pick a balanced Veg/Non-Veg bundle under `maxPerHeadInr`, and return a `HOSTEL_FEAST` `HybridOption`. Include a `replay-vault.ts` fallback mode toggled by `USE_REPLAY_VAULT=true`."*

### Prompt 3: Build Multiplayer SSE Squad Room & Fair-Split Math

> *"Implement `src/lib/store/squad-store.ts`, `src/lib/solvers/fair-split.ts`, and API routes `/api/treat/generate`, `/api/treat/[id]/stream` (SSE), `/api/treat/[id]/vote`, and `/api/treat/[id]/execute`. When a friend verifies Student Rewards in `/vote`, dynamically recalculate the group discount bonus across all options and broadcast the updated state over SSE. In `/execute`, call `book_table` for Dineout winners or `flush_food_cart` -> `update_food_cart` -> `apply_food_coupon` -> `get_food_cart` for Food winners—never call `place_food_order`."*

### Prompt 4: Build Swiggy-Grade UI & MCP X-Ray Telemetry HUD

> *"Build the 4 screens in `prototype.md` using a clean Swiggy-inspired aesthetic (crisp white cards, `#FC8019` Swiggy Orange for Food MCP, `#60B246` Emerald for savings/verified badges, `#5D3FD3` Royal Purple for Dineout MCP). Include the persistent right-side `McpXRayDrawer` component subscribed to `trace-bus.ts` so every parallel Dineout and Food tool call animates live with latency badges and expandable JSON payloads."*

## 7. 2.5-Minute Winning Video Walkthrough Script

1. **0:00 – 0:25 | The NIT Raipur Insight:** Start on Screen 1 with the **MCP X-Ray Drawer** open. State your campus data: NIT Raipur students spend ₹3,500+ on group treats via messy WhatsApp chats while Raipur's 274 Dineout venues sit under-utilized. Submit a natural-language prompt: *"Placement treat for 8 friends near NIT Raipur tonight at 8 PM, 5 veg 3 non-veg, max ₹350/head."*

2. **0:25 – 1:10 | Split-Brain Dual-MCP Battle:** Watch the X-Ray Drawer light up as `DINEOUT MCP` and `FOOD MCP` execute 6+ tool calls in parallel. Highlight the 3 battle cards—showing how stacked Student Rewards + Dineout offers bring a Civil Lines / Samta Colony dinner down to **₹305/head** right beside a couponed **₹280/head** Hostel Feast bundle.

3. **1:10 – 1:55 | Multiplayer Squad Room & Viral Rewards Unlock:** Open `/treat/[id]/vote` in a side-by-side window. Have 2 friends join, set Veg/Non-Veg, and click **1-Tap Student Rewards Verify**—showing the Squad Unlock Meter hit 75% and live prices drop across both screens via SSE.

4. **1:55 – 2:30 | Live Swiggy Execution & Fair-Split Receipt:** Click **`Execute Winner on Swiggy MCP`**, show the live `book_table` confirmation (or populated `get_food_cart` checkout), point out the **No-Subsidy Veg/Non-Veg Fair-Split UPI Receipt**, and close by tying the flow to Slide 4's Dineout GMV and Student Rewards acquisition lift.
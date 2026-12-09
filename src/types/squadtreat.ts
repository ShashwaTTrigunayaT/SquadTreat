export type DietType = "VEG" | "NON_VEG";
export type DietaryTag = DietType | "SHARED";
export type PaymentSplitMode = "DUTCH" | "HOST_CAPPED";
export type Occasion = "Birthday" | "Placement" | "Farewell" | "Exam-End";
export type McpServerName = "DINEOUT" | "FOOD";
export type McpPhase = "DISCOVERY" | "OPTIMIZATION" | "EXECUTION";
export type McpCallStatus = "RUNNING" | "SUCCESS" | "ERROR";
export type OptionChannel = "DINEOUT" | "FOOD_DELIVERY";
export type OptionArchetype = "DINEOUT_VALUE" | "DINEOUT_VIBE" | "HOSTEL_FEAST" | "HYBRID_CURFEW_SPLIT";
export type MenuCategory = "STARTER" | "MAIN" | "BREAD_SIDE" | "DESSERT";
export type RoomStatus = "PLANNING" | "VOTING" | "EXECUTED";

export interface TreatBrief {
  id: string;
  rawPrompt?: string;
  occasion: Occasion;
  totalGuests: number;
  vegCount: number;
  nonVegCount: number;
  maxPerHeadInr: number;
  campusAnchor: string;
  hostelCount?: number;
  scheduledTime: string;
  splitMode: PaymentSplitMode;
  hostCapInr?: number;
  vibe?: string;
}

export interface SquadMember {
  id: string;
  name: string;
  avatar?: string;
  diet: DietType;
  isStudentRewardsVerified: boolean;
  verifiedEmail?: string;
  votedOptionId?: string;
  isHost?: boolean;
  joinedAt?: string;
}

export interface CuratedMenuItem {
  menuItemId?: string;
  variationId?: string;
  groupId?: string;
  name: string;
  category: MenuCategory;
  qty: number;
  diet: DietaryTag;
  unitPriceInr: number;
}

export interface HybridOption {
  optionId: string;
  channel: OptionChannel;
  archetype: OptionArchetype;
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
  withinBudget?: boolean;
  couponCode?: string;
  nutrition?: { calories: number; proteinG: number; carbsG: number; fatG: number };
  carbonKg?: number;
  slotId?: string;
  etaMinutes?: number;
  addressLabel?: string;
}

export interface McpTraceEvent {
  id: string;
  timestamp: string;
  server: McpServerName;
  toolName: string;
  phase: McpPhase;
  status: McpCallStatus;
  latencyMs: number;
  requestArgs: Record<string, unknown>;
  responsePreview: Record<string, unknown>;
  treatId?: string;
  simulated?: boolean;
}

export interface McpToolTrace {
  id: string;
  server: McpServerName;
  tool: string;
  mode: "REPLAY" | "LIVE";
  durationMs: number;
  argsSummary: Record<string, unknown>;
  responsePreview: Record<string, unknown>;
  status: McpCallStatus;
  phase: McpPhase;
  timestamp: string;
  totalCount?: number;
}

export interface ParallelRaceSummary {
  foodMs: number | null;
  dineoutMs: number | null;
  totalMs: number;
  foodToolCount: number;
  dineoutToolCount: number;
}

export interface EngineDineoutCandidate {
  restaurantId: string;
  name: string;
  locality: string;
  cuisines: string[];
  rating: number;
  costForTwoInr: number;
  prebookDiscount: number;
  vibeTags: string[];
  signatureDishes: {
    name: string;
    diet: DietaryTag;
    priceInr: number;
  }[];
  slotId: string | null;
  slotLabel: string | null;
  liveSlot?: {
    slotId: number;
    itemId: string;
    reservationTime: number;
  };
}

export interface EngineFoodSnapshot {
  restaurantId: string;
  restaurantName: string;
  locality: string;
  rating: number;
  etaMinutes: number;
  items: CuratedMenuItem[];
  itemsTotalInr: number;
  packagingAndGstInr: number;
  coupon: {
    code: string;
    label: string;
    discountInr: number;
  } | null;
  addressLabel: string;
  addressId?: string;
}

export interface TreatEngineSnapshot {
  dineout: EngineDineoutCandidate[];
  food: EngineFoodSnapshot | null;
}

export interface FairSplitMemberShare {
  memberId: string;
  name: string;
  diet: DietType;
  channel?: OptionChannel;
  baseShareInr: number;
  payableInr: number;
  paidByHost: boolean;
  upiLink: string | null;
}

export interface FairSplitResult {
  sharedPoolInr: number;
  vegPoolInr: number;
  nonVegPoolInr: number;
  vegPerHeadInr: number;
  nonVegPerHeadInr: number;
  avgPerHeadInr: number;
  totalNetInr: number;
  hostPaysInr: number;
  hostCapApplied: boolean;
  members: FairSplitMemberShare[];
}

export interface TreatExecutionResult {
  mode: OptionChannel;
  optionId: string;
  reference: string;
  headline: string;
  details: Record<string, unknown>;
  executedAt: string;
  fairSplit: FairSplitResult;
}

export interface TreatRoom {
  id: string;
  brief: TreatBrief;
  options: HybridOption[];
  members: SquadMember[];
  engine: TreatEngineSnapshot;
  execution: TreatExecutionResult | null;
  status: RoomStatus;
  createdAt: string;
  updatedAt: string;
  version: number;
  traces?: McpToolTrace[];
  parallelRace?: ParallelRaceSummary;
}

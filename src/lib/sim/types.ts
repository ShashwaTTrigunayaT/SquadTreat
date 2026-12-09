export type SourceTag = "survey" | "mcp" | "public" | "assumption";

export interface AssumptionField {
  min: number;
  max: number;
  default: number;
  tag: SourceTag;
  note: string;
}

export interface Assumptions {
  studentsOnCampus: number;
  hostelShare: number;
  treatsPerStudentPerMonth: number;
  avgSquadSize: number;
  dineOutShareBaseline: number;
  adoptionRate: number;
  convoyWindowMin: number;
  maxOrdersPerConvoy: number;
  costPerRiderTripInr: number;
  deliveryFeePerOrderInr: number;
  decisionMinutesOff: number;
  decisionMinutesOn: number;
  peakStartHour: number;
  peakEndHour: number;
  seed: number;
}

export type AssumptionMeta = Record<keyof Assumptions, AssumptionField>;

export interface CampusNode {
  id: string;
  name: string;
  kind: string;
  lat: number;
  lng: number;
  populationShare: number;
}

export interface Venue {
  id: string;
  name: string;
  lat: number;
  lng: number;
  rating: number;
  costForTwoInr: number;
  channel: "DINEOUT" | "FOOD_DELIVERY";
  slots: { hour: number; capacity: number }[];
  source: "live" | "cached";
  fetchedAt: string;
  imageUrl?: string | null;
}

export interface Squad {
  id: number;
  originNodeId: string;
  size: number;
  vegCount: number;
  nonVegCount: number;
  startTimeMin: number; // minutes from 18:00
  hostel: boolean;
  gateDeadlineMin: number | null; // minutes from 18:00
}

export interface PolicyResult {
  squadsServed: number;
  studentRewardsActivations: number;
  seatsFilledOffPeak: number;
  seatsFilledTotal: number;
  riderTrips: number;
  avgDeliveryCostPerOrder: number;
  avgDecisionMinutes: number;
  timeline: TimelineEvent[];
  squads: Squad[];
}

export interface TimelineEvent {
  t: number; // minutes from 18:00
  type: "squad-formed" | "decision" | "venue-visit" | "delivery-trip" | "convoy";
  squadId: number;
  originNodeId: string;
  venueId?: string;
  channel: "DINEOUT" | "FOOD_DELIVERY";
  count: number;
  gateId?: string;
}

export interface SimOutputs {
  off: PolicyResult;
  on: PolicyResult;
  riderTripsSaved: number;
  offPeakSeatsGained: number;
  deliveryCostSavedInr: number;
  minutesSavedPerSquad: number;
}

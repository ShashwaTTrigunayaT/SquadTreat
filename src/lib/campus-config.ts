// Campus facts calibrated from SquadTreat.csv (n = 500 NIT Raipur students).

export const CAMPUS_CONFIG = {
  name: "NIT Raipur",
  latitude: 21.2497,
  longitude: 81.6069,
  gateCloseHour: 22,
  gateCloseMinute: 0,
  hostelDeliveryCutoffHour: 21,
  hostelDeliveryCutoffMinute: 30,
  surveySampleSize: 500,
  surveyMedians: {
    hostelShare: 0.778,
    avgSquadSize: 6.43,
    avgSpendPerHeadInr: 260,
    decisionMinutesOff: 27.7,
    treatsPerMonth: 1.8,
    maxWaitMinutes: 36,
  },
  hostels: [
    "Sirpur Hostel (Block A)",
    "Mainpat Hostel (Block B)",
    "Chitrakot Hostel (Block C)",
    "Malhar Hostel (Block D)",
    "Kotumsar Hostel (Block E)",
    "Tirathgarh Hostel (Block F)",
    "Mahanadi Girls Hostel",
    "Indravati Girls Hostel",
  ],
  anchors: [
    "NIT Raipur Gate 1",
    "Sirpur Hostel (Block A)",
    "Mainpat Hostel (Block B)",
    "Malhar Hostel (Block D)",
    "Kota",
    "Amanaka",
    "Samta Colony",
    "Daganiya",
  ],
  demoScenarios: [
    {
      name: "Fast Food & Cafe · Sirpur (Block A)",
      prompt: "Fast Food & Cafe treat for 6 from Sirpur Hostel (Block A) under ₹260 each, 4 veg 2 non-veg",
      hostelCount: 5,
    },
    {
      name: "North Indian · Mainpat (Block B)",
      prompt: "North Indian dinner for 7 at Mainpat Hostel (Block B), 5 veg 2 non-veg, ₹260/head",
      hostelCount: 5,
    },
    {
      name: "Pizza · Kota & Amanaka",
      prompt: "Pizza treat for 6 at Kota and Amanaka, budget ₹260/head, host pays ₹1000",
      hostelCount: 2,
    },
  ],
} as const;

export function gateCloseMinutes(): number {
  return CAMPUS_CONFIG.gateCloseHour * 60 + CAMPUS_CONFIG.gateCloseMinute;
}

export function hostelCutoffMinutes(): number {
  return CAMPUS_CONFIG.hostelDeliveryCutoffHour * 60 + CAMPUS_CONFIG.hostelDeliveryCutoffMinute;
}

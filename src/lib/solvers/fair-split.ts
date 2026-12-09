import type {
  CuratedMenuItem,
  DietType,
  FairSplitMemberShare,
  OptionChannel,
  FairSplitResult,
  PaymentSplitMode,
  SquadMember,
} from "@/types/squadtreat";

export const DEFAULT_UPI_VPA = "squadtreat@upi";
const DEFAULT_HOST_CAP_INR = 2000;

interface SplitPools {
  shared: number;
  veg: number;
  nonVeg: number;
}

export interface FairSplitInput {
  items: CuratedMenuItem[];
  netTotalInr: number;
  brief: {
    totalGuests: number;
    vegCount: number;
    nonVegCount: number;
    splitMode: PaymentSplitMode;
    hostCapInr?: number;
  };
  members: SquadMember[];
  upiVpa?: string;
  paymentNote?: string;
  memberChannels?: Record<string, OptionChannel>;
}

export function poolsFromItems(items: CuratedMenuItem[]): SplitPools {
  let shared = 0;
  let veg = 0;
  let nonVeg = 0;
  for (const item of items) {
    const cost = item.qty * item.unitPriceInr;
    if (item.diet === "SHARED") shared += cost;
    else if (item.diet === "VEG") veg += cost;
    else nonVeg += cost;
  }
  if (shared + veg + nonVeg <= 0) return { shared: 1, veg: 0, nonVeg: 0 };
  return { shared, veg, nonVeg };
}

export function buildUpiLink(params: {
  vpa: string;
  payeeName?: string;
  amountInr: number;
  note: string;
}): string {
  const query = new URLSearchParams();
  query.set("pa", params.vpa);
  query.set("pn", params.payeeName ?? "SquadTreat");
  query.set("am", params.amountInr.toFixed(2));
  query.set("cu", "INR");
  query.set("tn", params.note);
  return `upi://pay?${query.toString()}`;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Dish-level no-subsidy split: shared dishes split equally, diet-specific
 * dishes split only among that diet group, with an optional host cap.
 */
export function computeFairSplit(input: FairSplitInput): FairSplitResult {
  const guests = Math.max(1, input.brief.totalGuests);
  const pools = poolsFromItems(input.items);
  const totalWeight = pools.shared + pools.veg + pools.nonVeg;
  const netTotal = Math.max(0, input.netTotalInr);

  let sharedCost = totalWeight > 0 ? netTotal * (pools.shared / totalWeight) : 0;
  let vegCost = totalWeight > 0 ? netTotal * (pools.veg / totalWeight) : 0;
  let nonVegCost = totalWeight > 0 ? netTotal * (pools.nonVeg / totalWeight) : 0;

  if (input.brief.vegCount <= 0) {
    sharedCost += vegCost;
    vegCost = 0;
  }
  if (input.brief.nonVegCount <= 0) {
    sharedCost += nonVegCost;
    nonVegCost = 0;
  }

  const sharedPerHead = sharedCost / guests;
  const vegPerHead =
    input.brief.vegCount > 0 ? sharedPerHead + vegCost / input.brief.vegCount : 0;
  const nonVegPerHead =
    input.brief.nonVegCount > 0
      ? sharedPerHead + nonVegCost / input.brief.nonVegCount
      : 0;

  const shareFor = (diet: DietType): number => {
    if (diet === "VEG") {
      return input.brief.vegCount > 0 ? vegPerHead : nonVegPerHead;
    }
    return input.brief.nonVegCount > 0 ? nonVegPerHead : vegPerHead;
  };

  const host = input.members.find((member) => member.isHost) ?? null;
  const hostCap = input.brief.hostCapInr ?? DEFAULT_HOST_CAP_INR;
  const joinedBaseTotal = input.members.reduce(
    (sum, member) => sum + shareFor(member.diet),
    0
  );

  const memberShares: FairSplitMemberShare[] = [];
  let hostPays = 0;
  let hostCapApplied = false;

  const note = input.paymentNote ?? "SquadTreat settle-up";

  if (
    input.brief.splitMode === "HOST_CAPPED" &&
    host &&
    joinedBaseTotal > 0
  ) {
    hostPays = Math.min(hostCap, joinedBaseTotal);
    hostCapApplied = hostPays < joinedBaseTotal - 0.01;
    const remaining = Math.max(0, joinedBaseTotal - hostPays);
    const others = input.members.filter((member) => !member.isHost);
    const othersBase = others.reduce(
      (sum, member) => sum + shareFor(member.diet),
      0
    );

    for (const member of input.members) {
      const baseShare = shareFor(member.diet);
      if (member.isHost) {
        memberShares.push({
          memberId: member.id,
          name: member.name,
          diet: member.diet,
          channel: input.memberChannels?.[member.id],
          baseShareInr: round2(baseShare),
          payableInr: round2(hostPays),
          paidByHost: true,
          upiLink: null,
        });
        continue;
      }
      const payable =
        othersBase > 0 ? remaining * (baseShare / othersBase) : 0;
      memberShares.push({
        memberId: member.id,
        name: member.name,
        diet: member.diet,
        baseShareInr: round2(baseShare),
        payableInr: round2(payable),
        paidByHost: false,
        upiLink:
          payable > 0.5
            ? buildUpiLink({
                vpa: input.upiVpa ?? DEFAULT_UPI_VPA,
                amountInr: payable,
                note,
              })
            : null,
      });
    }
  } else {
    for (const member of input.members) {
      const payable = shareFor(member.diet);
      memberShares.push({
        memberId: member.id,
        name: member.name,
        diet: member.diet,
        channel: input.memberChannels?.[member.id],
        baseShareInr: round2(payable),
        payableInr: round2(payable),
        paidByHost: false,
        upiLink:
          payable > 0.5
            ? buildUpiLink({
                vpa: input.upiVpa ?? DEFAULT_UPI_VPA,
                amountInr: payable,
                note,
              })
            : null,
      });
    }
    hostPays = host ? shareFor(host.diet) : 0;
  }

  return {
    sharedPoolInr: round2(sharedCost),
    vegPoolInr: round2(vegCost),
    nonVegPoolInr: round2(nonVegCost),
    vegPerHeadInr: round2(vegPerHead),
    nonVegPerHeadInr: round2(nonVegPerHead),
    avgPerHeadInr: round2(netTotal / guests),
    totalNetInr: round2(netTotal),
    hostPaysInr: round2(hostPays),
    hostCapApplied,
    members: memberShares,
  };
}

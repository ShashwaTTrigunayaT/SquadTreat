import { NextResponse } from "next/server";
import type {
  HybridOption,
  TreatExecutionResult,
} from "@/types/squadtreat";
import { getRoom, mutateRoom } from "@/lib/store/squad-store";
import { computeFairSplit } from "@/lib/solvers/fair-split";
import { callMcpTool, isReplayMode } from "@/lib/mcp/client-manager";
import { asArray, asString } from "@/lib/mcp/payload-utils";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function tallyVotes(
  members: { votedOptionId?: string }[]
): Map<string, number> {
  const tally = new Map<string, number>();
  for (const member of members) {
    if (!member.votedOptionId) continue;
    tally.set(member.votedOptionId, (tally.get(member.votedOptionId) ?? 0) + 1);
  }
  return tally;
}

function pickWinner(
  room: NonNullable<Awaited<ReturnType<typeof getRoom>>>,
  requestedOptionId: string | null
): HybridOption | null {
  if (requestedOptionId) {
    const requested = room.options.find(
      (option) => option.optionId === requestedOptionId
    );
    if (requested) return requested;
  }

  const tally = tallyVotes(room.members);
  const leader = [...tally.entries()].sort((a, b) => b[1] - a[1])[0];
  if (leader) {
    const voted = room.options.find((option) => option.optionId === leader[0]);
    if (voted) return voted;
  }

  return [...room.options].sort(
    (a, b) => a.avgPerHeadInr - b.avgPerHeadInr
  )[0] ?? null;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const room = await getRoom(id);
  if (!room) {
    return NextResponse.json({ error: "Treat room not found" }, { status: 404 });
  }
  if (room.execution) {
    return NextResponse.json({ room });
  }

  const body = (await request.json().catch(() => ({}))) as {
    optionId?: unknown;
    confirmLiveBooking?: unknown;
  };
  const requestedOptionId =
    typeof body.optionId === "string" ? body.optionId : null;
  const allowLiveBooking =
    (process.env.ALLOW_LIVE_BOOKING ?? "false").trim().toLowerCase() ===
      "true" && body.confirmLiveBooking === true;
  const winner = pickWinner(room, requestedOptionId);

  if (!winner) {
    return NextResponse.json(
      { error: "No treat option is available to execute." },
      { status: 422 }
    );
  }

  const fairSplit = computeFairSplit({
    items: winner.items,
    netTotalInr: winner.netTotalInr,
    brief: room.brief,
    members: room.members,
    upiVpa: process.env.UPI_DEMO_VPA,
    paymentNote: `SquadTreat ${room.id}`,
  });

  try {
    let execution: TreatExecutionResult;

    if (winner.channel === "DINEOUT") {
      const meta = winner.rawMetadata ?? {};
      const liveSlot = meta.liveSlot as
        | { slotId: number; itemId: string; reservationTime: number }
        | undefined;
      const lat =
        typeof meta.latitude === "number" ? meta.latitude : 21.2497;
      const lng =
        typeof meta.longitude === "number" ? meta.longitude : 81.6069;

      // Safety: never create a real reservation unless live booking is explicitly
      // enabled AND the host confirmed it. (No MCP cancel tool exists.)
      const canBookLive = !isReplayMode() && Boolean(liveSlot) && allowLiveBooking;

      if (canBookLive && liveSlot) {
        const booking = await callMcpTool(
          "DINEOUT",
          "book_table",
          {
            restaurantId: winner.restaurantId,
            slotId: liveSlot.slotId,
            itemId: liveSlot.itemId,
            reservationTime: liveSlot.reservationTime,
            guestCount: room.brief.totalGuests,
            latitude: lat,
            longitude: lng,
            paymentMethod: "Cash",
          },
          { treatId: room.id, phase: "EXECUTION" }
        );
        execution = {
          mode: "DINEOUT",
          optionId: winner.optionId,
          reference: asString(booking.orderId ?? booking.booking_id, "DT-LIVE"),
          headline: `Table confirmed at ${winner.restaurantName}`,
          details: booking,
          executedAt: new Date().toISOString(),
          fairSplit,
        };
      } else {
        const booking = await callMcpTool(
          "DINEOUT",
          "book_table",
          {
            restaurant_id: winner.restaurantId,
            slot_id: winner.slotId ?? "slot_live",
            guests: room.brief.totalGuests,
            guest_name: "SquadTreat Host",
          },
          { treatId: room.id, phase: "EXECUTION" }
        );
        execution = {
          mode: "DINEOUT",
          optionId: winner.optionId,
          reference: asString(booking.orderId ?? booking.booking_id, "DT-DEMO"),
          headline: `Table confirmed at ${winner.restaurantName} (replay/demo — no real reservation made)`,
          details: booking,
          executedAt: new Date().toISOString(),
          fairSplit,
        };
      }
    } else {
      const addressId =
        typeof winner.rawMetadata.addressId === "string"
          ? winner.rawMetadata.addressId
          : undefined;

      const flush = await callMcpTool(
        "FOOD",
        "flush_food_cart",
        isReplayMode()
          ? {
              restaurant_id: winner.restaurantId,
              ...(addressId ? { address_id: addressId } : {}),
            }
          : {},
        { treatId: room.id, phase: "EXECUTION" }
      );
      const cartId = asString(flush.cart_id);

      const items = winner.items
        .filter((item) => Boolean(item.menuItemId))
        .map((item) => ({
          menu_item_id: item.menuItemId,
          variation_id: item.variationId ?? "",
          group_id: item.groupId ?? "",
          qty: item.qty,
        }));

      if (isReplayMode()) {
        if (!cartId) throw new Error("Swiggy Food did not return a cart id.");
        await callMcpTool(
          "FOOD",
          "update_food_cart",
          { cart_id: cartId, items },
          { treatId: room.id, phase: "EXECUTION" }
        );

        if (winner.couponCode) {
          await callMcpTool(
            "FOOD",
            "apply_food_coupon",
            { cart_id: cartId, coupon_code: winner.couponCode },
            { treatId: room.id, phase: "EXECUTION" }
          );
        }

        const cart = await callMcpTool(
          "FOOD",
          "get_food_cart",
          { cart_id: cartId },
          { treatId: room.id, phase: "EXECUTION" }
        );

        const cartItems = asArray(cart.items).length;
        execution = {
          mode: "FOOD_DELIVERY",
          optionId: winner.optionId,
          reference: cartId,
          headline: `Verified Swiggy cart ready from ${winner.restaurantName}`,
          details: { ...cart, items_in_cart: cartItems },
          executedAt: new Date().toISOString(),
          fairSplit,
        };
      } else {
        if (!addressId) {
          throw new Error("Live Swiggy cart requires a saved addressId.");
        }
        const liveItems = winner.items
          .filter((item) => Boolean(item.menuItemId))
          .map((item) => ({
            menu_item_id: item.menuItemId,
            quantity: item.qty,
          }));

        const updated = await callMcpTool(
          "FOOD",
          "update_food_cart",
          {
            restaurantId: winner.restaurantId,
            cartItems: liveItems,
            addressId,
            restaurantName: winner.restaurantName,
          },
          { treatId: room.id, phase: "EXECUTION" }
        );

        if (winner.couponCode) {
          await callMcpTool(
            "FOOD",
            "apply_food_coupon",
            { couponCode: winner.couponCode, addressId },
            { treatId: room.id, phase: "EXECUTION" }
          );
        }

        const cart = await callMcpTool(
          "FOOD",
          "get_food_cart",
          { addressId, restaurantName: winner.restaurantName },
          { treatId: room.id, phase: "EXECUTION" }
        );

        const ref =
          asString((cart as Record<string, unknown>).cart_id) ||
          asString((updated as Record<string, unknown>).cart_id) ||
          "LIVE-CART";
        execution = {
          mode: "FOOD_DELIVERY",
          optionId: winner.optionId,
          reference: ref,
          headline: `Verified Swiggy cart ready from ${winner.restaurantName}`,
          details: cart,
          executedAt: new Date().toISOString(),
          fairSplit,
        };
      }
    }

    const updated = await mutateRoom(id, (draft) => {
      draft.execution = execution;
      draft.status = "EXECUTED";
    });

    return NextResponse.json({ room: updated, execution });
  } catch (error) {
    console.error("[api/treat/execute] failed", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Swiggy execution failed. No paid order was placed.",
      },
      { status: 500 }
    );
  }
}

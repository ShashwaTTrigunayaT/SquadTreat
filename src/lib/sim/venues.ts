import fs from "node:fs";
import path from "node:path";
import { getMongoDb } from "@/lib/mongo";
import { REPLAY_DINEOUT_RESTAURANTS, REPLAY_FOOD_RESTAURANTS } from "@/lib/mcp/replay-data";
import { pickVenuePhoto } from "@/lib/photo-catalog";
import type { Venue } from "./types";

interface Geo { name: string; lat: number; lng: number; locality?: string }

function swiggyImageUrl(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const s = raw.trim();
  if (s.startsWith("http://") || s.startsWith("https://")) return s;
  return `https://media-assets.swiggy.com/swiggy/image/upload/fl_lossy,f_auto,q_auto,w_480,h_320,c_fill/${s.replace(/^\/+/, "")}`;
}

function extractImageUrl(r: Record<string, unknown> | null | undefined): string | null {
  if (!r) return null;
  const direct =
    r.imageUrl ??
    r.image_url ??
    r.coverImage ??
    r.cover_image ??
    r.thumbnail ??
    r.cloudinaryImageId ??
    r.imageId ??
    r.logo;
  const directUrl = swiggyImageUrl(direct);
  if (directUrl) return directUrl;

  if (typeof r.image === "string") return swiggyImageUrl(r.image);
  if (r.image && typeof r.image === "object") {
    const imgObj = r.image as Record<string, unknown>;
    const u = swiggyImageUrl(imgObj.url ?? imgObj.imageUrl ?? imgObj.id);
    if (u) return u;
  }
  const arr = Array.isArray(r.images) ? r.images : Array.isArray(r.media) ? r.media : [];
  if (arr.length > 0) {
    const first = arr[0];
    if (typeof first === "string") return swiggyImageUrl(first);
    if (first && typeof first === "object") {
      const fObj = first as Record<string, unknown>;
      const u = swiggyImageUrl(fObj.url ?? fObj.imageUrl ?? fObj.image_url ?? fObj.id);
      if (u) return u;
    }
  }
  return null;
}

const RAIPUR_AREA_CENTERS: Array<[string, number, number]> = [
  ["samta", 21.2465, 81.6095],
  ["tatibandh", 21.2585, 81.5765],
  ["civil lines", 21.256, 81.629],
  ["kota", 21.2535, 81.5985],
  ["dharsiwa", 21.262, 81.615],
  ["devendra", 21.2435, 81.6255],
  ["moudhapara", 21.2495, 81.635],
  ["shankar", 21.246, 81.651],
  ["baijnathpara", 21.2445, 81.6365],
  ["city centre", 21.2455, 81.6445],
  ["pandri", 21.248, 81.618],
  ["amanaka", 21.2505, 81.592],
  ["aminpara", 21.2425, 81.6295],
  ["phool chowk", 21.2488, 81.6295],
  ["ge road", 21.249, 81.611],
  ["g e road", 21.249, 81.611],
  ["mfc", 21.2468, 81.621],
  ["mahaveer", 21.236, 81.6435],
  ["fafadih", 21.2575, 81.634],
  ["ramsagar", 21.253, 81.622],
  ["sadar", 21.245, 81.6335],
  ["bhatagaon", 21.229, 81.626],
  ["katora", 21.2405, 81.637],
  ["telibandha", 21.2415, 81.633],
  ["marine drive", 21.241, 81.641],
];

function coordsForArea(name: string, areaName: unknown): { lat: number; lng: number } {
  const area = String(areaName ?? "").trim().toLowerCase();
  let baseLat = 21.2497;
  let baseLng = 81.605;
  for (const [key, lat, lng] of RAIPUR_AREA_CENTERS) {
    if (area.includes(key)) {
      baseLat = lat;
      baseLng = lng;
      break;
    }
  }
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const u1 = ((h >>> 0) % 1000) / 1000 - 0.5;
  const u2 = (((h >>> 10) >>> 0) % 1000) / 1000 - 0.5;
  return {
    lat: baseLat + u1 * 0.0045,
    lng: baseLng + u2 * 0.0055,
  };
}

function loadGeo(): Geo[] {
  try {
    const p = path.join(process.cwd(), "data", "venue-geo.json");
    return JSON.parse(fs.readFileSync(p, "utf8")) as Geo[];
  } catch {
    return [];
  }
}

export async function loadSimVenues(): Promise<Venue[]> {
  const geo = loadGeo();
  const geoMap = new Map(geo.map((g) => [g.name.toLowerCase(), g]));
  const venues: Venue[] = [];
  const seen = new Set<string>();

  try {
    const db = await getMongoDb();
    const rooms = await db.collection("rooms").find({}).sort({ updatedAt: -1 }).limit(10).toArray();
    for (const room of rooms as any[]) {
      const dine = room?.engine?.dineout ?? [];
      for (const d of dine) {
        const name = String(d.name ?? d.restaurantName ?? "");
        if (!name || seen.has(name)) continue;
        const g = geoMap.get(name.toLowerCase());
        const lat = Number.isFinite(Number(d.lat)) ? Number(d.lat) : g?.lat;
        const lng = Number.isFinite(Number(d.lng)) ? Number(d.lng) : g?.lng;
        if (lat == null || lng == null) continue;
        seen.add(name);
        const slotHour = d.slotLabel ? parseInt(String(d.slotLabel).split(":")[0], 10) : 19;
        const hour = Number.isFinite(slotHour) ? (slotHour < 12 ? slotHour + 12 : slotHour) : 19;
        venues.push({
          id: String(d.restaurantId ?? name),
          name,
          lat,
          lng,
          rating: Number(d.rating ?? 4),
          costForTwoInr: Number(d.costForTwoInr ?? 1000),
          channel: "DINEOUT",
          slots: [{ hour, capacity: 20 }],
          source: "cached",
          fetchedAt: String(room.updatedAt ?? new Date().toISOString()),
        });
      }
      const food = room?.engine?.food;
      if (food?.restaurantName && !seen.has(food.restaurantName)) {
        const g = geoMap.get(String(food.restaurantName).toLowerCase());
        if (g) {
          seen.add(food.restaurantName);
          venues.push({
            id: String(food.restaurantId ?? food.restaurantName),
            name: String(food.restaurantName),
            lat: g.lat,
            lng: g.lng,
            rating: Number(food.rating ?? 4),
            costForTwoInr: Number(food.itemsTotalInr ?? 800),
            channel: "FOOD_DELIVERY",
            slots: [],
            source: "cached",
            fetchedAt: String(room.updatedAt ?? new Date().toISOString()),
          });
        }
      }
    }
    const ps = await db.collection("partner_snapshots").findOne({ key: "default" });
    if (ps?.restaurantName && !seen.has(ps.restaurantName)) {
      const g = geoMap.get(String(ps.restaurantName).toLowerCase());
      if (g) {
        seen.add(ps.restaurantName);
        venues.push({
          id: String(ps.restaurantName),
          name: String(ps.restaurantName),
          lat: g.lat,
          lng: g.lng,
          rating: 4.2,
          costForTwoInr: 1600,
          channel: "DINEOUT",
          slots: [],
          source: "cached",
          fetchedAt: String(ps.fetchedAt ?? new Date().toISOString()),
        });
      }
    }

    // Also load real Swiggy MCP discovery restaurants cached in mcp_cache
    const mcpDocs = await db
      .collection("mcp_cache")
      .find({ tool: { $in: ["search_restaurants_dineout", "search_restaurants"] } })
      .sort({ updatedAt: -1 })
      .limit(100)
      .toArray();
    for (const doc of mcpDocs as any[]) {
      const list = Array.isArray(doc?.payload?.restaurants) ? doc.payload.restaurants : [];
      const isDineout = doc?.tool === "search_restaurants_dineout";
      for (const r of list) {
        const name = String(r?.name ?? r?.restaurant_name ?? "").trim();
        if (!name) continue;
        const imgUrl = extractImageUrl(r as Record<string, unknown>);
        if (seen.has(name)) {
          if (imgUrl) {
            const existing = venues.find((v) => v.name.toLowerCase() === name.toLowerCase());
            if (existing && !existing.imageUrl) existing.imageUrl = imgUrl;
          }
          continue;
        }
        const g = geoMap.get(name.toLowerCase());
        const latVal = Number(r?.lat ?? r?.latitude ?? r?.location?.lat);
        const lngVal = Number(r?.lng ?? r?.longitude ?? r?.location?.lng ?? r?.lon);
        const areaCoords = coordsForArea(name, r?.areaName ?? r?.locality ?? r?.area);
        const lat = Number.isFinite(latVal) && latVal !== 0 ? latVal : (g?.lat ?? areaCoords.lat);
        const lng = Number.isFinite(lngVal) && lngVal !== 0 ? lngVal : (g?.lng ?? areaCoords.lng);
        seen.add(name);
        const rawRating = typeof r?.rating === "object" ? r.rating?.value : r?.avgRating ?? r?.rating;
        const costMatch = String(r?.costForTwo ?? r?.cost_for_two ?? "").match(/(\d+)/);
        venues.push({
          id: String(r?.id ?? r?.restaurant_id ?? r?.rid ?? name),
          name,
          lat,
          lng,
          rating: Number(rawRating) || 4.1,
          costForTwoInr: costMatch ? Number(costMatch[1]) : 800,
          channel: isDineout ? "DINEOUT" : "FOOD_DELIVERY",
          slots: isDineout ? [{ hour: 19, capacity: 16 }, { hour: 20, capacity: 16 }] : [],
          source: "live",
          fetchedAt: String(doc.fetchedAt ?? doc.updatedAt ?? ""),
          imageUrl: imgUrl ?? undefined,
        });
      }
    }
  } catch {
    // fall through
  }

  for (const d of REPLAY_DINEOUT_RESTAURANTS) {
    if (seen.has(d.name)) continue;
    const g = geoMap.get(d.name.toLowerCase());
    if (!g) continue;
    seen.add(d.name);
    const slots = (d.slots ?? []).map((s) => {
      const parsed = parseInt(String(s).split(":")[0], 10);
      const hour = Number.isFinite(parsed) ? (parsed < 12 ? parsed + 12 : parsed) : 19;
      return { hour, capacity: 16 };
    });
    venues.push({
      id: d.restaurantId,
      name: d.name,
      lat: g.lat,
      lng: g.lng,
      rating: d.rating,
      costForTwoInr: d.costForTwoInr,
      channel: "DINEOUT",
      slots: slots.length ? slots : [{ hour: 19, capacity: 16 }, { hour: 20, capacity: 16 }],
      source: "cached",
      fetchedAt: "",
    });
  }

  for (const f of REPLAY_FOOD_RESTAURANTS) {
    if (seen.has(f.name)) continue;
    const g = geoMap.get(f.name.toLowerCase());
    if (!g) continue;
    seen.add(f.name);
    venues.push({
      id: f.restaurantId,
      name: f.name,
      lat: g.lat,
      lng: g.lng,
      rating: f.rating,
      costForTwoInr: 600,
      channel: "FOOD_DELIVERY",
      slots: [],
      source: "cached",
      fetchedAt: "",
    });
  }

  const usedVenuePhotos = new Set<string>();
  for (const v of venues) {
    if (v.imageUrl) {
      usedVenuePhotos.add(v.imageUrl);
    } else {
      v.imageUrl = pickVenuePhoto(v.name, usedVenuePhotos);
    }
  }

  return venues;
}

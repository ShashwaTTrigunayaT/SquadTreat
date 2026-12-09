// Real Raipur arterial & neighborhood street network graph for instant, zero-latency
// road-following routing between restaurants and NIT Raipur campus nodes.

export type LngLat = [number, number];

interface RoadNode {
  id: string;
  coord: LngLat;
}

const ROAD_NODES: RoadNode[] = [
  // GE Road (NH-53) West -> East
  { id: "tatibandh", coord: [81.5765, 21.2585] },
  { id: "aiims", coord: [81.5845, 21.2555] },
  { id: "amanaka", coord: [81.592, 21.2525] },
  { id: "nit-west", coord: [81.5995, 21.2508] },
  { id: "nit-gate1", coord: [81.605, 21.2497] },
  { id: "ge-samta", coord: [81.611, 21.249] },
  { id: "amapara", coord: [81.6175, 21.2486] },
  { id: "azad-chowk", coord: [81.623, 21.2485] },
  { id: "phool-chowk", coord: [81.6295, 21.2488] },
  { id: "jaistambh", coord: [81.6345, 21.2465] },
  { id: "ghadi-chowk", coord: [81.6385, 21.2442] },
  { id: "telibandha", coord: [81.6425, 21.2412] },

  // Kota / Ramnagar / Gudhiyari (North of GE Road)
  { id: "kota-chowk", coord: [81.5985, 21.2538] },
  { id: "kota-north", coord: [81.6015, 21.2585] },
  { id: "ramnagar", coord: [81.6085, 21.2565] },
  { id: "gudhiyari", coord: [81.6165, 21.261] },

  // Samta Colony / Choubey Colony
  { id: "samta-mid", coord: [81.6095, 21.2455] },
  { id: "samta-south", coord: [81.608, 21.2415] },
  { id: "choubey", coord: [81.6155, 21.2435] },

  // Station / Fafadih / Devendra Nagar / Pandri
  { id: "fafadih", coord: [81.6285, 21.2575] },
  { id: "station", coord: [81.6295, 21.254] },
  { id: "devendra-w", coord: [81.622, 21.2445] },
  { id: "devendra-e", coord: [81.631, 21.2435] },
  { id: "pandri-w", coord: [81.639, 21.251] },
  { id: "pandri-e", coord: [81.6465, 21.2485] },
  { id: "shankar-nagar", coord: [81.6515, 21.246] },

  // Civil Lines / Katora Talab / Ring Road South
  { id: "civil-lines", coord: [81.636, 21.2525] },
  { id: "katora-talab", coord: [81.6375, 21.2405] },
  { id: "mahaveer", coord: [81.6435, 21.236] },
  { id: "bhatagaon", coord: [81.625, 21.231] },
  { id: "ring-west", coord: [81.592, 21.239] },
];

const EDGES: Array<[string, string]> = [
  // GE Road spine
  ["tatibandh", "aiims"],
  ["aiims", "amanaka"],
  ["amanaka", "nit-west"],
  ["nit-west", "nit-gate1"],
  ["nit-gate1", "ge-samta"],
  ["ge-samta", "amapara"],
  ["amapara", "azad-chowk"],
  ["azad-chowk", "phool-chowk"],
  ["phool-chowk", "jaistambh"],
  ["jaistambh", "ghadi-chowk"],
  ["ghadi-chowk", "telibandha"],

  // Kota & North links
  ["nit-west", "kota-chowk"],
  ["nit-gate1", "kota-chowk"],
  ["kota-chowk", "kota-north"],
  ["kota-north", "ramnagar"],
  ["ramnagar", "ge-samta"],
  ["ramnagar", "gudhiyari"],
  ["gudhiyari", "fafadih"],

  // Samta & Choubey
  ["ge-samta", "samta-mid"],
  ["samta-mid", "samta-south"],
  ["samta-mid", "choubey"],
  ["choubey", "amapara"],
  ["choubey", "devendra-w"],
  ["samta-south", "ring-west"],
  ["ring-west", "amanaka"],

  // Station / Fafadih / Pandri / Civil Lines
  ["phool-chowk", "station"],
  ["station", "fafadih"],
  ["jaistambh", "civil-lines"],
  ["civil-lines", "pandri-w"],
  ["pandri-w", "pandri-e"],
  ["pandri-e", "shankar-nagar"],
  ["shankar-nagar", "telibandha"],
  ["ghadi-chowk", "pandri-w"],
  ["azad-chowk", "devendra-w"],
  ["devendra-w", "devendra-e"],
  ["devendra-e", "ghadi-chowk"],
  ["devendra-e", "katora-talab"],
  ["katora-talab", "telibandha"],
  ["katora-talab", "mahaveer"],
  ["mahaveer", "telibandha"],
  ["devendra-w", "bhatagaon"],
  ["bhatagaon", "samta-south"],
];

const NODE_MAP = new Map(ROAD_NODES.map((n) => [n.id, n.coord]));
const ADJ = new Map<string, Array<{ to: string; dist: number }>>();

function distSq(a: LngLat, b: LngLat): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  return dx * dx + dy * dy;
}

for (const n of ROAD_NODES) ADJ.set(n.id, []);
for (const [a, b] of EDGES) {
  const ca = NODE_MAP.get(a);
  const cb = NODE_MAP.get(b);
  if (!ca || !cb) continue;
  const d = Math.hypot(ca[0] - cb[0], ca[1] - cb[1]);
  ADJ.get(a)!.push({ to: b, dist: d });
  ADJ.get(b)!.push({ to: a, dist: d });
}

function nearestRoadNode(pt: LngLat): string {
  let best = ROAD_NODES[0].id;
  let bestD = Infinity;
  for (const n of ROAD_NODES) {
    const d = distSq(n.coord, pt);
    if (d < bestD) {
      bestD = d;
      best = n.id;
    }
  }
  return best;
}

const ROUTE_CACHE = new Map<string, LngLat[]>();

/**
 * Returns a street-network polyline connecting `from` -> nearest Raipur road node
 * -> Dijkstra shortest path -> `to`'s nearest road node -> `to`.
 * Also builds L-shaped perpendicular connectors at endpoints so riders enter/exit
 * roads cleanly at 90° rather than diagonally cutting across city blocks.
 */
export function routeOnRaipurRoads(from: LngLat, to: LngLat): LngLat[] {
  const key = `${from[0].toFixed(4)},${from[1].toFixed(4)}>${to[0].toFixed(4)},${to[1].toFixed(4)}`;
  const cached = ROUTE_CACHE.get(key);
  if (cached) return cached;

  const startId = nearestRoadNode(from);
  const endId = nearestRoadNode(to);

  const dist = new Map<string, number>();
  const prev = new Map<string, string | null>();
  const unvisited = new Set<string>(ROAD_NODES.map((n) => n.id));
  for (const id of unvisited) {
    dist.set(id, Infinity);
    prev.set(id, null);
  }
  dist.set(startId, 0);

  while (unvisited.size > 0) {
    let u: string | null = null;
    let best = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id) ?? Infinity;
      if (d < best) {
        best = d;
        u = id;
      }
    }
    if (!u || u === endId || best === Infinity) break;
    unvisited.delete(u);

    for (const edge of ADJ.get(u) ?? []) {
      if (!unvisited.has(edge.to)) continue;
      const alt = best + edge.dist;
      if (alt < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, alt);
        prev.set(edge.to, u);
      }
    }
  }

  const nodeIds: string[] = [];
  let curr: string | null = endId;
  while (curr) {
    nodeIds.unshift(curr);
    curr = prev.get(curr) ?? null;
  }

  const startCoord = NODE_MAP.get(startId)!;
  const endCoord = NODE_MAP.get(endId)!;

  // Perpendicular street-grid L-turn from venue to nearest junction, and from last junction to hostel
  const pts: LngLat[] = [
    from,
    [startCoord[0], from[1]],
    ...nodeIds.map((id) => NODE_MAP.get(id)!),
    [to[0], endCoord[1]],
    to,
  ];

  // Deduplicate adjacent identical points
  const result = pts.filter(
    (p, i) => i === 0 || Math.abs(p[0] - pts[i - 1][0]) > 1e-6 || Math.abs(p[1] - pts[i - 1][1]) > 1e-6,
  );
  ROUTE_CACHE.set(key, result);
  return result;
}

export const RAIPUR_CORRIDOR_POINTS: LngLat[] = ROAD_NODES.map((n) => n.coord);

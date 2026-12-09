"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import * as maplibregl from "maplibre-gl";
import { MapboxOverlay } from "@deck.gl/mapbox";
import {
  ScatterplotLayer,
  ArcLayer,
  TextLayer,
  PathLayer,
  PolygonLayer,
} from "@deck.gl/layers";
import type { CampusNode, TimelineEvent, Venue } from "@/lib/sim/types";

export interface CameraCommand {
  center: [number, number];
  zoom: number;
  pitch: number;
  bearing: number;
  seq: number;
}

type Props = {
  venues: Venue[];
  nodes: CampusNode[];
  timeline: TimelineEvent[];
  currentTime: number;
  policy: "OFF" | "ON";
  cameraCommand?: CameraCommand | null;
  onSelectVenue?: (venue: Venue | null) => void;
};

const CAMPUS_CENTER = { longitude: 81.6048, latitude: 21.2496, zoom: 16.8 };
const PITCH = 81;
const BEARING = 75;

type HoverInfo =
  | { kind: "venue"; x: number; y: number; data: Venue; activeVisits: number; reason: string; distanceKm: number }
  | { kind: "node"; x: number; y: number; data: CampusNode; activeSquads: number }
  | null;

const NIT_GATE_LAT = 21.2497;
const NIT_GATE_LNG = 81.605;

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getVenueReason(v: Venue, policy: "OFF" | "ON", distKm: number, activeVisits: number): string {
  const perHead = Math.round((v.costForTwoInr || 800) / 2);
  const hasOffPeak = v.slots?.some((s) => s.hour < 20 || s.hour >= 22);
  if (v.channel === "DINEOUT") {
    if (policy === "ON") {
      if (hasOffPeak && perHead <= 650) {
        return `Chosen in ON: off-peak Dineout slots & ~₹${perHead}/head fit student budgets (${distKm.toFixed(1)} km from Gate 1).`;
      }
      return `Chosen in ON: ★${v.rating.toFixed(1)} vibe option (${distKm.toFixed(1)} km); picked when squad budget allows ~₹${perHead}/head.`;
    }
    return `Baseline OFF: picked by dine-out share (${distKm.toFixed(1)} km, ~₹${perHead}/head); ${activeVisits > 0 ? "absorbing peak evening demand." : "waiting for peak squads."}`;
  }
  if (policy === "ON") {
    return `Chosen in ON: curfew & hostel orders batch into Gate 1 Convoys (${distKm.toFixed(1)} km), cutting rider trips & fee.`;
  }
  return `Baseline OFF: direct delivery (${distKm.toFixed(1)} km, ~₹${perHead}/head); each order dispatches a separate rider.`;
}

interface BuildingPart {
  id: string;
  polygon: [number, number][];
  elevation: number;
  color: [number, number, number, number];
  lineColor: [number, number, number, number];
  kind: "venue" | "node";
  venue?: Venue;
  node?: CampusNode;
}

// Helper to create a rotated rectangle [lng, lat] around a center
function rect(
  lng: number,
  lat: number,
  halfW: number,
  halfH: number,
  angleDeg = 0,
): [number, number][] {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  // Adjust longitude scale for Raipur latitude (~21.25 deg)
  const lngScale = 1 / Math.cos((lat * Math.PI) / 180);
  const pts: [number, number][] = [
    [-halfW, -halfH],
    [halfW, -halfH],
    [halfW, halfH],
    [-halfW, halfH],
  ];
  return pts.map(([x, y]) => [
    lng + (x * cos - y * sin) * lngScale,
    lat + x * sin + y * cos,
  ]);
}

function buildCampusModels(nodes: CampusNode[]): BuildingPart[] {
  const parts: BuildingPart[] = [];
  for (const n of nodes) {
    if (n.kind === "gate") {
      // NIT Raipur Main Campus Complex: Academic main block + twin wings + Gate 1 arch
      parts.push(
        {
          id: `${n.id}-main`,
          polygon: rect(n.lng + 0.00055, n.lat + 0.0002, 0.00048, 0.0002, -12),
          elevation: 36,
          color: [214, 188, 152, 245], // Warm sandstone academic facade
          lineColor: [255, 235, 200, 180],
          kind: "node",
          node: n,
        },
        {
          id: `${n.id}-dome`,
          polygon: rect(n.lng + 0.00055, n.lat + 0.0002, 0.00018, 0.00014, -12),
          elevation: 52,
          color: [20, 184, 166, 245], // Illuminated campus crown
          lineColor: [204, 251, 241, 220],
          kind: "node",
          node: n,
        },
        {
          id: `${n.id}-wing-l`,
          polygon: rect(n.lng + 0.0001, n.lat + 0.00038, 0.00018, 0.00026, -12),
          elevation: 28,
          color: [195, 170, 138, 240],
          lineColor: [255, 235, 200, 150],
          kind: "node",
          node: n,
        },
        {
          id: `${n.id}-gate-arch`,
          polygon: rect(n.lng, n.lat - 0.0001, 0.00022, 0.00008, -12),
          elevation: 20,
          color: [15, 118, 110, 250], // NIT Raipur Gate 1 arch
          lineColor: [94, 234, 212, 230],
          kind: "node",
          node: n,
        },
      );
    } else if (n.kind === "hostel") {
      // L-shaped multi-wing 3D Hostel block + rooftop stairwell
      parts.push(
        {
          id: `${n.id}-wing1`,
          polygon: rect(n.lng, n.lat, 0.00036, 0.00014, 8),
          elevation: 30,
          color: [51, 65, 85, 245],
          lineColor: [125, 211, 252, 180],
          kind: "node",
          node: n,
        },
        {
          id: `${n.id}-wing2`,
          polygon: rect(n.lng - 0.00022, n.lat + 0.00022, 0.00014, 0.00026, 8),
          elevation: 30,
          color: [51, 65, 85, 245],
          lineColor: [125, 211, 252, 180],
          kind: "node",
          node: n,
        },
        {
          id: `${n.id}-roof`,
          polygon: rect(n.lng + 0.00005, n.lat, 0.00014, 0.00009, 8),
          elevation: 38,
          color: [56, 189, 248, 235],
          lineColor: [224, 242, 254, 210],
          kind: "node",
          node: n,
        },
      );
    } else {
      // PG Area: clustered residential 3D apartment buildings
      parts.push(
        {
          id: `${n.id}-b1`,
          polygon: rect(n.lng - 0.00016, n.lat, 0.00018, 0.00015, 0),
          elevation: 24,
          color: [71, 85, 105, 240],
          lineColor: [148, 163, 184, 170],
          kind: "node",
          node: n,
        },
        {
          id: `${n.id}-b2`,
          polygon: rect(n.lng + 0.00016, n.lat + 0.00012, 0.00016, 0.00014, 15),
          elevation: 28,
          color: [100, 116, 139, 240],
          lineColor: [203, 213, 225, 170],
          kind: "node",
          node: n,
        },
      );
    }
  }
  return parts;
}

function buildVenueModels(
  venues: Venue[],
  venueVisits: Map<string, number>,
): BuildingPart[] {
  const parts: BuildingPart[] = [];
  venues.forEach((v, idx) => {
    const visits = venueVisits.get(v.id) ?? 0;
    const angle = ((idx * 27) % 60) - 30;
    const isDineout = v.channel === "DINEOUT";
    const baseHeight = 20 + Math.min(18, visits * 1.4);

    // Main 3D restaurant building
    parts.push({
      id: `${v.id}-base`,
      polygon: rect(v.lng, v.lat, 0.00028, 0.0002, angle),
      elevation: baseHeight,
      color: isDineout ? [46, 32, 92, 245] : [68, 36, 16, 245],
      lineColor: isDineout ? [167, 139, 250, 210] : [253, 186, 116, 210],
      kind: "venue",
      venue: v,
    });

    // Illuminated rooftop pavilion / dining terrace
    parts.push({
      id: `${v.id}-terrace`,
      polygon: rect(v.lng, v.lat, 0.00018, 0.00013, angle),
      elevation: baseHeight + 10,
      color: isDineout ? [139, 92, 246, 245] : [252, 128, 25, 245],
      lineColor: [255, 255, 255, 220],
      kind: "venue",
      venue: v,
    });

    // Front glowing awning / entrance canopy
    parts.push({
      id: `${v.id}-awning`,
      polygon: rect(v.lng, v.lat - 0.00021, 0.00022, 0.00006, angle),
      elevation: 10,
      color: isDineout ? [196, 181, 253, 240] : [251, 191, 36, 240],
      lineColor: [255, 255, 255, 200],
      kind: "venue",
      venue: v,
    });
  });
  return parts;
}

export default function SimMap({
  venues,
  nodes,
  timeline,
  currentTime,
  policy,
  cameraCommand,
  onSelectVenue,
}: Props) {
  const [hoverInfo, setHoverInfo] = useState<HoverInfo>(null);

  const active = useMemo(
    () => timeline.filter((e) => e.t <= currentTime),
    [timeline, currentTime],
  );

  const movingEvents = useMemo(
    () =>
      timeline.filter(
        (e) =>
          (e.type === "venue-visit" || e.type === "delivery-trip") &&
          e.t <= currentTime &&
          currentTime - e.t <= 35,
      ),
    [timeline, currentTime],
  );

  const { venueVisits, nodeDemand } = useMemo(() => {
    const vMap = new Map<string, number>();
    const nMap = new Map<string, number>();
    for (const e of active) {
      if (e.venueId) vMap.set(e.venueId, (vMap.get(e.venueId) ?? 0) + e.count);
      nMap.set(e.originNodeId, (nMap.get(e.originNodeId) ?? 0) + e.count);
    }
    return { venueVisits: vMap, nodeDemand: nMap };
  }, [active]);

  const layers = useMemo(() => {
    // 1. Warm Night Streetlamp & Demand Pools
    const heatData = nodes.map((n) => ({
      position: [n.lng, n.lat] as [number, number],
      weight: nodeDemand.get(n.id) ?? 0,
    }));
    const maxW = Math.max(1, ...heatData.map((d) => d.weight));

    const streetLampGlow = new ScatterplotLayer({
      id: "night-streetlamp-glow",
      data: [
        ...nodes.map((n) => ({ position: [n.lng, n.lat] as [number, number], r: 165 })),
        ...venues.map((v) => ({ position: [v.lng, v.lat] as [number, number], r: 145 })),
      ],
      getPosition: (d) => d.position,
      getRadius: (d) => d.r,
      getFillColor: [251, 191, 36, 26],
      radiusUnits: "meters",
      pickable: false,
    });

    const heatGlow = new ScatterplotLayer({
      id: "demand-glow",
      data: heatData.filter((d) => d.weight > 0),
      getPosition: (d) => d.position,
      getRadius: (d) => 170 + (d.weight / maxW) * 380,
      getFillColor: (d) => {
        const t = d.weight / maxW;
        return [252, Math.round(145 - t * 65), 25, Math.round(30 + t * 60)];
      },
      radiusUnits: "meters",
      pickable: false,
    });

    // 2. Glowing Ground Halos under Venues
    const venueHalos = new ScatterplotLayer<Venue>({
      id: "venue-halos",
      data: venues,
      getPosition: (d) => [d.lng, d.lat],
      getRadius: 95,
      getFillColor: (d) =>
        d.channel === "DINEOUT" ? [139, 92, 246, 55] : [252, 128, 25, 60],
      radiusUnits: "meters",
      pickable: false,
    });

    // 3. 3D Modelled Buildings for NIT Raipur & All Restaurants (Extruded Architectural Footprints)
    const buildingModels = [
      ...buildCampusModels(nodes),
      ...buildVenueModels(venues, venueVisits),
    ];

    const modelledBuildingsLayer = new PolygonLayer<BuildingPart>({
      id: "modelled-3d-buildings",
      data: buildingModels,
      extruded: true,
      wireframe: false,
      stroked: true,
      filled: true,
      getPolygon: (d) => d.polygon,
      getElevation: (d) => d.elevation,
      getFillColor: (d) => d.color,
      getLineColor: (d) => d.lineColor,
      lineWidthMinPixels: 1,
      material: {
        ambient: 0.45,
        diffuse: 0.7,
        shininess: 48,
        specularColor: [255, 225, 180],
      },
      pickable: true,
      onHover: (info) => {
        const obj = info.object;
        if (!obj) {
          setHoverInfo(null);
          return;
        }
        if (obj.kind === "venue" && obj.venue) {
          const visits = venueVisits.get(obj.venue.id) ?? 0;
          const distKm = haversineKm(NIT_GATE_LAT, NIT_GATE_LNG, obj.venue.lat, obj.venue.lng);
          setHoverInfo({
            kind: "venue",
            x: info.x,
            y: info.y,
            data: obj.venue,
            activeVisits: visits,
            distanceKm: distKm,
            reason: getVenueReason(obj.venue, policy, distKm, visits),
          });
        } else if (obj.kind === "node" && obj.node) {
          setHoverInfo({
            kind: "node",
            x: info.x,
            y: info.y,
            data: obj.node,
            activeSquads: nodeDemand.get(obj.node.id) ?? 0,
          });
        }
      },
      onClick: (info) => {
        const obj = info.object;
        if (!obj) return;
        if (obj.kind === "venue" && obj.venue) {
          onSelectVenue?.(obj.venue);
          mapRef.current?.flyTo({
            center: [obj.venue.lng, obj.venue.lat],
            zoom: 16.2,
            pitch: 65,
            duration: 850,
          });
        } else if (obj.kind === "node" && obj.node) {
          mapRef.current?.flyTo({
            center: [obj.node.lng, obj.node.lat],
            zoom: 16.2,
            pitch: 65,
            duration: 850,
          });
        }
      },
    });

    // 4. 3D Elevated Light Arcs for Squad Flows
    const arcs = active
      .filter((e) => e.type === "venue-visit" || e.type === "delivery-trip")
      .map((e) => {
        const origin = nodes.find((n) => n.id === e.originNodeId) ?? nodes[0];
        const venue = e.venueId ? venues.find((v) => v.id === e.venueId) : null;
        return {
          source: [origin.lng, origin.lat] as [number, number],
          target: [venue ? venue.lng : origin.lng, venue ? venue.lat : origin.lat] as [number, number],
          channel: e.channel,
          type: e.type,
          count: e.count,
        };
      });

    const arcLayer = new ArcLayer({
      id: "flows-3d",
      data: arcs.filter((a) => a.type === "venue-visit"),
      getSourcePosition: (d) => d.source,
      getTargetPosition: (d) => d.target,
      getSourceColor: (d) =>
        d.channel === "DINEOUT" ? [167, 139, 250, 210] : [253, 186, 116, 210],
      getTargetColor: (d) =>
        d.channel === "DINEOUT" ? [139, 92, 246, 140] : [252, 128, 25, 140],
      getWidth: 2.2,
      getHeight: 0.65,
    });

    // 5. Glowing Rider Trip / Gate Convoy Paths
    const deliveryPaths = arcs
      .filter((a) => a.type === "delivery-trip")
      .map((a) => ({
        path: [a.target, a.source] as [number, number][],
        count: a.count,
      }));

    const tripPathGlow = new PathLayer({
      id: "rider-trips-glow",
      data: deliveryPaths,
      getPath: (d) => d.path,
      getColor: () =>
        policy === "ON" ? [16, 185, 129, 75] : [252, 128, 25, 55],
      getWidth: (d) => (policy === "ON" ? Math.min(18, 8 + d.count * 2) : 6),
      widthUnits: "pixels",
      rounded: true,
      pickable: false,
    });

    const tripPathLayer = new PathLayer({
      id: "rider-trips-path",
      data: deliveryPaths,
      getPath: (d) => d.path,
      getColor: () =>
        policy === "ON" ? [52, 211, 153, 240] : [251, 191, 36, 185],
      getWidth: (d) => (policy === "ON" ? Math.min(8, 3 + d.count * 1.1) : 2),
      widthUnits: "pixels",
      rounded: true,
      pickable: false,
    });

    // 6. Animated Moving Headlight / Squad Particles
    const particles = movingEvents.map((e) => {
      const origin = nodes.find((n) => n.id === e.originNodeId) ?? nodes[0];
      const venue = e.venueId ? venues.find((v) => v.id === e.venueId) : null;
      const targetLng = venue ? venue.lng : origin.lng;
      const targetLat = venue ? venue.lat : origin.lat;
      const progress = Math.min(1, Math.max(0, (currentTime - e.t) / 35));
      const isDelivery = e.type === "delivery-trip";
      const fromLng = isDelivery ? targetLng : origin.lng;
      const fromLat = isDelivery ? targetLat : origin.lat;
      const toLng = isDelivery ? origin.lng : targetLng;
      const toLat = isDelivery ? origin.lat : targetLat;
      return {
        position: [
          fromLng + (toLng - fromLng) * progress,
          fromLat + (toLat - fromLat) * progress,
          isDelivery ? 10 : Math.sin(progress * Math.PI) * 160,
        ] as [number, number, number],
        isDelivery,
        channel: e.channel,
      };
    });

    const movingLights = new ScatterplotLayer({
      id: "moving-night-lights",
      data: particles,
      getPosition: (d) => d.position,
      getRadius: (d) => (d.isDelivery && policy === "ON" ? 36 : 24),
      getFillColor: (d) =>
        d.isDelivery
          ? policy === "ON"
            ? [110, 231, 183, 255]
            : [253, 224, 71, 255]
          : d.channel === "DINEOUT"
            ? [196, 181, 253, 255]
            : [254, 215, 170, 255],
      radiusUnits: "meters",
      pickable: false,
    });

    // 7. Floating Night Labels
    const venueLabels = new TextLayer<Venue>({
      id: "venue-labels",
      data: venues,
      getPosition: (d) => [d.lng, d.lat, 48 + Math.min(18, (venueVisits.get(d.id) ?? 0) * 1.4)],
      getText: (d) => `${d.name} ★${d.rating.toFixed(1)}`,
      getSize: 12,
      getColor: [248, 250, 252, 255],
      getPixelOffset: [0, -14],
      background: true,
      getBackgroundColor: [15, 23, 42, 215],
      backgroundPadding: [7, 3],
      billboard: true,
      fontFamily: "Plus Jakarta Sans, sans-serif",
      fontWeight: 600,
    });

    const nodeLabels = new TextLayer<CampusNode>({
      id: "node-labels",
      data: nodes,
      getPosition: (d) => [d.lng, d.lat, d.kind === "gate" ? 64 : 46],
      getText: (d) => d.name,
      getSize: 11,
      getColor: [204, 251, 241, 255],
      getPixelOffset: [0, -12],
      background: true,
      getBackgroundColor: [15, 23, 42, 210],
      backgroundPadding: [6, 2],
      billboard: true,
      fontFamily: "Plus Jakarta Sans, sans-serif",
      fontWeight: 600,
    });

    return [
      streetLampGlow,
      heatGlow,
      venueHalos,
      tripPathGlow,
      tripPathLayer,
      arcLayer,
      modelledBuildingsLayer,
      movingLights,
      nodeLabels,
      venueLabels,
    ];
  }, [venues, nodes, active, movingEvents, currentTime, policy, venueVisits, nodeDemand, onSelectVenue]);

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const overlayRef = useRef<MapboxOverlay | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json",
      center: [CAMPUS_CENTER.longitude, CAMPUS_CENTER.latitude],
      zoom: CAMPUS_CENTER.zoom,
      pitch: PITCH,
      bearing: BEARING,
      maxPitch: 85,
    });

    map.addControl(
      new maplibregl.NavigationControl({ visualizePitch: true }),
      "bottom-right",
    );

    map.on("load", () => {
      try {
        map.setLight({
          anchor: "viewport",
          color: "#ffcf87",
          intensity: 0.45,
          position: [1.5, 180, 35],
        });

        const style = map.getStyle();
        const sources = style?.sources ?? {};
        const vectorSourceKey = Object.keys(sources).find(
          (k) => sources[k]?.type === "vector",
        );

        for (const layer of style?.layers ?? []) {
          if (layer.type !== "line") continue;
          const id = layer.id.toLowerCase();
          if (
            id.includes("motorway") ||
            id.includes("trunk") ||
            id.includes("primary")
          ) {
            map.setPaintProperty(layer.id, "line-color", "#f59e0b");
            map.setPaintProperty(layer.id, "line-opacity", 0.72);
          } else if (id.includes("secondary") || id.includes("tertiary")) {
            map.setPaintProperty(layer.id, "line-color", "#d97706");
            map.setPaintProperty(layer.id, "line-opacity", 0.55);
          } else if (
            id.includes("road") ||
            id.includes("street") ||
            id.includes("minor") ||
            id.includes("service")
          ) {
            map.setPaintProperty(layer.id, "line-color", "#475569");
            map.setPaintProperty(layer.id, "line-opacity", 0.5);
          }
        }

        if (vectorSourceKey && !map.getLayer("3d-buildings")) {
          const labelLayerId = style?.layers?.find(
            (l) =>
              l.type === "symbol" &&
              (l.layout as Record<string, unknown>)?.["text-field"],
          )?.id;
          map.addLayer(
            {
              id: "3d-buildings",
              source: vectorSourceKey,
              "source-layer": "building",
              type: "fill-extrusion",
              minzoom: 12.5,
              paint: {
                "fill-extrusion-color": [
                  "interpolate",
                  ["linear"],
                  ["coalesce", ["get", "render_height"], ["get", "height"], 12],
                  0,
                  "#111827",
                  25,
                  "#1e293b",
                  60,
                  "#334155",
                ],
                "fill-extrusion-height": [
                  "coalesce",
                  ["get", "render_height"],
                  ["get", "height"],
                  14,
                ],
                "fill-extrusion-base": [
                  "coalesce",
                  ["get", "render_min_height"],
                  ["get", "min_height"],
                  0,
                ],
                "fill-extrusion-opacity": 0.85,
              },
            },
            labelLayerId,
          );
        }
      } catch {
        // Ignore if style lacks building or road layers
      }
    });

    mapRef.current = map;
    const overlay = new MapboxOverlay({ interleaved: false, layers });
    overlayRef.current = overlay;
    map.addControl(overlay as unknown as maplibregl.IControl);

    return () => {
      overlay.finalize();
      map.remove();
      mapRef.current = null;
      overlayRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (overlayRef.current) overlayRef.current.setProps({ layers });
  }, [layers]);

  useEffect(() => {
    if (!cameraCommand || !mapRef.current) return;
    mapRef.current.flyTo({
      center: cameraCommand.center,
      zoom: cameraCommand.zoom,
      pitch: cameraCommand.pitch,
      bearing: cameraCommand.bearing,
      duration: 900,
    });
  }, [cameraCommand]);

  return (
    <div className="relative w-full h-full bg-[#090d16]">
      <div ref={containerRef} className="w-full h-full" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#070b14] via-[#070b14]/50 to-transparent z-10" />

      {hoverInfo && (
        <div
          className="pointer-events-none absolute z-30 w-[276px] overflow-hidden rounded-xl border border-white/15 bg-slate-950/92 backdrop-blur-xl shadow-[0_20px_50px_rgba(0,0,0,0.65)] text-xs text-slate-100"
          style={{
            left: Math.min(
              hoverInfo.x + 16,
              (containerRef.current?.clientWidth ?? 800) - 290,
            ),
            top: Math.max(12, hoverInfo.y - 18),
          }}
        >
          {hoverInfo.kind === "venue" ? (
            <>
              <div
                className={`h-1 w-full ${
                  hoverInfo.data.channel === "DINEOUT"
                    ? "bg-gradient-to-r from-violet-500 via-fuchsia-400 to-violet-600"
                    : "bg-gradient-to-r from-[#FC8019] via-amber-400 to-orange-500"
                }`}
              />
              <div className="p-3 flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-col">
                    <span className="font-headline text-sm font-semibold text-white leading-tight">
                      {hoverInfo.data.name}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">
                      {hoverInfo.distanceKm.toFixed(1)} km from NIT Gate 1
                    </span>
                  </div>
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold tracking-wide ${
                      hoverInfo.data.channel === "DINEOUT"
                        ? "bg-violet-500/20 text-violet-300 border border-violet-400/30"
                        : "bg-orange-500/20 text-orange-300 border border-orange-400/30"
                    }`}
                  >
                    {hoverInfo.data.channel === "DINEOUT" ? "DINEOUT" : "DELIVERY"}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
                  <span className="rounded-md bg-amber-400/15 border border-amber-400/25 px-1.5 py-0.5 text-amber-300">
                    ★ {hoverInfo.data.rating.toFixed(1)}
                  </span>
                  <span className="rounded-md bg-white/5 border border-white/10 px-1.5 py-0.5 text-slate-200">
                    ₹{hoverInfo.data.costForTwoInr} for 2
                  </span>
                  <span className="rounded-md bg-emerald-500/15 border border-emerald-400/25 px-1.5 py-0.5 text-emerald-300 inline-flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    {hoverInfo.activeVisits} squads
                  </span>
                </div>

                <div
                  className={`rounded-lg border-l-2 bg-white/[0.04] px-2.5 py-1.5 text-[11px] leading-relaxed text-slate-200 ${
                    hoverInfo.data.channel === "DINEOUT"
                      ? "border-violet-400"
                      : "border-amber-400"
                  }`}
                >
                  {hoverInfo.reason}
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-white/10 text-[10px] font-mono text-slate-400">
                  <span>source: {hoverInfo.data.source}</span>
                  <span>
                    {hoverInfo.data.fetchedAt
                      ? hoverInfo.data.fetchedAt.slice(0, 10)
                      : "replay snapshot"}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="h-1 w-full bg-gradient-to-r from-teal-400 via-cyan-400 to-emerald-500" />
              <div className="p-3 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-headline text-sm font-semibold text-white">
                    {hoverInfo.data.name}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono uppercase bg-teal-500/20 text-teal-300 border border-teal-400/30">
                    {hoverInfo.data.kind}
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono text-[11px] text-slate-300">
                  <span className="rounded-md bg-white/5 border border-white/10 px-1.5 py-0.5">
                    {(hoverInfo.data.populationShare * 100).toFixed(0)}% campus share
                  </span>
                  <span className="rounded-md bg-teal-500/15 border border-teal-400/25 px-1.5 py-0.5 text-teal-300">
                    {hoverInfo.activeSquads} active squads
                  </span>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

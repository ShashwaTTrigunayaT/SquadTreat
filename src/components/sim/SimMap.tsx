"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import * as maplibregl from "maplibre-gl";
import { Protocol } from "pmtiles";
import { MapboxOverlay } from "@deck.gl/mapbox";
import { AmbientLight, DirectionalLight, LightingEffect, PointLight } from "@deck.gl/core";
import { TripsLayer } from "@deck.gl/geo-layers";
import { SimpleMeshLayer } from "@deck.gl/mesh-layers";
import {
  TextLayer,
} from "@deck.gl/layers";
import { SWIGGY_SCOOTER_MESH_OFF, SWIGGY_SCOOTER_MESH_ON } from "@/lib/sim/rider-mesh";
import { routeOnRaipurRoads } from "@/lib/sim/raipur-roads";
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

const OVERTURE_BUILDINGS_PMTILES =
  "https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/2026-11-18.0/buildings.pmtiles";

let pmtilesProtocolRegistered = false;
function ensurePmtilesProtocol() {
  if (pmtilesProtocolRegistered) return;
  pmtilesProtocolRegistered = true;
  const protocol = new Protocol();
  maplibregl.addProtocol("pmtiles", protocol.tile);
}

const NIT_GATE_LAT = 21.2497;
const NIT_GATE_LNG = 81.605;

const NIGHT_LIGHTING_EFFECT = new LightingEffect({
  ambientLight: new AmbientLight({ color: [165, 180, 252], intensity: 0.9 }),
  directionalLight: new DirectionalLight({
    color: [255, 214, 153],
    intensity: 1.4,
    direction: [-1, -2, -1.8],
  }),
  gatePointLight: new PointLight({
    color: [252, 165, 75],
    intensity: 2.2,
    position: [NIT_GATE_LNG, NIT_GATE_LAT, 320],
  }),
});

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

function centroidOfFeature(geom: GeoJSON.Geometry): [number, number] | null {
  let ring: number[][] | undefined;
  if (geom.type === "Polygon") {
    ring = geom.coordinates[0];
  } else if (geom.type === "MultiPolygon") {
    ring = geom.coordinates[0]?.[0];
  }
  if (!ring || ring.length === 0) return null;
  let sx = 0;
  let sy = 0;
  for (const pt of ring) {
    sx += pt[0];
    sy += pt[1];
  }
  return [sx / ring.length, sy / ring.length];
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
  const [mapSession, setMapSession] = useState(0);
  const [snappedVenues, setSnappedVenues] = useState<
    Record<string, { lng: number; lat: number; roofZ: number }>
  >({});

  const venueCoord = (v: Venue): [number, number, number] => {
    const s = snappedVenues[v.id];
    return s ? [s.lng, s.lat, s.roofZ] : [v.lng, v.lat, 18];
  };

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
          currentTime - e.t <= 45,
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
    if (mapSession === 0) return [];
    // Long-Exposure Night Street Streaks (TripsLayer following Raipur street graph)
    const tripData = movingEvents.map((e) => {
      const origin = nodes.find((n) => n.id === e.originNodeId) ?? nodes[0];
      const venue = e.venueId ? venues.find((v) => v.id === e.venueId) : null;
      const isDelivery = e.type === "delivery-trip";
      const venuePt: [number, number] = venue
        ? [snappedVenues[venue.id]?.lng ?? venue.lng, snappedVenues[venue.id]?.lat ?? venue.lat]
        : [origin.lng, origin.lat];
      const originPt: [number, number] = [origin.lng, origin.lat];
      const from = isDelivery ? venuePt : originPt;
      const to = isDelivery ? originPt : venuePt;
      const path = routeOnRaipurRoads(from, to);
      const step = 45 / Math.max(1, path.length - 1);
      const timestamps = path.map((_, idx) => e.t + idx * step);
      return { path, timestamps, isDelivery, channel: e.channel, count: e.count };
    });

    const animatedTripsLayer = new TripsLayer({
      id: "rider-trips-animated",
      data: tripData,
      getPath: (d) => d.path,
      getTimestamps: (d) => d.timestamps,
      getColor: (d) =>
        d.isDelivery
          ? policy === "ON"
            ? [52, 211, 153]
            : [252, 128, 25]
          : d.channel === "DINEOUT"
            ? [167, 139, 250]
            : [251, 191, 36],
      opacity: 0.92,
      widthMinPixels: policy === "ON" ? 6 : 4,
      rounded: true,
      trailLength: 32,
      currentTime,
      pickable: false,
    });

    // True 3D sculpted motorbike + delivery partner meshes gliding along exact road headings
    const activeRiders = tripData
      .filter((d) => d.isDelivery)
      .map((d) => {
        const startT = d.timestamps[0] ?? 0;
        const endT = d.timestamps[d.timestamps.length - 1] ?? startT + 45;
        const frac = Math.min(1, Math.max(0, (currentTime - startT) / Math.max(0.01, endT - startT)));
        const segFloat = frac * (d.path.length - 1);
        const segIdx = Math.min(d.path.length - 2, Math.max(0, Math.floor(segFloat)));
        const t = segFloat - segIdx;
        const p0 = d.path[segIdx] ?? d.path[0];
        const p1 = d.path[segIdx + 1] ?? p0;
        const lng = p0[0] + (p1[0] - p0[0]) * t;
        const lat = p0[1] + (p1[1] - p0[1]) * t;
        const dLng = (p1[0] - p0[0]) * Math.cos((lat * Math.PI) / 180);
        const dLat = p1[1] - p0[1];
        const bearingDeg = (Math.atan2(dLng, dLat) * 180) / Math.PI;
        const scale = policy === "ON" ? Math.min(11, 8 + d.count * 0.65) : 7.2;
        return {
          position: [lng, lat, 0] as [number, number, number],
          yawDeg: -bearingDeg,
          scale,
        };
      });

    const riderBike3dLayer = new SimpleMeshLayer({
      id: "moving-3d-delivery-riders",
      data: activeRiders,
      mesh: policy === "ON" ? SWIGGY_SCOOTER_MESH_ON : SWIGGY_SCOOTER_MESH_OFF,
      getPosition: (d) => d.position,
      getColor: [255, 255, 255, 255],
      getOrientation: (d) => [0, d.yawDeg, 0],
      getScale: (d) => [d.scale, d.scale, d.scale],
      material: {
        ambient: 0.55,
        diffuse: 0.75,
        shininess: 48,
        specularColor: [255, 235, 200],
      },
      pickable: false,
    });

    // Subtle rooftop height highlight pulse on actively visited restaurants (no flat ground layer)
    const activePulse = 0.75 + 0.25 * Math.sin(currentTime * 0.45);
    const activeVenues = venues.filter((v) => (venueVisits.get(v.id) ?? 0) > 0);
    const activeBeaconLabels = new TextLayer<Venue>({
      id: "active-venue-pulse-tags",
      data: activeVenues,
      getPosition: (d) => {
        const [lng, lat, z] = venueCoord(d);
        return [lng, lat, z + 3];
      },
      getText: (d) => `${venueVisits.get(d.id) ?? 0} squads`,
      getSize: 10,
      getColor: (d) =>
        d.channel === "DINEOUT"
          ? [221, 214, 254, Math.round(240 * activePulse)]
          : [254, 215, 170, Math.round(240 * activePulse)],
      getPixelOffset: [0, 10],
      background: true,
      getBackgroundColor: [15, 23, 42, 200],
      backgroundPadding: [5, 2],
      billboard: true,
      fontFamily: "JetBrains Mono, monospace",
      fontWeight: 600,
      pickable: false,
    });

    // 7. Floating Night Labels (only top 10 active/rated venues to avoid label pileup; hover any building for full details)
    const featuredVenues = [...venues]
      .sort((a, b) => {
        const va = venueVisits.get(a.id) ?? 0;
        const vb = venueVisits.get(b.id) ?? 0;
        if (vb !== va) return vb - va;
        return b.rating - a.rating;
      })
      .slice(0, 10);

    const venueLabels = new TextLayer<Venue>({
      id: "venue-labels",
      data: featuredVenues,
      getPosition: (d) => {
        const [lng, lat, z] = venueCoord(d);
        return [lng, lat, z + 10];
      },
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
      getPosition: (d) => [d.lng, d.lat, d.kind === "gate" ? 96 : 68],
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
      animatedTripsLayer,
      riderBike3dLayer,
      activeBeaconLabels,
      nodeLabels,
      venueLabels,
    ];
  }, [mapSession, venues, nodes, movingEvents, currentTime, policy, venueVisits, snappedVenues]);

  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const overlayRef = useRef<MapboxOverlay | null>(null);
  const venuesRef = useRef(venues);
  const nodesRef = useRef(nodes);
  const policyRef = useRef(policy);
  const venueVisitsRef = useRef(venueVisits);
  const nodeDemandRef = useRef(nodeDemand);
  const onSelectVenueRef = useRef(onSelectVenue);
  const syncHighlightedRef = useRef<(() => void) | null>(null);
  const matchedFeaturesRef = useRef<Map<string, GeoJSON.Feature>>(new Map());
  const snappedVenuesRef = useRef(snappedVenues);
  snappedVenuesRef.current = snappedVenues;
  venuesRef.current = venues;
  nodesRef.current = nodes;
  policyRef.current = policy;
  venueVisitsRef.current = venueVisits;
  nodeDemandRef.current = nodeDemand;
  onSelectVenueRef.current = onSelectVenue;

  useEffect(() => {
    if (!containerRef.current) return;
    ensurePmtilesProtocol();
    maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: "https://tiles.openfreemap.org/styles/liberty",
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
          intensity: 0.55,
          position: [1.5, 180, 35],
        });

        // Atmospheric night sky & horizon fog for 81° 3D POV
        const mapWithSky = map as unknown as { setSky?: (sky: Record<string, unknown>) => void };
        mapWithSky.setSky?.({
          "sky-color": "#060913",
          "sky-horizon-blend": 0.65,
          "horizon-color": "#1e1b4b",
          "horizon-fog-blend": 0.75,
          "fog-color": "#0b1120",
          "fog-ground-blend": 0.45,
        });

        const style = map.getStyle();
        const sources = style?.sources ?? {};
        const vectorSourceKey = Object.keys(sources).find(
          (k) => sources[k]?.type === "vector",
        );

        // Restyle OpenFreeMap Liberty into a crisp dark night city
        for (const layer of style?.layers ?? []) {
          const id = layer.id.toLowerCase();
          if (layer.type === "background") {
            map.setPaintProperty(layer.id, "background-color", "#090d16");
          } else if (layer.type === "fill") {
            if (id.includes("water")) {
              map.setPaintProperty(layer.id, "fill-color", "#0c2d48");
            } else if (id.includes("park") || id.includes("wood") || id.includes("grass") || id.includes("green")) {
              map.setPaintProperty(layer.id, "fill-color", "#0c1f1c");
            } else if (id.includes("building")) {
              map.setPaintProperty(layer.id, "fill-color", "#162032");
              map.setPaintProperty(layer.id, "fill-outline-color", "#334155");
            } else {
              map.setPaintProperty(layer.id, "fill-color", "#0e1525");
            }
          } else if (layer.type === "fill-extrusion") {
            // Hide sparse OSM building-3d so Overture's full Raipur building dataset renders cleanly without z-fighting
            map.setLayoutProperty(layer.id, "visibility", "none");
          } else if (layer.type === "symbol") {
            try {
              if (id.includes("poi") || id.includes("transit") || id.includes("airport")) {
                map.setLayoutProperty(layer.id, "visibility", "none");
              } else {
                map.setPaintProperty(layer.id, "text-color", "#64748b");
                map.setPaintProperty(layer.id, "text-halo-color", "#090d16");
                map.setPaintProperty(layer.id, "icon-opacity", 0);
              }
            } catch {
              // ignore non-text symbols
            }
          } else if (layer.type === "line") {
            if (
              id.includes("motorway") ||
              id.includes("trunk") ||
              id.includes("primary")
            ) {
              map.setPaintProperty(layer.id, "line-color", "#f59e0b");
              map.setPaintProperty(layer.id, "line-opacity", 0.78);
            } else if (id.includes("secondary") || id.includes("tertiary")) {
              map.setPaintProperty(layer.id, "line-color", "#d97706");
              map.setPaintProperty(layer.id, "line-opacity", 0.55);
            } else if (
              id.includes("road") ||
              id.includes("street") ||
              id.includes("minor") ||
              id.includes("service")
            ) {
              map.setPaintProperty(layer.id, "line-color", "#334155");
              map.setPaintProperty(layer.id, "line-opacity", 0.55);
            }
          }
        }

        const labelLayerId = style?.layers?.find(
          (l) =>
            l.type === "symbol" &&
            (l.layout as Record<string, unknown>)?.["text-field"],
        )?.id;

        if (!map.getSource("overture-buildings")) {
          map.addSource("overture-buildings", {
            type: "vector",
            url: `pmtiles://${OVERTURE_BUILDINGS_PMTILES}`,
            minzoom: 5,
            maxzoom: 14,
          });
        }

        if (!map.getLayer("overture-3d-buildings")) {
          map.addLayer(
            {
              id: "overture-3d-buildings",
              source: "overture-buildings",
              "source-layer": "building",
              type: "fill-extrusion",
              minzoom: 9,
              paint: {
                "fill-extrusion-color": [
                  "interpolate",
                  ["linear"],
                  [
                    "max",
                    [
                      "*",
                      [
                        "coalesce",
                        ["get", "height"],
                        ["*", ["coalesce", ["get", "num_floors"], 3], 3.5],
                        10,
                      ],
                      2.4,
                    ],
                    18,
                  ],
                  18,
                  "#162033",
                  55,
                  "#263552",
                  120,
                  "#3c527a",
                ],
                "fill-extrusion-height": [
                  "max",
                  [
                    "*",
                    [
                      "coalesce",
                      ["get", "height"],
                      ["*", ["coalesce", ["get", "num_floors"], 3], 3.5],
                      10,
                    ],
                    2.4,
                  ],
                  18,
                ],
                "fill-extrusion-base": ["coalesce", ["get", "min_height"], 0],
                "fill-extrusion-vertical-gradient": true,
                "fill-extrusion-opacity": 0.9,
              },
            },
            labelLayerId,
          );
        }

        if (!map.getLayer("overture-3d-building-parts")) {
          map.addLayer(
            {
              id: "overture-3d-building-parts",
              source: "overture-buildings",
              "source-layer": "building_part",
              type: "fill-extrusion",
              minzoom: 12,
              paint: {
                "fill-extrusion-color": "#2f4161",
                "fill-extrusion-height": [
                  "max",
                  [
                    "*",
                    [
                      "coalesce",
                      ["get", "height"],
                      ["*", ["coalesce", ["get", "num_floors"], 4], 3.5],
                      14,
                    ],
                    2.4,
                  ],
                  26,
                ],
                "fill-extrusion-base": ["coalesce", ["get", "min_height"], 0],
                "fill-extrusion-vertical-gradient": true,
                "fill-extrusion-opacity": 0.92,
              },
            },
            labelLayerId,
          );
        }

        if (!map.getSource("highlighted-real-buildings")) {
          map.addSource("highlighted-real-buildings", {
            type: "geojson",
            data: { type: "FeatureCollection", features: [] },
          });
        }

        if (!map.getLayer("highlighted-real-buildings-layer")) {
          map.addLayer(
            {
              id: "highlighted-real-buildings-layer",
              source: "highlighted-real-buildings",
              type: "fill-extrusion",
              minzoom: 9,
              paint: {
                "fill-extrusion-color": ["get", "highlightColor"],
                "fill-extrusion-height": ["get", "highlightHeight"],
                "fill-extrusion-base": ["coalesce", ["get", "min_height"], 0],
                "fill-extrusion-vertical-gradient": true,
                "fill-extrusion-opacity": 0.96,
              },
            },
            labelLayerId,
          );
        }

        const syncHighlightedRealBuildings = () => {
          try {
            if (!map.getLayer("overture-3d-buildings")) return;
            // Query ALL loaded source tiles (not just viewport-clipped rendered features)
            const sourceFeats = map.querySourceFeatures("overture-buildings", {
              sourceLayer: "building",
            });
            const renderedFeats = map.queryRenderedFeatures({
              layers: ["overture-3d-buildings"],
            });
            const allFeats = sourceFeats.length > 0 ? sourceFeats : renderedFeats;
            if (!allFeats.length) return;

            const currentVenues = venuesRef.current;
            const currentNodes = nodesRef.current;

            const featEntries: Array<{
              feature: GeoJSON.Feature;
              c: [number, number];
              h: number;
              key: string;
            }> = [];
            const seenKeys = new Set<string>();

            for (const f of allFeats) {
              const c = centroidOfFeature(f.geometry as GeoJSON.Geometry);
              if (!c) continue;
              const key = `${c[0].toFixed(5)}:${c[1].toFixed(5)}`;
              if (seenKeys.has(key)) continue;
              seenKeys.add(key);
              const props = (f.properties ?? {}) as Record<string, unknown>;
              const rawH = Number(props.height ?? Number(props.num_floors ?? 3) * 3.5);
              const h = Number.isFinite(rawH) && rawH > 0 ? Math.max(18, rawH * 2.4) : 24;
              featEntries.push({
                feature: {
                  type: "Feature",
                  geometry: f.geometry as GeoJSON.Geometry,
                  properties: props,
                },
                c,
                h,
                key,
              });
            }

            const matchedMap = matchedFeaturesRef.current;
            const usedBuildingKeys = new Set<string>(matchedMap.keys());

            // 1. Highlight real NIT Raipur campus & hostel buildings in Teal / Sky
            for (const entry of featEntries) {
              const distCampus =
                (entry.c[0] - NIT_GATE_LNG) ** 2 + (entry.c[1] - NIT_GATE_LAT) ** 2;
              let matchedNode: CampusNode | undefined;
              let bestNodeD = 0.0009 ** 2;
              for (const n of currentNodes) {
                if (n.kind !== "gate" && n.kind !== "hostel") continue;
                const nd = (entry.c[0] - n.lng) ** 2 + (entry.c[1] - n.lat) ** 2;
                if (nd < bestNodeD) {
                  bestNodeD = nd;
                  matchedNode = n;
                }
              }
              if (distCampus < 0.0021 ** 2 || matchedNode) {
                const isCampus = distCampus < 0.0021 ** 2;
                const fallbackGate = currentNodes.find((n) => n.kind === "gate") ?? currentNodes[0];
                const nodeObj = matchedNode ?? fallbackGate;
                usedBuildingKeys.add(entry.key);
                matchedMap.set(entry.key, {
                  type: "Feature",
                  geometry: entry.feature.geometry as GeoJSON.Geometry,
                  properties: {
                    kind: "node",
                    nodeId: nodeObj?.id ?? "nit-gate-1",
                    highlightColor: isCampus ? "#14B8A6" : "#38BDF8",
                    highlightHeight: entry.h + (isCampus ? 24 : 14),
                    min_height: Number((entry.feature.properties as Record<string, unknown>)?.min_height ?? 0),
                  },
                });
              }
            }

            // 2. Highlight the nearest real Overture building on the map for EVERY restaurant
            const nextSnapped: Record<string, { lng: number; lat: number; roofZ: number }> = {
              ...snappedVenuesRef.current,
            };

            for (const v of currentVenues) {
              let bestUnused: (typeof featEntries)[number] | null = null;
              let bestUnusedD = 0.0025 ** 2; // ~250m
              let bestAny: (typeof featEntries)[number] | null = null;
              let bestAnyD = 0.0035 ** 2; // ~350m fallback

              for (const entry of featEntries) {
                const d = (entry.c[0] - v.lng) ** 2 + (entry.c[1] - v.lat) ** 2;
                if (d < bestAnyD) {
                  bestAnyD = d;
                  bestAny = entry;
                }
                if (!usedBuildingKeys.has(entry.key) && d < bestUnusedD) {
                  bestUnusedD = d;
                  bestUnused = entry;
                }
              }

              const chosen = bestUnused ?? bestAny;
              if (chosen) {
                const roofZ = chosen.h + 18;
                nextSnapped[v.id] = { lng: chosen.c[0], lat: chosen.c[1], roofZ };
                if (!usedBuildingKeys.has(chosen.key)) {
                  usedBuildingKeys.add(chosen.key);
                  matchedMap.set(chosen.key, {
                    type: "Feature",
                    geometry: chosen.feature.geometry as GeoJSON.Geometry,
                    properties: {
                      kind: "venue",
                      venueId: v.id,
                      highlightColor: v.channel === "DINEOUT" ? "#8B5CF6" : "#FC8019",
                      highlightHeight: roofZ,
                      min_height: Number(
                        (chosen.feature.properties as Record<string, unknown>)?.min_height ?? 0,
                      ),
                    },
                  });
                }
              }
            }

            setSnappedVenues((prev) => {
              const prevKeys = Object.keys(prev);
              const nextKeys = Object.keys(nextSnapped);
              if (
                prevKeys.length === nextKeys.length &&
                nextKeys.every(
                  (k) =>
                    prev[k]?.lng === nextSnapped[k].lng &&
                    prev[k]?.lat === nextSnapped[k].lat &&
                    prev[k]?.roofZ === nextSnapped[k].roofZ,
                )
              ) {
                return prev;
              }
              return nextSnapped;
            });

            const src = map.getSource("highlighted-real-buildings") as
              | maplibregl.GeoJSONSource
              | undefined;
            src?.setData({
              type: "FeatureCollection",
              features: Array.from(matchedMap.values()),
            });
          } catch {
            // ignore transient query errors while tiles load
          }
        };

        syncHighlightedRef.current = syncHighlightedRealBuildings;
        map.on("idle", syncHighlightedRealBuildings);
        map.on("moveend", syncHighlightedRealBuildings);
        map.on("zoomend", syncHighlightedRealBuildings);
        map.on("sourcedata", (e) => {
          if (e.sourceId === "overture-buildings" && e.isSourceLoaded) {
            syncHighlightedRealBuildings();
          }
        });
        syncHighlightedRealBuildings();

        // Direct hover & click directly on highlighted 3D buildings (no roof circles!)
        map.on("mousemove", (e) => {
          if (!map.getLayer("highlighted-real-buildings-layer")) return;
          const hits = map.queryRenderedFeatures(e.point, {
            layers: ["highlighted-real-buildings-layer"],
          });
          if (!hits.length) {
            map.getCanvas().style.cursor = "";
            setHoverInfo(null);
            return;
          }
          map.getCanvas().style.cursor = "pointer";
          const props = (hits[0].properties ?? {}) as Record<string, unknown>;
          if (props.kind === "venue" && typeof props.venueId === "string") {
            const v = venuesRef.current.find((item) => item.id === props.venueId);
            if (!v) return;
            const visits = venueVisitsRef.current.get(v.id) ?? 0;
            const distKm = haversineKm(NIT_GATE_LAT, NIT_GATE_LNG, v.lat, v.lng);
            setHoverInfo({
              kind: "venue",
              x: e.point.x,
              y: e.point.y,
              data: v,
              activeVisits: visits,
              distanceKm: distKm,
              reason: getVenueReason(v, policyRef.current, distKm, visits),
            });
          } else if (props.kind === "node" && typeof props.nodeId === "string") {
            const n = nodesRef.current.find((item) => item.id === props.nodeId);
            if (!n) return;
            setHoverInfo({
              kind: "node",
              x: e.point.x,
              y: e.point.y,
              data: n,
              activeSquads: nodeDemandRef.current.get(n.id) ?? 0,
            });
          }
        });

        map.on("mouseleave", "highlighted-real-buildings-layer", () => {
          map.getCanvas().style.cursor = "";
          setHoverInfo(null);
        });

        map.on("click", (e) => {
          if (!map.getLayer("highlighted-real-buildings-layer")) return;
          const hits = map.queryRenderedFeatures(e.point, {
            layers: ["highlighted-real-buildings-layer"],
          });
          if (!hits.length) return;
          const props = (hits[0].properties ?? {}) as Record<string, unknown>;
          if (props.kind === "venue" && typeof props.venueId === "string") {
            const v = venuesRef.current.find((item) => item.id === props.venueId);
            if (!v) return;
            onSelectVenueRef.current?.(v);
            map.flyTo({ center: [v.lng, v.lat], zoom: 16.4, pitch: 65, duration: 850 });
          } else if (props.kind === "node" && typeof props.nodeId === "string") {
            const n = nodesRef.current.find((item) => item.id === props.nodeId);
            if (!n) return;
            map.flyTo({ center: [n.lng, n.lat], zoom: 16.4, pitch: 65, duration: 850 });
          }
        });

        void vectorSourceKey;
      } catch {
        // Ignore if style lacks building or road layers
      }
    });

    mapRef.current = map;
    const overlay = new MapboxOverlay({
      interleaved: false,
      layers: [],
      effects: [NIGHT_LIGHTING_EFFECT],
    });
    overlayRef.current = overlay;
    map.addControl(overlay as unknown as maplibregl.IControl);
    map.on("load", () => {
      setMapSession((s) => s + 1);
    });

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
    syncHighlightedRef.current?.();
  }, [venues, nodes]);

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

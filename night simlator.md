SquadTreat - Campus Night Simulator (MapLibre GL + deck.gl)

Route: /simulator. A map-based simulation of a campus evening with SquadTreat OFF vs ON, including the Gate Convoy. This file is standalone: give it to the coding agent with the repo and run the prompts in Section 8 in order.

1. Rules
It is a simulation, and says so. A permanent, non-dismissible banner: "Simulation: venues are real (from Swiggy MCP), squads and trips are modelled. All assumptions are editable."
No new live MCP calls from this page. Read venues and slots from Mongo (records with source: "live" or "cached" and a fetchedAt). If a venue has no stored record, leave it out. Never invent venues.
Every input is tagged survey, mcp, public or assumption, and the tag is shown beside its slider. Untagged numbers are not allowed.
Deterministic. Use a seeded RNG (mulberry32). The same assumptions and seed give identical results, and OFF and ON receive identical squads.
No API keys, no runtime routing or geocoding. Use a keyless vector basemap style (for example the CARTO Positron style at https://basemaps.cartocdn.com/gl/positron-gl-style/style.json; check its current terms) and keep the attribution visible. Precompute any routes once and store them as static files.
Dynamic-import the map component with ssr: false (MapLibre needs the browser).
Deltas are computed, never typed. Every "saves N trips" style sentence takes N from the engine output.
Safety rules of the main app still apply. This page makes no booking, cart or order calls of any kind.
2. Data
File or source	Content	Where it comes from
data/campus-geo.json	Gate 1, hostels, PG areas: {id, name, kind, lat, lng, populationShare}	A teammate clicks each point on OpenStreetMap and notes the coordinates. Mark every value // TO VERIFY until confirmed.
Venues (Mongo)	name, lat, lng, rating, costForTwo, channel, slots[], source, fetchedAt	Swiggy MCP, stored earlier. If MCP responses lack coordinates, geocode once offline and store them.
src/lib/sim/assumptions.ts	Defaults with tag and note	Interview, observation or survey numbers where the team has them, otherwise assumption

Campus centre for the map: 21.2497, 81.6069.

Assumption fields

Each has min, max, default, tag, note:

studentsOnCampus, hostelShare, treatsPerStudentPerMonth, avgSquadSize, dineOutShareBaseline, adoptionRate, convoyWindowMin, maxOrdersPerConvoy, costPerRiderTripInr, deliveryFeePerOrderInr, decisionMinutesOff, decisionMinutesOn, peakStartHour, peakEndHour, seed.

Take the defaults for treats per month, dine-out vs delivery split and hostel share from the same numbers the team uses in the deck, so the deck and the simulator never disagree. For values nobody has measured (rider trip cost, convoy size), keep a visible default tagged assumption.

3. Engine (src/lib/sim/)

Files: types.ts, rng.ts, assumptions.ts, engine.ts, engine.test.ts.

Flow
Generate squads for one evening (18:00 to 23:00) from the assumptions. Each squad has: origin node (weighted by populationShare), size, veg mix, start time, and a hostel flag with a gate deadline.
Run the same squads through two policies:
OFF: each squad decides after decisionMinutesOff, picks dine-out with probability dineOutShareBaseline, otherwise places its own delivery, which is its own rider trip. Dine-out squads may find the venue full.
ON: with probability adoptionRate a squad uses SquadTreat. It chooses by per-head cost, slot availability and curfew, and prefers off-peak slots when the saving is real. Hostel squads with a gate deadline are routed to Gate Convoy. Squads that do not adopt behave as in OFF.
Convoy rule: delivery orders to the same gate within convoyWindowMin merge into trips of up to maxOrdersPerConvoy orders. Trip cost is costPerRiderTripInr divided across the orders in that trip.
Venue capacity per time slot comes from stored slots. If a venue has none, use an assumed capacity that is tagged and shown on screen.
Outputs

Per policy: seatsFilledOffPeak, seatsFilledTotal, riderTrips, avgDeliveryCostPerOrder, avgDecisionMinutes, squadsServed, studentRewardsActivations (adopting squads only), and a timeline array for the map.

Derived comparison: riderTripsSaved, offPeakSeatsGained, deliveryCostSavedInr, minutesSavedPerSquad.

Required unit tests
[ ] The same seed and assumptions give identical output.
[ ] OFF and ON receive identical squads.
[ ] With adoptionRate = 0, ON equals OFF.
[ ] A convoy never exceeds maxOrdersPerConvoy and never mixes gates.
[ ] No venue exceeds its capacity in any slot.
[ ] riderTripsSaved is never negative.
4. Map (src/components/sim/SimMap.tsx)

Use maplibre-gl with @deck.gl/mapbox (MapboxOverlay), @deck.gl/layers, @deck.gl/geo-layers and @deck.gl/aggregation-layers. Check the installed React and Next versions against the deck.gl release you choose. Centre on the campus point from Section 2, with a zoom that includes the campus and nearby venues.

Layers
ScatterplotLayer, venues: purple #5D3FD3 for Dineout, orange #FC8019 for Food. Size by capacity or rating. Tooltip: name, rating, source, fetchedAt.
ScatterplotLayer, campus nodes: Gate 1, hostels and PG areas, with neutral colours and labels.
ArcLayer, squad flows: from origin to venue, coloured by channel, for active squads only (driven by the current simulated time).
TripsLayer, rider trips to the gate: in OFF, many single-order trips arrive separately. In ON they merge into convoys. Use curved or straight paths. Any road routes are precomputed once and stored as static files.
HeatmapLayer, demand by hour: switches with the policy.
Animation

A play/pause control and a time scrubber (18:00 to 23:00) drive currentTime through requestAnimationFrame. 200+ squads must animate smoothly on a laptop.

5. Page (src/app/simulator/page.tsx)
Permanent simulation banner (Rule 1).
Large toggle SquadTreat OFF / ON that re-renders the same squads under the other policy with a smooth transition. Optional split-screen compare mode (OFF left, ON right) if time allows.
Counters panel, OFF vs ON: off-peak seats filled, rider trips, delivery cost per order, decision time, Student Rewards activations. Show each delta in plain words, with the number from the engine.
Assumptions panel: all sliders with their tags, a reset-to-default button, and a "copy assumptions" button.
Footer: venue fetchedAt and the basemap attribution.
Link it in the navigation (Campus group). If a Demo Director bar exists, add an "Open simulator" button there.
6. Layout files
data/campus-geo.json
src/lib/sim/{types,rng,assumptions,engine,engine.test}.ts
src/components/sim/{SimMap,SimControls,SimCounters,AssumptionsPanel}.tsx
src/app/simulator/page.tsx
7. Acceptance checks
[ ] /simulator shows the real venues from Mongo and makes no MCP calls (the X-Ray call count does not change when the page loads or runs).
[ ] Toggling OFF/ON changes the counters and the animation, using the same squads.
[ ] Moving a slider updates the results within about one second.
[ ] The rider trips saved in ON are visible on the map as paths joining into convoys.
[ ] Every number on the page has a source tag (survey, mcp, public or assumption).
[ ] The simulation banner cannot be dismissed.
[ ] Works at 1920x1080 with 200+ squads at a smooth frame rate.
[ ] Engine tests, typecheck and build all pass.
8. Prompts for the coding agent (run in order)

Prompt 1: engine

Read squadtreat_night_simulator.md Sections 1 to 3. Create src/lib/sim/{types,rng,assumptions,engine}.ts and engine.test.ts. Use mulberry32 for a seeded RNG. Implement the OFF and ON policies, the convoy rule and venue capacity exactly as specified. Every assumption has min, max, default, tag and note. Write all the listed unit tests. Do not call any MCP tool. Run tests, typecheck and build.

Prompt 2: map

Read squadtreat_night_simulator.md Sections 1, 2 and 4. Add maplibre-gl and the deck.gl packages and build src/components/sim/SimMap.tsx with the listed layers, driven by the engine timeline and a currentTime value. Dynamic-import it with ssr false. Load venues from Mongo (live or cached records only) and campus nodes from data/campus-geo.json. No runtime geocoding or routing calls. Keep the basemap attribution visible.

Prompt 3: page

Read squadtreat_night_simulator.md Sections 1, 5 and 7. Build src/app/simulator/page.tsx with the permanent simulation banner, the OFF/ON toggle, the counters, the assumptions panel with source tags and the play/scrub controls. Add Simulator to the navigation. Compute every delta from engine output and verify the page makes no MCP calls. Run typecheck and build.

9. Time budget

Engine and tests: about 1 day. Map layers: about 1 day. Page and polish: half a day to 1 day. If time runs short, drop the split-screen mode and the heatmap first, and keep the toggle, convoy trips and counters.

10. Using it in the video (about 30 seconds)
Open /simulator and say it is a simulation on real Raipur venues from Swiggy MCP.
Press play with SquadTreat OFF and let the scattered single trips and empty early-evening tables show.
Flip to ON and let the convoy merge animate.
Read out the three computed deltas (rider trips saved, off-peak seats gained, minutes saved per squad) and name the assumptions that drive them.
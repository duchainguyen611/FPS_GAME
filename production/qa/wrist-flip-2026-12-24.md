# Wrist-flip scan, FP reload/draw, 2026-12-24

Tool: `production/qa/tools/fp-wrist-flip.mjs` (Edge, Huế practice, low quality, rAF frames).
Command: `SIDE=attack|defend node production/qa/tools/fp-wrist-flip.mjs all` -> 34/34 guns per side, raw in `.scratch/wrist/{attack,defend}.jsonl`.
Metric: hand-bone quaternion relative to vmCamera. peak = largest per-frame change scaled to deg/(1/60 s); twist = the part of it about the forearm axis (LowerArm->Hand); max Δ 0.15s = largest rotation over any 0.15 s span. Flag: peak >30 or Δ0.15s >70.
Windows: drawEnd ±250 ms; reloadStart 0–350 ms; mid; reloadEnd −450..+250 ms (relative ms in the table).
Caveat: tree was being edited during the run. A trial run earlier showed ak47 L.reloadEnd peak 312.7 (twist 312.1) at −4 ms; in the full run it was 6.6, so it was fixed in between.

## Summary
- drawEnd: 0 flags.
- Snaps (whole-frame jumps of 200+ deg/(1/60 s), mostly twist about the forearm): xm1014, nova, sawedoff, L hand, in mid-reload and at reload end. R hand also snaps about 95 at the same instants. These are the shell-reload guns.
- Fast but not a single-frame snap (Δ 95–116° within 0.15 s, peak ≤36): negev and m249 at reloadStart/early mid; mp5sd in mid (palm turns to +Z).
- reloadStart Δ 70–78° in 0.15 s: p90, famas, mag7, nova/xm1014/sawedoff, at 250–350 ms.
- deagle L.reloadEnd peak 44 at −4..−13 ms (twist 0, so a swing, not a roll).
- usp_s, cz75, glock18, p2000: L.reloadEnd peak about 27.5, under the flag.

## Flagged rows, worst first
| # | gun | side | hand.moment | peak °/(1/60s) | twist-about-forearm | at ms | max Δ in 0.15s | at ms | palm normal (cam) |
|---|---|---|---|---|---|---|---|---|---|
| 1 | xm1014 | attack | L.mid | 247.2 | 222.5 | 1688 | 76.3 | 1688 | -0.4,0.04,-0.91->0.5,-0.68,-0.54 |
| 2 | nova | defend | L.mid | 245.2 | 220.2 | 2354 | 70.4 | 350 | 0.45,-0.78,-0.44->-0.4,-0.15,-0.9 |
| 3 | xm1014 | defend | L.reloadEnd | 243.8 | 218.3 | -350 | 74.4 | -371 | -0.4,0.11,-0.91->0.31,-0.79,-0.53 |
| 4 | nova | attack | L.mid | 242.6 | 217.6 | 2367 | 75.5 | 1488 | 0.56,-0.66,-0.5->-0.39,-0.02,-0.92 |
| 5 | sawedoff | attack | L.mid | 234.5 | 210.4 | 2563 | 72.2 | 2721 | 0.51,-0.67,-0.54->-0.39,-0.02,-0.92 |
| 6 | sawedoff | defend | L.mid | 234.3 | 210.5 | 2558 | 75.2 | 2138 | 0.55,-0.67,-0.5->-0.39,-0.03,-0.92 |
| 7 | xm1014 | defend | L.mid | 233.6 | 210.5 | 2167 | 75.7 | 1679 | -0.4,0.11,-0.91->0.33,-0.79,-0.52 |
| 8 | xm1014 | attack | L.reloadEnd | 231.9 | 207.3 | -363 | 75.3 | -383 | -0.4,0.11,-0.91->0.32,-0.79,-0.52 |
| 9 | nova | attack | L.reloadEnd | 214.7 | 190.9 | -38 | 66.8 | 87 | 0.3,-0.79,-0.54->-0.39,-0.07,-0.92 |
| 10 | sawedoff | attack | L.reloadEnd | 195.4 | 173 | 100 | 65.7 | -308 | 0.42,-0.68,-0.59->-0.39,-0.05,-0.92 |
| 11 | sawedoff | defend | L.reloadEnd | 99.3 | 89.6 | 92 | 69.2 | -321 | 0.48,-0.68,-0.56->-0.39,-0.05,-0.92 |
| 12 | nova | attack | R.mid | 96.3 | 78.1 | 2367 | 26.3 | 2375 | 0.94,-0.34,0.02->0.99,0.1,0.07 |
| 13 | nova | defend | R.mid | 96.3 | 78.2 | 2354 | 26.3 | 2367 | 0.94,-0.34,0.02->0.99,0.09,0.07 |
| 14 | xm1014 | attack | R.mid | 96 | 78.8 | 2621 | 26.3 | 2167 | 0.91,-0.4,0.06->0.99,0.03,0.11 |
| 15 | xm1014 | defend | R.reloadEnd | 95.1 | 78.6 | -350 | 26 | -338 | 0.91,-0.4,0.06->0.99,0.03,0.11 |
| 16 | sawedoff | attack | R.mid | 93.8 | 76 | 2563 | 26.3 | 2013 | 0.94,-0.34,0.03->0.99,0.09,0.08 |
| 17 | sawedoff | defend | R.mid | 93.8 | 76 | 2558 | 26.3 | 1992 | 0.94,-0.34,0.03->0.99,0.09,0.08 |
| 18 | xm1014 | defend | R.mid | 91.2 | 75.5 | 2167 | 26.3 | 2179 | 0.91,-0.4,0.06->0.99,0.03,0.11 |
| 19 | xm1014 | attack | R.reloadEnd | 89.9 | 74.2 | -363 | 26 | -350 | 0.91,-0.4,0.06->0.99,0.03,0.11 |
| 20 | nova | attack | R.reloadEnd | 85.5 | 70.2 | -38 | 26.2 | -21 | 0.94,-0.34,0.02->0.99,0.09,0.07 |
| 21 | negev | attack | L.mid | 26.5 | 1.2 | 1637 | 116.4 | 392 | 0.71,-0.61,-0.36->-0.78,-0.02,-0.63 |
| 22 | negev | defend | L.mid | 22.4 | 1.7 | 1629 | 116.3 | 379 | 0.72,-0.6,-0.35->-0.77,-0.03,-0.63 |
| 23 | m249 | attack | L.mid | 21.3 | 11.8 | 5171 | 113.7 | 412 | 0.71,-0.61,-0.36->-0.78,-0.06,-0.62 |
| 24 | mp5sd | attack | L.mid | 41.3 | 24.5 | 1229 | 113.5 | 933 | -0.84,-0.54,-0.1->-0.02,-0.06,1 |
| 25 | mp5sd | defend | L.mid | 39.5 | 24.6 | 1238 | 113.5 | 933 | -0.84,-0.54,-0.1->-0.02,-0.06,1 |
| 26 | m249 | defend | L.mid | 36.1 | 1.5 | 1833 | 113.1 | 404 | 0.71,-0.61,-0.36->-0.78,-0.07,-0.63 |
| 27 | negev | defend | L.reloadStart | 28.8 | 16.4 | 275 | 110.5 | 350 | 0.74,-0.59,-0.34->-0.74,-0.14,-0.66 |
| 28 | negev | attack | L.reloadStart | 31.6 | 20.8 | 246 | 108.1 | 346 | 0.74,-0.58,-0.34->-0.73,-0.18,-0.67 |
| 29 | deagle | defend | L.reloadEnd | 44.4 | 0 | -4 | 22.9 | -271 | -0.35,0.17,-0.92->-0.64,-0.02,-0.76 |
| 30 | deagle | attack | L.reloadEnd | 44.3 | 0 | -13 | 23.1 | -279 | -0.34,0.18,-0.92->-0.64,-0.02,-0.77 |
| 31 | m249 | defend | L.reloadStart | 25.6 | 16.9 | 300 | 97.8 | 350 | 0.73,-0.59,-0.34->-0.65,-0.31,-0.69 |
| 32 | m249 | attack | L.reloadStart | 25.5 | 16.9 | 304 | 95.5 | 350 | 0.73,-0.59,-0.34->-0.63,-0.34,-0.7 |
| 33 | xm1014 | attack | L.reloadStart | 40.6 | 39.5 | 308 | 77 | 325 | 0.51,-0.75,-0.42->-0.39,-0.04,-0.92 |
| 34 | xm1014 | defend | L.reloadStart | 39 | 38.2 | 333 | 72.6 | 342 | 0.48,-0.76,-0.43->-0.4,-0.13,-0.91 |
| 35 | nova | defend | L.reloadStart | 36.1 | 34.9 | 313 | 75 | 338 | 0.49,-0.76,-0.43->-0.4,-0.09,-0.91 |
| 36 | p90 | defend | L.reloadStart | 18.5 | 17.2 | 196 | 78.1 | 313 | 0.79,-0.49,-0.37->-0.42,-0.61,-0.67 |
| 37 | nova | attack | L.reloadStart | 33.3 | 32.7 | 325 | 70 | 350 | 0.47,-0.77,-0.44->-0.4,-0.18,-0.9 |
| 38 | p90 | attack | L.reloadStart | 19 | 18.6 | 163 | 76.6 | 304 | 0.79,-0.49,-0.37->-0.4,-0.6,-0.69 |
| 39 | famas | attack | L.reloadStart | 20.2 | 19.5 | 167 | 76.3 | 271 | 0.75,-0.54,-0.38->-0.23,-0.11,-0.97 |
| 40 | famas | defend | L.reloadStart | 19.5 | 0.8 | 329 | 75.3 | 254 | 0.75,-0.54,-0.38->-0.22,-0.12,-0.97 |
| 41 | sawedoff | defend | L.reloadStart | 32.2 | 31.4 | 317 | 74.3 | 342 | 0.48,-0.76,-0.43->-0.4,-0.09,-0.91 |
| 42 | bizon | attack | L.mid | 23.6 | 1.9 | 1367 | 74.8 | 1513 | -0.85,-0.52,-0.12->-0.02,-0.27,-0.96 |
| 43 | mag7 | attack | L.reloadStart | 21.5 | 2.4 | 325 | 73.9 | 200 | 0.72,-0.6,-0.35->-0.2,-0.14,-0.97 |
| 44 | mag7 | defend | L.reloadStart | 19.3 | 1.4 | 325 | 73.9 | 196 | 0.72,-0.6,-0.35->-0.2,-0.14,-0.97 |
| 45 | bizon | defend | L.mid | 21.9 | 1.2 | 1363 | 73.4 | 1508 | -0.84,-0.53,-0.13->-0.03,-0.27,-0.96 |
| 46 | sawedoff | attack | L.reloadStart | 31.3 | 30.8 | 329 | 69.5 | 350 | 0.47,-0.77,-0.44->-0.4,-0.19,-0.9 |
| 47 | mac10 | defend | L.reloadStart | 16.3 | 16.2 | 54 | 71.4 | 200 | 0.71,-0.61,-0.35->-0.17,-0.17,-0.97 |
| 48 | mag7 | attack | L.mid | 18.5 | 5 | 1717 | 71.2 | 1996 | -0.86,-0.49,-0.13->-0.2,-0.08,-0.98 |
| 49 | mag7 | defend | L.mid | 19.2 | 4.9 | 1604 | 71 | 1996 | -0.86,-0.49,-0.13->-0.19,-0.08,-0.98 |
| 50 | mp9 | attack | L.reloadStart | 18.3 | 1.5 | 313 | 70.9 | 175 | 0.71,-0.61,-0.35->-0.16,-0.17,-0.97 |
| 51 | mp9 | defend | L.reloadStart | 18.9 | 1.8 | 300 | 70.5 | 163 | 0.72,-0.6,-0.35->-0.15,-0.17,-0.97 |
| 52 | mp7 | attack | L.reloadStart | 21.4 | 21.3 | 54 | 70.2 | 175 | 0.72,-0.6,-0.35->-0.15,-0.18,-0.97 |
| 53 | mp7 | defend | L.reloadStart | 21 | 20.9 | 50 | 70.2 | 167 | 0.72,-0.6,-0.35->-0.15,-0.18,-0.97 |

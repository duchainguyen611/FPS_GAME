# Jerk audit: SMG + rifle, draw/reload, 2026-12-24 (qa-agent)

Tool: `production/qa/tools/fp-jerk.mjs`, copied with a side parameter to `.scratch/jerk/smgrifle/jerk.mjs`, plus `jerk2.mjs` (prints the 4 strongest spikes). Practice mode on Hue, quality=low, real rAF (median dt 4.2 ms, 240 Hz), Edge d3d11.
Raw output in `.scratch/jerk/smgrifle/`: `{new,base}-{attack,defend}.txt` (run 1, 09:14–09:20) and `new2-{attack,defend}.txt` (run 2, after 09:22).
Metric: amax = largest per-frame second difference of position in cm (G = gun root, R/L = right/left wrist). Spike counts are noisy because game ticks alias with 240 Hz rAF (`tk=0,1,0`), and base gets many small 0.6 cm "spikes" from this. **Use amax / largest step d to compare.**

Caveat: `src/game/fpHandRig.ts` was saved at 09:21:55, between run 1 and run 2, so "new" is a moving target. Run 1 (older work-in-progress) had left-hand jumps of 10–25 cm on every gun. In run 2 these are mostly gone.

| gun | L amax att new2 / base | L amax def new2 / base | worst in new2 (time, phase, hand, step d) |
|---|---|---|---|
| mac10 | 2.7 / 2.4 | 2.1 / 1.0 | L 1382 ms reload, d 0.75 |
| mp9 | 3.1 / 1.1 | 1.2 / 2.0 | L 2892 ms reload |
| mp7 | 3.4 / 1.0 | 1.4 / 1.4 | L 2809 ms reload, step 2.2 at 1409 ms |
| mp5sd | 2.1 / 16.3* | 1.2 / 1.8 | L 3376 ms reload |
| ump45 | 1.2 / 18.6* | 0.8 / 1.2 | ok |
| p90 | 2.3 / 8.1* | 2.9 / 6.0 | G+R+L 2541 ms reload (whole rig, 1 tick) |
| bizon | 1.0 / 5.2* | 2.2 / 1.7 | ok |
| **ak47** | **4.9** / 5.8* | **6.1** / 1.4 | **L draw 184–310 ms, step 6.6 cm in one frame** |
| **galil** | 2.7 / 2.5 | **3.7** / 1.4 | **L draw 125–150 ms, step 6.2 cm** |
| famas | 3.4 / 2.0 | 2.9 / 1.1 | L draw 490–543 ms, step 5.2 cm |
| **m4a4** | 2.3 / 19.8* | **3.7** / 1.4 | **L draw 95–120 ms, step 7.3 cm** |
| m4a1s | 3.2 / 4.3 | 3.2 / 4.1 | L draw 133 ms, step 5.4 cm |
| **sg553** | **3.3** / 7.2* | 2.8 / 1.3 | **L draw 105–164 ms, step 5.8 cm** |
| aug | 1.0 / 4.3 | 1.3 / 4.3 | ok |

\* The base value is inflated by frame hitches in that run (dtMax 120–350 ms). It does not come from the animation.

## Findings
1. **Run 1 (code before 09:22): S2.** The left wrist jumps 10–25 cm on every SMG and rifle on both sides (Lamax 9.7–24.9). Base is 1–2 cm. Run 2 shows this is fixed by the fixing agent's latest edit. Re-verify after the next save.
2. **Remaining (run 2): rifle draw, left hand, first 100–320 ms: S3.** On ak47, m4a4, galil, sg553, m4a1s and famas, the left wrist moves 5–7 cm within one 4 ms frame. The gun root moves only 2–3 cm. The left hand lags the gun and then catches up (accel 3–6 vs base about 1.4). Suspected cause: the left hand blends from its rest/IK pose to the foregrip pose too quickly or too late (a step instead of an ease) in fpHandRig/fpLeftPoseRig during the draw. SMGs are near base.
3. **p90 reload at about 2.5–2.75 s: S4.** Gun, right and left hands all jump together within one tick (a=2.3–2.9). This looks like a reload keyframe step.
4. Reload on the other SMGs and rifles: amax ≤ 3, about the same as base. No spike is visible.

## Not done
- I took no screenshots around the spikes, so this audit has no image evidence.
- Not 3 runs for determinism (real-time rAF, so it is not deterministic by design).
- Other agents run their browsers at the same time, so timing noise is high.

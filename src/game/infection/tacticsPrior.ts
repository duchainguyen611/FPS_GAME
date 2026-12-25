/**
 * Kinh nghiệm luyện sẵn cho bot Đại Dịch, sinh bằng scripts/infection-prior.mjs từ 2700 vòng bot đấu bot (7 chuỗi học).
 * Máy người chơi học tiếp từ đây. Không sửa tay.
 */
import type { TacticStore } from './tactics';

export const INFECTION_PRIOR: TacticStore = {
 "v": 1,
 "rounds": 2700,
 "arms": {
  "human:early:fort": [30, 21.64],
  "zombie:early:swarm": [30, 7.11],
  "human:early:scatter": [30, 22.37],
  "zombie:early:split": [30, 7.1],
  "human:early:high": [30, 22.03],
  "human:late:hunt": [30, 9.97],
  "zombie:late:siege": [30, 17.76],
  "human:late:scatter": [30, 10.85],
  "zombie:late:split": [30, 20.1],
  "zombie:early:siege": [30, 7.43],
  "zombie:early:loners": [30, 7.6],
  "zombie:early:chase": [30, 7.97],
  "human:early:kite": [30, 19.24],
  "human:early:hold": [30, 21.52],
  "human:late:kite": [30, 11.81],
  "zombie:late:chase": [30, 19.02],
  "zombie:early:pincer": [30, 7.31],
  "zombie:late:loners": [30, 19.19],
  "human:late:hold": [30, 9.77],
  "human:late:fort": [30, 9.76],
  "zombie:late:pincer": [30, 17.86],
  "human:late:high": [30, 10.66],
  "zombie:late:swarm": [30, 17.98],
  "human:early:hunt": [30, 21.36],
  "human:early:new1": [30, 23.99],
  "human:late:new1": [4, 0],
  "human:early:new2": [30, 22.63],
  "human:late:new2": [6, 0.33],
  "human:early:new3": [19, 14.74],
  "human:late:new3": [4, 1.08],
  "zombie:early:new4": [30, 9.63],
  "zombie:late:new4": [30, 23.13],
  "zombie:early:new5": [30, 9.32],
  "zombie:late:new5": [30, 22.72],
  "zombie:early:new6": [16, 1.39],
  "zombie:late:new6": [30, 19.51]
 },
 "invented": {
  "human": {
   "new1": {
    "door": 0.89,
    "high": 0.43,
    "crowd": 2.16,
    "danger": 0.73,
    "roam": 0.1,
    "finish": 3.22,
    "knife": 0.06,
    "focus": 1.94
   },
   "new2": {
    "door": 1.18,
    "high": 2.53,
    "crowd": 1.39,
    "danger": 1.12,
    "roam": 0.05,
    "finish": 0.83,
    "knife": 0.04,
    "focus": 0
   },
   "new3": {
    "door": 2.4,
    "high": 2.85,
    "crowd": 3.51,
    "danger": 0.81,
    "roam": 0.01,
    "finish": 1.88,
    "knife": 0.01,
    "focus": -1.54
   }
  },
  "zombie": {
   "new4": {
    "spread": 5.48,
    "flank": 0.21,
    "lone": 0.37,
    "gather": 0,
    "weave": 0.28,
    "weak": -0.3
   },
   "new5": {
    "spread": 5.48,
    "flank": 0.24,
    "lone": 5.05,
    "gather": 0,
    "weave": 0.3,
    "weak": 2.87
   },
   "new6": {
    "spread": 3.04,
    "flank": 0.84,
    "lone": -0.45,
    "gather": 0,
    "weave": 0.17,
    "weak": 6.52
   }
  }
 },
 "serial": 6,
 "areas": {
  "altar_peak": [3000, 0.89],
  "lotus_isle": [3000, 0.45],
  "court_plinth": [3000, 0.85],
  "altar_high": [3000, 0.12],
  "east_ledge": [3000, 0.28],
  "south_stack": [3000, 0.7],
  "back_yard": [3000, 170.84],
  "west_yard": [3000, 156.98],
  "east_yard": [3000, 186.12],
  "tomb_top": [3000, 14.68],
  "rampart": [3000, 10.96],
  "court": [3000, 137.77],
  "south": [3000, 92.92],
  "belfry": [3000, 5.71],
  "corridor_e": [3000, 536.14],
  "hall": [3000, 414.91],
  "gate": [3000, 174.78],
  "pond": [3000, 692.99],
  "shrine": [3000, 0],
  "north_w": [3000, 1214.12],
  "east_stack": [3000, 0.21],
  "altar": [2098, 52],
  "gallery": [3000, 4.61],
  "bridge": [3000, 3.32],
  "corridor_w": [3000, 265.65],
  "stele_house": [3000, 27.79],
  "north_e": [3000, 58.69],
  "crypt": [3000, 207.08],
  "cage": [3000, 0]
 },
 "classes": {
  "boss": [60, 165.1],
  "shade": [60, 8.56],
  "armored": [60, 8.38],
  "mutant": [60, 9.73],
  "frenzy": [60, 8.12],
  "healer": [60, 6.8],
  "ape": [60, 7.23],
  "mist": [60, 6.74]
 }
};

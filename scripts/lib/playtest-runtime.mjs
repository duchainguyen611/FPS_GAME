import { Character, RADIUS } from '../../src/game/character.ts';
import { resetLearning } from '../../src/ai/learning.ts';
import { blockedAt, supportBelow } from '../../src/world/collision.ts';
import { GRENADE_LIMIT, GRENADE_MAX } from '../../src/game/weapons.ts';

const DT = 1 / 60;
const xyz = (v) => [v.x, v.y, v.z];
const finite = (v) => xyz(v).every(Number.isFinite);
const gunSlots = ['primary', 'secondary'];
const slots = (c) => Object.fromEntries(Object.entries(c.slots).map(([slot, w]) => [slot, {
  id: w.def.id, mag: w.mag, reserve: w.reserve, burst: !!w.burstMode, suppressorOff: !!w.suppressorOff,
}]));

function seeded(seed) {
  let n = seed >>> 0;
  return () => {
    n = (n + 0x6d2b79f5) >>> 0;
    let t = Math.imul(n ^ n >>> 15, n | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 0x100000000;
  };
}

export function installPlaytest(g) {
  let trial;
  let previousPositions = new Map();
  const realNow = performance.now.bind(performance);
  const actorId = (c) => g.chars.indexOf(c) + 1;
  function snapshot() {
    return {
      tick: trial.ticks, gameTime: g.time, phase: g.match?.phase, round: g.match?.round, clock: g.match?.timeLeft,
      score: { ...g.match?.score }, sides: { ...g.match?.sideOf },
      bomb: g.bomb ? { state: g.bomb.state, pos: xyz(g.bomb.pos), carrier: actorId(g.bomb.carrier), timeLeft: g.match?.bombTimeLeft } : null,
      players: g.chars.map((c) => ({
        actor: actorId(c), id: c.id, name: c.name, side: c.side, pos: xyz(c.pos), vel: xyz(c.vel),
        yaw: c.yaw, pitch: c.pitch, health: c.health, alive: c.alive, armor: c.armor, money: c.money,
        grounded: c.onGround, crouch: c.crouchAmt, action: c.action ? { ...c.action } : null, current: c.current, slots: slots(c),
        grenades: [...c.grenades], nextFire: c.nextFire, reloadEnd: c.reloadEnd,
      })),
      ground: g.ground.list.map((it) => ({ id: it.id, weapon: it.w.def.id, pos: xyz(it.pos), vel: xyz(it.vel), grounded: it.grounded })),
    };
  }
  function report(kind, message, c = null, detail = {}) {
    const key = `${kind}:${message}`;
    trial.occurrences[kind] = (trial.occurrences[kind] ?? 0) + 1;
    if (trial.findings.has(key)) return;
    trial.findings.set(key, {
      kind, message, tick: trial.ticks, actor: c ? actorId(c) : null, coordinates: c ? xyz(c.pos) : detail.pos ?? null,
      detail, state: snapshot(), inputCount: trial.inputs.length,
    });
  }
  function record(c, action, args) {
    trial?.inputs.push([trial.ticks, actorId(c), action, args]);
  }
  function method(target, key, fn) {
    const original = target[key];
    target[key] = function (...args) { return fn.call(this, original, args); };
  }
  method(g, 'startRound', function (original, args) {
    if (g.humans.length) {
      g.humans.length = 0;
      g.player.human = g.player.isPlayer = false;
      g.bots.push(g.brains[g.player.team].createBot(g.player, g.botDifficulty));
    }
    original.apply(this, args);
    trial.roundsStarted++;
    if (g.bots.length !== 10 || g.chars.length !== 10) report('spawn', 'Expected ten unique bot actors');
    for (const c of g.chars) {
      trial.coverage.spawn++;
      if (!c.alive || !finite(c.pos) || !withinMap(c.pos)) report('spawn', 'Actor spawned dead or outside the map', c);
      else if (obstructed(c)) report('spawn', 'Actor spawned inside solid geometry', c);
    }
    if (trial.fastStart) g.match.timeLeft = DT;
  });
  method(Character.prototype, 'move', function (original, args) {
    const [x, z, jump] = args;
    if (trial) {
      trial.coverage.movement++;
      trial.wishes.set(this, Math.hypot(x, z));
      record(this, 'move', [x, z, jump, this.wantCrouch, this.walking, this.yaw, this.pitch]);
    }
    return original.apply(this, args);
  });
  method(Character.prototype, 'switchTo', function (original, args) {
    record(this, 'switchTo', [args[0]]);
    return original.apply(this, args);
  });
  method(Character.prototype, 'tickWeapon', function (original, args) {
    const w = this.weapon;
    const sum = w.mag + w.reserve;
    const reloaded = original.apply(this, args);
    if (trial && w.mag > sum - w.reserve) report('infinite-ammo', 'Weapon tick created ammo without a purchase or spawn', this);
    return reloaded;
  });
  for (const key of ['buy', 'sell', 'startReload', 'throwFor', 'dropItem', 'pickupItem']) {
    method(g, key, function (original, args) {
      const [c, id] = args;
      if (id?.id !== undefined) record(c, key, [id.id]);
      else record(c, key, [id]);
      const result = original.apply(this, args);
      if (trial && (key === 'dropItem' || key === 'pickupItem' || key === 'buy')) trial.coverage[key]++;
      return result;
    });
  }
  method(g, 'fireBullet', function (original, args) {
    const [c, fanning] = args, w = c.weapon, before = w.mag, reserve = w.reserve;
    record(c, 'fireBullet', [w.def.id, !!fanning, before, reserve, c.yaw, c.pitch]);
    original.apply(this, args);
    if (!trial) return;
    trial.coverage.shots++;
    if (before < 1 || w.mag !== before - 1 || w.reserve !== reserve) {
      report('infinite-ammo', 'Shot did not spend exactly one round', c, { before, after: w.mag, reserve, reserveAfter: w.reserve });
    }
  });

  function withinMap(p) {
    const min = g.map.origin - 0.5, max = g.map.origin + g.map.size + 0.5;
    return p.x >= min && p.z >= min && p.x <= max && p.z <= max && p.y > -15 && p.y < 100;
  }
  function obstructed(c) {
    return blockedAt(g.boxes, c.pos.x, c.pos.y + 0.08, c.pos.z, RADIUS - 0.08, c.height() - 0.15);
  }
  function checkState() {
    const owners = new Map();
    const claim = (w, label, c = null, pos) => {
      if (owners.has(w)) report('duplicate-items', 'Same weapon instance has multiple owners', c, { first: owners.get(w), label, pos });
      else owners.set(w, label);
      if (gunSlots.includes(w.def.slot) && (!Number.isInteger(w.mag) || !Number.isInteger(w.reserve)
          || w.mag < 0 || w.mag > w.def.mag || w.reserve < 0 || w.reserve > w.def.reserve)) {
        report('infinite-ammo', 'Magazine or reserve is outside weapon limits', c, { weapon: w.def.id, mag: w.mag, reserve: w.reserve, pos });
      }
    };
    let bombs = 0;
    for (const c of g.chars) {
      for (const [slot, w] of Object.entries(c.slots)) {
        claim(w, `${c.id}:${slot}`, c);
        if (slot === 'bomb') bombs++;
      }
      if (c.grenades.length > GRENADE_MAX || c.grenades.some((type) => c.grenades.filter((x) => x === type).length > GRENADE_LIMIT[type])) {
        report('duplicate-items', 'Illegal grenade stack', c);
      }
      if (!c.alive) continue;
      trial.coverage.actorStates++;
      if (!finite(c.pos) || !finite(c.vel)) { report('physics', 'Non-finite actor transform', c); continue; }
      if (!withinMap(c.pos)) report('out-of-bounds', 'Actor left map bounds', c);
      const state = trial.tracking.get(c) ?? { clipped: 0, stuck: 0, unsupported: 0 };
      state.clipped = obstructed(c) ? state.clipped + 1 : 0;
      if (state.clipped === 8) report('wall-clipping', 'Actor overlaps solid geometry for eight ticks', c);
      if (trial.wishes.get(c) > 0.2 && c.pos.distanceToSquared(c.prevPos) < 0.000025 && !c.action && g.match.phase === 'live') state.stuck++;
      else state.stuck = 0;
      if (state.stuck === 360) report('softlock-candidate', 'Bot requested movement for six seconds without progress', c);
      const supported = !c.onGround || Number.isFinite(supportBelow(g.boxes, c.pos.x, c.pos.y, c.pos.z, RADIUS, 0.16, 0.12));
      state.unsupported = supported ? 0 : state.unsupported + 1;
      if (state.unsupported === 8) report('collision', 'Grounded actor has no supporting surface for eight ticks', c);
      if (c.pos.distanceToSquared(c.prevPos) > 4 && trial.ticks !== trial.spawnTick) {
        report('physics-candidate', 'Actor moved over two meters in one tick', c, { from: xyz(c.prevPos) });
      }
      trial.tracking.set(c, state);
    }
    const ids = new Set();
    for (const it of g.ground.list) {
      claim(it.w, `ground:${it.id}`, null, xyz(it.pos));
      if (ids.has(it.id)) report('duplicate-items', 'Repeated ground item ID', null, { id: it.id, pos: xyz(it.pos) });
      ids.add(it.id);
      if (it.w.def.slot === 'bomb') bombs++;
      if (!finite(it.pos) || !finite(it.vel)) report('physics', 'Non-finite ground item transform', null, { id: it.id, pos: xyz(it.pos) });
      else if (!withinMap(it.pos)) report('out-of-bounds', 'Ground item left map bounds', null, { id: it.id, pos: xyz(it.pos) });
    }
    if (bombs > 1) report('duplicate-items', 'Multiple bomb instances exist');
    trial.coverage.inventoryStates++;
  }

  function exercisePickup() {
    const c = g.chars[0], w = c.slots.secondary;
    const it = g.dropItem(c, 'secondary', 1);
    if (!it) { report('inventory-transfer', 'Could not drop equipped secondary', c); return; }
    trial.coverage.pickupProbes++;
    checkState();
    const picked = g.pickupItem(c, it);
    if (!picked || c.slots.secondary !== w || g.ground.list.includes(it)) {
      report('inventory-transfer', 'Pickup did not transfer the dropped weapon exactly once', c, { item: it.id });
    }
    if (g.pickupItem(c, it)) report('duplicate-items', 'A consumed ground item was accepted a second time', c, { item: it.id });
    checkState();
  }

  function run(config) {
    const start = realNow();
    trial = {
      ...config, ticks: 0, roundsStarted: 0, roundsCompleted: 0, spawnTick: 0,
      findings: new Map(), occurrences: {}, tracking: new Map(), wishes: new Map(), inputs: [],
      coverage: { spawn: 0, movement: 0, shots: 0, buy: 0, pickupItem: 0, dropItem: 0, pickupProbes: 0, actorStates: 0, inventoryStates: 0, clock: 0, memory: 0 },
    };
    const nativeRandom = Math.random;
    Math.random = seeded(config.seed);
    let virtualTime = 0;
    performance.now = () => virtualTime++ * 0.005;
    let completed = false;
    let completionReason = 'runtime-error';
    let booted = false;
    try {
      resetLearning();
      localStorage.clear();
      g.settings.map = config.map;
      record(null, 'startMatch', [config.map, config.seed, config.fastStart]);
      g.startMatch();
      booted = true;
      const roster = new Set(g.chars.map((c) => c.id));
      for (const key of ['wetPrev', 'painAt', 'lastPing']) {
        trial.coverage.memory++;
        const stale = [...g[key].keys()].filter((id) => !roster.has(id));
        if (stale.length) {
          const positions = stale.map((id) => ({ id, pos: previousPositions.get(id) ?? null }));
          report('memory-retention', `${key} retains actors from a previous match`, null, { staleIds: stale, positions, pos: positions.find((p) => p.pos)?.pos });
        }
      }
      if (config.inventoryProbe) exercisePickup();
      while (trial.ticks < config.tickLimit && g.running) {
        trial.ticks++;
        trial.wishes.clear();
        const phase = g.match.phase, clock = g.match.timeLeft, bombClock = g.match.bombTimeLeft;
        const planted = g.match.bombPlanted, round = g.match.round, count = trial.roundsStarted;
        g.tick(DT);
        if (trial.roundsStarted !== count) trial.spawnTick = trial.ticks;
        if ((phase === 'freeze' || phase === 'live') && (g.match.phase === 'end' || g.match.phase === 'over')) trial.roundsCompleted++;
        if (g.match.phase === phase && g.match.round === round && phase !== 'over' && g.match.bombPlanted === planted) {
          trial.coverage.clock++;
          if ((planted && phase === 'live' ? g.match.bombTimeLeft >= bombClock : g.match.timeLeft >= clock)) {
            report('softlock', 'Match timer stopped advancing');
          }
        }
        checkState();
        if (config.stopOnRound && trial.roundsCompleted) break;
      }
      if (config.stopOnRound && trial.roundsCompleted > 0) {
        completed = true;
        completionReason = 'round-ended';
      } else if (trial.ticks === config.tickLimit) {
        completed = !config.stopOnRound;
        completionReason = completed ? 'tick-limit-reached' : 'tick-limit-without-round-end';
      } else {
        completionReason = 'stopped-early';
        report('softlock', 'Simulation stopped before its tick limit or round end');
      }
    } catch (error) {
      report('runtime', String(error), null, { stack: error.stack });
    } finally {
      Math.random = nativeRandom;
      delete performance.now;
    }
    const { findings, inputs, tracking, wishes, ...metrics } = trial;
    const result = {
      ...metrics, booted, completed, completionReason, wallMs: realNow() - start, bots: g.bots.length,
      findings: [...findings.values()].map(({ inputCount, ...entry }) => ({ ...entry, inputHistory: inputs.slice(0, inputCount) })),
    };
    previousPositions = new Map(g.chars.map((c) => [c.id, xyz(c.pos)]));
    trial = null;
    g.quit();
    return result;
  }
  return { run };
}

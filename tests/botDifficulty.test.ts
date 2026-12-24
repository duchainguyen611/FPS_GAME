import { Vector3 } from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { Bot, PLAYER_REACT_MIN } from '../src/ai/bot';
import { TeamBrain } from '../src/ai/teamBrain';
import type { BotWorld } from '../src/ai/types';
import { Character } from '../src/game/character';
import { prepareMap } from '../src/world/mapAuto';

afterEach(() => vi.restoreAllMocks());

it('nightmare removes the player reaction floor and always targets the head', () => {
  const { map } = prepareMap('hue');
  const brain = new TeamBrain('blue', map);
  const player = new Character('player', 'orange', true);
  player.pos.set(0, 0, -10);
  const soldier = new Character('bot', 'blue', false);
  soldier.prepareRound('attack', false);
  const hard = new Bot(soldier, 'hard', brain);
  const nightmare = new Bot(soldier, 'nightmare', brain);
  const world = { time: 10 } as BotWorld;

  // A roll above the Hard head-aim chance still selects the head on Nightmare.
  vi.spyOn(Math, 'random').mockReturnValue(0.95);
  hard['acquire'](world, player);
  nightmare['acquire'](world, player);

  expect(hard['reactAt']).toBe(world.time + PLAYER_REACT_MIN);
  expect(nightmare['reactAt']).toBe(world.time);
  expect(hard['aimPoint'](player, new Vector3()).y).toBeCloseTo(player.height() * 0.68);
  // Ngắm tâm hộp đầu (đứng hay ngồi đều nằm trong hộp)
  const headBox = player.hitboxes().find((h) => h.group === 'head')!.box;
  const aimY = nightmare['aimPoint'](player, new Vector3()).y;
  expect(aimY).toBeGreaterThan(headBox.minY);
  expect(aimY).toBeLessThan(headBox.maxY);
}, 30_000);

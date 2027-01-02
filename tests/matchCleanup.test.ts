import { describe, expect, it, vi } from 'vitest';
import { Bone, Group, Scene, Skeleton, SkinnedMesh, Vector3 } from 'three';
import { disposeSkeletons } from '../src/game/assets';
import { Game } from '../src/game/game';

describe('match lifecycle', () => {
  it('releases per-actor water, damage-audio and ping state before replacing the roster', () => {
    const previousActors = {
      wetPrev: new Map([[1, true], [2, false]]),
      painAt: new Map([[1, 5]]),
      lastPing: new Map([[2, 400]]),
    };
    const game = {
      clearCharacterModels() {},
      ...previousActors,
      restartBlackWatch() {},
      settings: { ambient: 'off' },
      models: new Map(),
      practiceSpawns: new Map(),
      scene: new Scene(),
      chat: { clear() {} },
      voice: { prepare: vi.fn() },
    };
    const resetMatch = (Game.prototype as unknown as { resetMatch: (this: typeof game) => void }).resetMatch;
    resetMatch.call(game);
    for (const state of Object.values(previousActors)) expect(state.size).toBe(0);
    expect(game.voice.prepare, 'bỏ câu nói dở của trận trước, tải giọng cho trận mới').toHaveBeenCalledOnce();
  });

  it('hides the protection rings and the HUD notices of the match being left, and reuses the rings', () => {
    type Rings = { shieldRings: Map<number, Group>; spareRings: Group[] };
    const proto = Game.prototype as unknown as Record<'clearCharacterModels' | 'clearShieldRings', (this: unknown) => void>
      & { updateShieldRings: (this: unknown, alpha: number, view: unknown) => void };
    const actor = (id: number) => ({ id, alive: true, spawnProtectedUntil: 3, prevPos: new Vector3(id, 0, 0), pos: new Vector3(id, 0, 0) });
    const scene = new Scene(), leaveMatch = vi.fn();
    const game = {
      models: new Map(), selfModel: null, scene, time: 0, inf: null, chars: [actor(1), actor(2)],
      shieldRings: new Map(), spareRings: [], hud: { leaveMatch, spawnShield() {} }, clearShieldRings: proto.clearShieldRings,
    } satisfies Rings & Record<string, unknown>;
    const shown = () => scene.children.filter((ring) => ring.visible).length;

    proto.updateShieldRings.call(game, 1, game.chars[0]);
    expect(shown()).toBe(2);
    proto.clearCharacterModels.call(game);
    expect(shown()).toBe(0);
    expect(leaveMatch).toHaveBeenCalledOnce();

    game.chars = [actor(3), actor(4)];
    proto.updateShieldRings.call(game, 1, game.chars[0]);
    expect(shown()).toBe(2);
    expect(scene.children).toHaveLength(2);
  });

  it('disposes a bone texture once when the mesh and outline share a skeleton', () => {
    const root = new Group();
    const skeleton = new Skeleton([new Bone()]);
    skeleton.computeBoneTexture();
    const dispose = vi.spyOn(skeleton.boneTexture!, 'dispose');
    const body = new SkinnedMesh();
    const outline = new SkinnedMesh(body.geometry);
    body.bind(skeleton);
    outline.bind(skeleton);
    root.add(body, outline);

    disposeSkeletons(root);

    expect(dispose).toHaveBeenCalledTimes(1);
    expect(skeleton.boneTexture).toBeNull();
  });
});

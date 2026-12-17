import { describe, expect, it, vi } from 'vitest';
import { Bone, Group, Scene, Skeleton, SkinnedMesh } from 'three';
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
    };
    const resetMatch = (Game.prototype as unknown as { resetMatch: (this: typeof game) => void }).resetMatch;
    resetMatch.call(game);
    for (const state of Object.values(previousActors)) expect(state.size).toBe(0);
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

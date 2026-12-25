export type Collider = { type: string; min: number[]; max: number[]; shotParts?: number[][]; ramp?: unknown };
export class SoupGrid { constructor(tris: ArrayLike<number>, cell?: number); fit(min: number[], max: number[]): number[] | null }
export function fitBoxes(boxes: Collider[], grid: SoupGrid): { rails: number; tops: number };

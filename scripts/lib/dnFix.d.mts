import type { WorldTri } from './glbTris.mjs';
export const DN_FIX: Record<string, Record<string, unknown>>;
export class TriGrid { constructor(tris: WorldTri[], cell?: number, maxSpan?: number); near(x0: number, x1: number, z0: number, z1: number): Set<WorldTri>; }
export function triHitsObb(t: WorldTri, c: number[], ax: number[][], h: number[]): boolean;
export function signShifts(tris: WorldTri[], grid?: TriGrid): { fixes: { c: number[]; shift: number }[]; deep: { c: number[] }[] };
export function poleNudges(tris: WorldTri[], poleRe: RegExp, grid?: TriGrid, avoid?: { lo: number[]; hi: number[] }[]): { path: string; d: number[] | null }[];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function flagFixes(flags: any[], tris: WorldTri[], flagFrame: (f: any) => any, grid?: TriGrid): { i: number; ok: boolean }[];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function flagBox(f: any, flagFrame: (f: any) => any): { lo: number[]; hi: number[] };
export function signDupes(tris: WorldTri[]): { lo: number[]; hi: number[]; c: number[] }[];

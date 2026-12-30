import type { Layer } from '../../src/audio/gunSynth';
export function addShot(out: Float32Array, rate: number, layers: readonly Layer[], at?: number, seed?: number): Float32Array;
export function shotPrint(layers: readonly Layer[], runs?: number): number[];
export function printGap(a: readonly number[], b: readonly number[]): number;
export function shotLoud(layers: readonly Layer[], runs?: number): number;
export function wav(x: Float32Array, rate: number, full?: number): Uint8Array;

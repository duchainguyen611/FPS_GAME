/** Tam giác toạ độ thế giới: 9 số (3 đỉnh), tên vật liệu, đường node, vật liệu hai mặt. */
export interface WorldTri { p: number[]; mat: string; path: string; ds?: boolean; id?: number }
export function glbTris(file: string, offset?: number[]): WorldTri[];

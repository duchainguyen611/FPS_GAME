/**
 * Trong ải đang có thứ cử động không: phim, boss, quái con đang đi. Có thì bóng đổ phải vẽ lại mọi khung. Vẽ cách một khung thì bóng của khung trước
 * nằm lệch trên chính thân con đang bay, sáng tối xen kẽ từng khung (người dùng 2027-01-02: "gà bị nhấp nháy chỗ đuôi"; đo được đuôi lúc 177 lúc 160).
 */
export const stirs = (film: boolean, m: { boss: unknown; mobs: { list: readonly { vel: { x: number; z: number } }[] } }) =>
  film || !!m.boss || m.mobs.list.some((o) => o.vel.x * o.vel.x + o.vel.z * o.vel.z > 0.01);

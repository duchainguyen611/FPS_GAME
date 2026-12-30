// Tim đường ray sân 13 (Đường Ray Mặt Trời): một vòng kín, chỉ có số nên luật chơi nạp được mà không kéo theo phần hình.

const X0 = 5.5, X1 = 34.5, Y0 = 6.5, Y1 = 35.2, R = 4;

/** Vòng ray theo toạ độ sân (x, y), đi từ giữa cạnh cửa vào sang phải; điểm cuối nối lại điểm đầu. */
export const RAY: [number, number][] = (() => {
  const out: [number, number][] = [];
  const line = (x0: number, y0: number, x1: number, y1: number): void => {
    const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 1.5);
    for (let i = 0; i < n; i++) out.push([x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]);
  };
  const bend = (cx: number, cy: number, from: number): void => {
    for (let i = 0; i < 5; i++) {
      const a = from + Math.PI / 2 * i / 5;
      out.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]);
    }
  };
  line(20, Y0, X1 - R, Y0);
  bend(X1 - R, Y0 + R, -Math.PI / 2);
  line(X1, Y0 + R, X1, Y1 - R);
  bend(X1 - R, Y1 - R, 0);
  line(X1 - R, Y1, X0 + R, Y1);
  bend(X0 + R, Y1 - R, Math.PI / 2);
  line(X0, Y1 - R, X0, Y0 + R);
  bend(X0 + R, Y0 + R, Math.PI);
  line(X0 + R, Y0, 20, Y0);
  return out.map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000] as [number, number]);
})();

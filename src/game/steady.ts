/** Khung hình đã đều chưa: dùng ở cuối màn hình tải trận, đều rồi mới mở màn và bắt đầu đếm. */
export const STEADY = {
  /** Đoạn liền phải đều (ms). */ span: 350,
  /** Một khung được lâu hơn nhịp thường tối đa bấy nhiêu lần, cộng thêm `slack` ms (màn 240 Hz lệch vài ms là thường). */ ratio: 1.8, slack: 4,
  /** Máy quá yếu không bao giờ đều: chờ tối đa chừng này (ms). */ max: 2500,
};

/** `gaps`: khoảng cách (ms) giữa các khung từ trước tới giờ. True khi đoạn `span` ms cuối không có khung nào khựng. */
export function isSteady(gaps: readonly number[], o = STEADY): boolean {
  let sum = 0, i = gaps.length;
  while (i > 0 && sum < o.span) sum += gaps[--i];
  if (sum < o.span) return false;
  const last = gaps.slice(i).sort((a, b) => a - b);
  return last.length >= 3 && last[last.length - 1] <= last[last.length >> 1] * o.ratio + o.slack;
}

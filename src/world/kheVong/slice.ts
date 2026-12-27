/** Việc dựng chia lát: mỗi `yield` là một chỗ nghỉ được giữa hai khung hình, kèm tên việc vừa làm (để đo bước nào còn dài). */
export type Work<T = void> = Generator<string, T>;
/** Chạy một mạch tới hết (lúc nạp trận, không cần chia). */
export function drain<T>(w: Work<T>): T { let r = w.next(); while (!r.done) r = w.next(); return r.value; }

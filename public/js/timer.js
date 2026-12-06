// 番茄钟状态机（策划案 §2.2/§2.3）——纯逻辑无 DOM，时钟可注入
// 事件流：start / tick{minutes} / warn{violations} / voided{violations,minutes} / complete{minutes} / aborted{minutes,violations}
export function createPomodoro({ lengthMin = 25, onEvent = () => {}, now = Date.now } = {}) {
  let phase = 'idle'; // idle | focus | done
  let startedAt = 0;
  let violations = 0;
  let lastMinute = 0;

  const emit = (type, data = {}) => onEvent({ type, ...data });
  const elapsedMs = () => Math.max(0, now() - startedAt);
  const elapsedMin = () => Math.floor(elapsedMs() / 60_000);

  return {
    start() {
      if (phase !== 'idle') return;
      phase = 'focus';
      startedAt = now();
      lastMinute = 0;
      violations = 0;
      emit('start');
    },

    // 由外层每秒调用一次；仅在整分钟边界发 tick，达到时长发 complete
    tick() {
      if (phase !== 'focus') return;
      const m = elapsedMin();
      if (m > lastMinute) { lastMinute = m; emit('tick', { minutes: m }); }
      if (elapsedMs() >= lengthMin * 60_000) {
        phase = 'done';
        emit('complete', { minutes: lengthMin });
      }
    },

    // visibilitychange → hidden 时调用（防作弊，策划案 §2.3）
    blur() {
      if (phase !== 'focus') return;
      violations++;
      if (violations === 1) {
        emit('warn', { violations });
      } else {
        phase = 'done';
        emit('voided', { violations, minutes: elapsedMin() });
      }
    },

    focusBack() { /* 界面提示用，状态无变化 */ },

    abort() {
      if (phase !== 'focus') return;
      phase = 'done';
      emit('aborted', { minutes: elapsedMin(), violations });
    },

    state() {
      return { phase, violations, elapsedMin: elapsedMin(), startedAt };
    },
  };
}

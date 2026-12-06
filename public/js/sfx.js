// 轻量音效：自制合成音（click/ding/coin），首次交互解锁后可用
const pool = {};

function get(name) {
  if (!pool[name]) {
    const a = new Audio(`assets/sfx/${name}.wav`);
    a.preload = 'auto';
    a.volume = name === 'click' ? 0.5 : 0.7;
    pool[name] = a;
  }
  return pool[name];
}

export function play(name) {
  try {
    const a = get(name);
    a.currentTime = 0;
    a.play().catch(() => { /* 未解锁时静默 */ });
  } catch { /* 无音频环境 */ }
}

// 移动端自动播放策略：首次任意交互时静音预播一枚，解锁后续播放
let unlocked = false;
document.addEventListener('pointerdown', () => {
  if (unlocked) return;
  unlocked = true;
  try {
    const a = get('click');
    const v = a.volume;
    a.volume = 0;
    a.play().catch(() => {}).finally(() => { a.volume = v; a.currentTime = 0; });
  } catch { /* ignore */ }
}, { once: true, capture: true });

// 全局按钮点击音（委托，无需逐个绑定）
document.addEventListener('click', e => {
  if (e.target.closest('button')) play('click');
}, true);

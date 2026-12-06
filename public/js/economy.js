// 经济系统：纯函数，无 DOM（策划案 §2.2/§2.5）
export function settleFocus({ minutes, violations, combo = 0, completed = false, lengthMin = 25 }) {
  const perfect = completed && violations === 0 && minutes >= lengthMin;
  const mult = Math.min(1.5, 1 + 0.1 * combo);
  const factor = violations >= 2 ? 0.3 : 1; // 两次切屏作废 → 30% 结算
  return {
    inspiration: Math.round(minutes * mult * factor),
    crystal: perfect ? 20 : 0,
    perfect,
    comboNext: (completed && violations < 2) ? combo + 1 : 0,
  };
}

export function canAfford(s, cost = {}) {
  return (cost.inspiration || 0) <= s.resources.inspiration
    && (cost.crystal || 0) <= s.resources.crystal;
}

export function applyCost(s, cost = {}) {
  s.resources.inspiration -= cost.inspiration || 0;
  s.resources.crystal -= cost.crystal || 0;
  return s;
}

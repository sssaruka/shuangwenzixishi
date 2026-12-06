// 经济系统：纯函数，无 DOM（策划案 §2.2/§2.5 + 游戏性优化方案）
// 时长档结晶表：25 分钟档完美 +10 / 45 分钟档 +18 / 90 分钟档 +30（深度学习回报更高）
const TIER_CRYSTAL = { 25: 10, 45: 18, 90: 30 };

export function settleFocus({ minutes, violations, combo = 0, completed = false, lengthMin = 25, multCap = 1.5, crystalBonus = 0 }) {
  const perfect = completed && violations === 0 && minutes >= lengthMin;
  // 连击乘数只奖励完整跑完的番茄；放弃/作废均按基础值折算
  const mult = (completed && violations < 2) ? Math.min(multCap, 1 + 0.1 * combo) : 1;
  const factor = violations >= 2 ? 0.3 : 1; // 两次切屏作废 → 30% 结算
  return {
    inspiration: Math.round(minutes * mult * factor),
    crystal: perfect ? (TIER_CRYSTAL[lengthMin] ?? 10) + crystalBonus : 0,
    perfect,
    comboNext: (completed && violations < 2) ? combo + 1 : 0,
  };
}

// 属性检定（游戏性优化 §2.1）：难度 1~5 → 基础率 0.95-0.12×难度，加属性×5% 与天赋加成，钳 15%~95%
export function checkRate(opt, game) {
  const clamp = r => Math.min(0.95, Math.max(0.15, r));
  const ck = opt && opt.check;
  if (!ck || !ck.attr) return clamp(Number(opt && opt.success_rate) || 0.8);
  let r = 0.95 - ck.difficulty * 0.12 + ((game && game.attrs && game.attrs[ck.attr]) || 0) * 0.05;
  const t = game && game.talent && game.talent.id;
  if (t === 'eidetic' && ck.attr === '智力') r += 0.10;
  if (t === 'desperate' && ((game.attrs && game.attrs['心态']) || 0) <= 2) r += 0.15;
  return clamp(r);
}

// 社交牛人天赋：耗灵感的选项成本减半
export function effectiveCost(opt, game) {
  const c = { inspiration: (opt && opt.cost && opt.cost.inspiration) || 0, crystal: (opt && opt.cost && opt.cost.crystal) || 0 };
  if (game && game.talent && game.talent.id === 'social' && c.inspiration > 0) c.inspiration = Math.ceil(c.inspiration / 2);
  return c;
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

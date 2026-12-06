import test from 'node:test';
import assert from 'node:assert/strict';
import { settleFocus, canAfford, applyCost, checkRate, effectiveCost } from '../public/js/economy.js';
import { newGame, BACKGROUNDS } from '../public/js/state.js';

test('完美番茄：满时长零切屏给 25 灵感；结晶按时长档 25→10/45→18/90→30', () => {
  const r = settleFocus({ minutes: 25, violations: 0, combo: 0, completed: true, lengthMin: 25 });
  assert.equal(r.inspiration, 25);
  assert.equal(r.crystal, 10);
  assert.equal(r.perfect, true);
  assert.equal(settleFocus({ minutes: 45, violations: 0, combo: 0, completed: true, lengthMin: 45 }).crystal, 18);
  assert.equal(settleFocus({ minutes: 90, violations: 0, combo: 0, completed: true, lengthMin: 90 }).crystal, 30);
  // 铁人天赋加成走 crystalBonus 参数（保持纯函数）
  assert.equal(settleFocus({ minutes: 25, violations: 0, combo: 0, completed: true, lengthMin: 25, crystalBonus: 5 }).crystal, 15);
});

test('连击 3：乘数 1.3；连击 9 封顶 1.5', () => {
  assert.equal(settleFocus({ minutes: 25, violations: 0, combo: 3, completed: true }).inspiration, 33); // 25*1.3=32.5→33
  assert.equal(settleFocus({ minutes: 25, violations: 0, combo: 9, completed: true }).inspiration, 38); // 25*1.5=37.5→38
});

test('两次切屏作废：30% 结算、无结晶、连击清零', () => {
  const r = settleFocus({ minutes: 20, violations: 2, combo: 4, completed: false });
  assert.equal(r.inspiration, 6); // 20*0.3=6
  assert.equal(r.crystal, 0);
  assert.equal(r.comboNext, 0);
  assert.equal(r.perfect, false);
});

test('中途放弃：按分钟折算不惩罚，无结晶，连击清零', () => {
  const r = settleFocus({ minutes: 12, violations: 1, combo: 2, completed: false });
  assert.equal(r.inspiration, 12);
  assert.equal(r.crystal, 0);
  assert.equal(r.comboNext, 0);
});

test('canAfford/applyCost：灵感与结晶混合校验', () => {
  const s = { resources: { inspiration: 30, crystal: 10 } };
  assert.equal(canAfford(s, { inspiration: 30, crystal: 20 }), false);
  assert.equal(canAfford(s, { inspiration: 25 }), true);
  assert.equal(canAfford(s, {}), true);
  const s2 = applyCost(structuredClone(s), { inspiration: 25 });
  assert.deepEqual(s2.resources, { inspiration: 5, crystal: 10 });
});

test('checkRate：难度/属性/天赋影响成功率，钳 15%~95%', () => {
  const g = { attrs: { '智力': 6, '心态': 2, '人脉': 0 }, talent: null };
  // 难度3基础 0.59 + 智力6×0.05 = 0.89
  assert.ok(Math.abs(checkRate({ check: { attr: '智力', difficulty: 3 } }, g) - 0.89) < 1e-9);
  // 过目不忘：智力检定 +10%
  g.talent = { id: 'eidetic' };
  assert.equal(checkRate({ check: { attr: '智力', difficulty: 3 } }, g), 0.95); // 钳上限
  // 破釜沉舟：心态≤2 时全检定 +15%（难度5基础 0.35 + 0.15 = 0.50）
  g.talent = { id: 'desperate' };
  assert.ok(Math.abs(checkRate({ check: { attr: '人脉', difficulty: 5 } }, g) - 0.5) < 1e-9);
  // 旧格式（无 check）回退 success_rate
  assert.equal(checkRate({ success_rate: 0.7 }, g), 0.7);
});

test('effectiveCost：社交牛人天赋灵感成本减半（向上取整）', () => {
  const g = { talent: { id: 'social' } };
  assert.deepEqual(effectiveCost({ cost: { inspiration: 10 } }, g), { inspiration: 5, crystal: 0 });
  assert.deepEqual(effectiveCost({ cost: { inspiration: 5 } }, g), { inspiration: 3, crystal: 0 });
  assert.deepEqual(effectiveCost({ cost: { inspiration: 0 } }, { talent: null }), { inspiration: 0, crystal: 0 });
});

test('newGame：背景加成生效、初始 5 点未分配', () => {
  const g = newGame({ name: '阿灿', gender: '男', backgroundId: 'pianke' });
  assert.equal(g.attrs['智力'], 1); // 偏科天才 +1 智力
  assert.equal(g.unspent, 5);
  assert.equal(g.beat, 1);
  assert.equal(g.phase, 'create');
  assert.ok(BACKGROUNDS.length === 3);
});

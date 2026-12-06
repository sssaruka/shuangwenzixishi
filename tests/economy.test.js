import test from 'node:test';
import assert from 'node:assert/strict';
import { settleFocus, canAfford, applyCost } from '../public/js/economy.js';
import { newGame, BACKGROUNDS } from '../public/js/state.js';

test('完美番茄：满时长零切屏给 25 灵感 +20 结晶', () => {
  const r = settleFocus({ minutes: 25, violations: 0, combo: 0, completed: true, lengthMin: 25 });
  assert.equal(r.inspiration, 25);
  assert.equal(r.crystal, 20);
  assert.equal(r.perfect, true);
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

test('newGame：背景加成生效、初始 5 点未分配', () => {
  const g = newGame({ name: '阿灿', gender: '男', backgroundId: 'pianke' });
  assert.equal(g.attrs['智力'], 1); // 偏科天才 +1 智力
  assert.equal(g.unspent, 5);
  assert.equal(g.beat, 1);
  assert.equal(g.phase, 'create');
  assert.ok(BACKGROUNDS.length === 3);
});

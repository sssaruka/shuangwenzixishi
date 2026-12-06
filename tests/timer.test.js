import test from 'node:test';
import assert from 'node:assert/strict';
import { createPomodoro } from '../public/js/timer.js';

function run(script, lengthMin = 25) {
  const events = [];
  let clock = 0;
  const t = createPomodoro({ lengthMin, onEvent: e => events.push(e), now: () => clock });
  t.start();
  for (const [cmd, min] of script) {
    clock += min * 60_000;
    t[cmd]();
  }
  return { events, s: t.state() };
}

test('正常完成：满时长触发 complete，零违规', () => {
  const { events, s } = run([['tick', 25]]);
  assert.equal(events.at(-1).type, 'complete');
  assert.equal(s.violations, 0);
  assert.equal(s.elapsedMin, 25);
});

test('一次切屏只警告，第二次切屏作废', () => {
  const { events } = run([['tick', 5], ['blur', 0], ['focusBack', 0], ['tick', 5], ['blur', 0], ['focusBack', 0]]);
  const types = events.map(e => e.type);
  assert.ok(types.includes('warn'));
  assert.ok(types.includes('voided'));
  assert.equal(types.filter(t => t === 'warn').length, 1);
});

test('作废后继续 tick 不再产生事件', () => {
  const { events } = run([['blur', 5], ['blur', 0], ['tick', 10]]);
  assert.equal(events.at(-1).type, 'voided');
});

test('主动放弃按已过分钟结算', () => {
  const { events, s } = run([['tick', 10], ['abort', 0]]);
  assert.equal(events.at(-1).type, 'aborted');
  assert.equal(s.elapsedMin, 10);
  assert.equal(s.phase, 'done');
});

test('分钟粒度 tick：每过一分钟发一次 tick 事件', () => {
  const { events } = run([['tick', 1], ['tick', 1], ['tick', 1]]);
  assert.equal(events.filter(e => e.type === 'tick').length, 3);
});

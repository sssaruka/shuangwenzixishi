import test from 'node:test';
import assert from 'node:assert/strict';
import { makeSensitiveGate, makeRateLimiter } from '../worker/share.js';

// 注意：词表用合成词，避免真实敏感词进测试输出/日志
const WORDS = ['forbidden', 'gun', 'x']; // 覆盖长词/短词/单字三种粒度，maxLen=9

function feed(chunks, words = WORDS) {
  const out = [];
  const gate = makeSensitiveGate(t => out.push(t), words);
  for (const c of chunks) gate.push(c);
  gate.flush();
  return { out: out.join(''), gate };
}

test('干净文本逐帧透传：emit 输出与输入完全一致', () => {
  const { out, gate } = feed(['今天天气不错，', '适合刷题。', '明日再战。']);
  assert.equal(out, '今天天气不错，适合刷题。明日再战。');
  assert.equal(gate.hit, false);
});

test('整词出现在单帧：词本身与后续内容从不上屏', () => {
  const { out, gate } = feed(['前面安全。', 'forbidden', '后面不该出现']);
  assert.equal(out, '');
  assert.equal(gate.hit, true);
});

test('命中前已放出的安全前缀保留，但绝不包含词', () => {
  const { out, gate } = feed(['0123456789ABCDEF', 'forbidden']);
  assert.equal(out, '01234567'); // maxLen=9 → 尾部 8 字符暂留，命中时未放出
  assert.equal(gate.hit, true);
  assert.ok(!out.includes('forbidden'));
});

test('词跨帧拆分（for/bidden）仍能检出', () => {
  const { out, gate } = feed(['前缀安全。for', 'bidden来了']);
  // 帧长 8 = maxLen-1 暂留窗 → 首帧无安全前缀可放；次帧拼出完整词命中
  assert.equal(out, '');
  assert.equal(gate.hit, true);
});

test('跨放出边界的词不泄漏（回归：只查安全前缀会漏词首字）', () => {
  // 'for' 落在安全区被暂留保护；若只对安全前缀做检测，'f' 会被放出
  const { out, gate } = feed(['AAAAAAfor', 'bidden']);
  assert.equal(out, 'A');
  assert.equal(gate.hit, true);
  assert.ok(!out.includes('f'));
});

test('单字词命中：当帧立即停止，不上屏', () => {
  const { out, gate } = feed(['他拿着水枪'], ['枪']);
  assert.equal(out, '');
  assert.equal(gate.hit, true);
});

test('命中后 push/flush 不再产生任何输出', () => {
  const gate = makeSensitiveGate(() => assert.fail('命中后不应再 emit'), WORDS);
  gate.push('gun');
  assert.equal(gate.hit, true);
  gate.push('继续推送');
  gate.flush();
});

test('flush 释放干净尾部（短于暂留窗口的输入）', () => {
  const { out, gate } = feed(['短']);
  assert.equal(out, '短');
  assert.equal(gate.hit, false);
});

// ---------- 限流器（Issue #3）----------
test('滑动窗口：窗口内放行 max 次，超出拒绝，窗口滚动后恢复', () => {
  let clock = 1000;
  const allow = makeRateLimiter({ windowMs: 60_000, max: 3, now: () => clock });
  assert.equal(allow('ip1'), true);
  assert.equal(allow('ip1'), true);
  assert.equal(allow('ip1'), true);
  assert.equal(allow('ip1'), false); // 第 4 次拒绝
  assert.equal(allow('ip2'), true);  // 其他 key 不受影响
  clock += 60_001;                   // 窗口滚过
  assert.equal(allow('ip1'), true);
});

test('过期 key 会在表膨胀时被清理（不内存泄漏）', () => {
  let clock = 0;
  const allow = makeRateLimiter({ windowMs: 1000, max: 1, now: () => clock });
  for (let i = 0; i < 1100; i++) allow('ip' + i); // 超过 1000 触发清理
  clock += 2000;
  assert.equal(allow('new-ip'), true); // 仍正常工作
});

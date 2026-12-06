import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMessages, sceneFromChunk, normalizeScene, SceneParseError, BEATS, MOCK_SCENE_TEXT } from '../server/prompt.js';

test('buildMessages 注入节拍目标与剧情摘要链', () => {
  const m = buildMessages({
    profile: { name: '阿灿', background: '学渣觉醒', attrs: { '智力': 3, '心态': 2, '人脉': 0 } },
    beat: 3,
    history: [{ beat: 2, recap: '月考冲进前十', choice: '报名物理竞赛', impact: '进入竞赛线' }],
  });
  assert.equal(m[0].role, 'system');
  assert.ok(m[1].content.includes('当众打脸'));
  assert.ok(m[1].content.includes('月考冲进前十'));
  assert.ok(m[1].content.includes('报名物理竞赛'));
  assert.ok(m[1].content.includes('进入竞赛线'));
  assert.ok(m[1].content.includes('智力3'));
  assert.ok(m[1].content.includes('赵天宇'));
  assert.ok(!m[1].content.includes('热榜'));
});

test('buildMessages 热榜支线分支', () => {
  const m = buildMessages({ profile: {}, beat: 4, hotlist: { title: '如何评价X', summary: '摘要内容' } });
  assert.ok(m[1].content.includes('如何评价X'));
  assert.ok(m[1].content.includes('本幕特别任务'));
});

test('buildMessages 空 ctx 不崩', () => {
  const m = buildMessages({});
  assert.equal(m.length, 2);
  assert.ok(m[1].content.includes('第1幕'));
});

test('normalizeScene 收紧成本并补 recap/impact', () => {
  const s = sceneFromChunk('{"text":"t","recap":"r","options":[{"label":"a","cost":{"inspiration":88},"impact":"改变下一幕"},{"label":"b"}]}');
  assert.equal(s.options[0].cost.inspiration, 20); // 88 被钳到 20
  assert.equal(s.options[0].cost.crystal, 0);
  assert.equal(s.options[0].impact, '改变下一幕');
  assert.equal(s.recap, 'r');
});

test('sceneFromChunk 剥围栏与杂质', () => {
  const s = sceneFromChunk('```json\n{"text":"t","options":[{"label":"a"},{"label":"b"},{"label":"c"}]}\n```');
  assert.equal(s.text, 't');
  assert.equal(s.options.length, 3);
});

test('sceneFromChunk 规范化默认字段', () => {
  const s = sceneFromChunk('前缀噪声 {"text":"t","options":[{"label":"a"},{"label":"b"}]} 尾缀噪声');
  assert.deepEqual(s.options[0].cost, { inspiration: 0, crystal: 0 });
  assert.equal(typeof s.options[0].success_rate, 'number');
  assert.ok(s.upvote_arc.length > 0);
});

test('缺字段/坏 JSON 抛 SceneParseError', () => {
  assert.throws(() => sceneFromChunk('{"options":[]}'), SceneParseError);
  assert.throws(() => sceneFromChunk('完全不是JSON'), SceneParseError);
});

test('MOCK_SCENE_TEXT 自身可通过解析（mock 与真接口同构）', () => {
  const s = sceneFromChunk(MOCK_SCENE_TEXT);
  assert.ok(s.text.length > 100);
  assert.equal(s.options.length, 3);
});

test('BEATS 共 10 拍', () => assert.equal(BEATS.length, 10));

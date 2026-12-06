import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDirectorMessages, buildNovelistMessages, buildEditorMessages,
  sceneFromChunk, normalizeScene, defragmentParas, SceneParseError, BEATS, MOCK_SCENE_TEXT,
} from '../server/prompt.js';

test('buildDirectorMessages 注入档案/学习记录/人物关系/摘要链', () => {
  const m = buildDirectorMessages({
    profile: { name: '阿灿', background: '学渣觉醒', attrs: { '智力': 3, '心态': 2, '人脉': 0 } },
    record: { pomos: 4, combo: 2, inspiration: 30 },
    beat: 3,
    history: [{ beat: 2, recap: '月考冲进前十', choice: '报名物理竞赛', impact: '进入竞赛线' }],
  });
  assert.equal(m[0].role, 'system');
  const u = m[1].content;
  assert.ok(u.includes('阿灿'));
  assert.ok(u.includes('学渣觉醒'));
  assert.ok(u.includes('月考冲进前十'));
  assert.ok(u.includes('报名物理竞赛'));
  assert.ok(u.includes('已专注 4 个番茄'));   // 真实学习记录
  assert.ok(u.includes('赵天宇'));            // 固定班底
  assert.ok(u.includes('第 3 章'));           // 故事进度
  assert.ok(!u.includes('热榜'));
});

test('buildDirectorMessages 热榜支线分支', () => {
  const m = buildDirectorMessages({ profile: {}, beat: 4, hotlist: { title: '如何评价X', summary: '摘要内容' } });
  assert.ok(m[1].content.includes('如何评价X'));
  assert.ok(m[1].content.includes('热榜支线'));
});

test('buildDirectorMessages 空 ctx 不崩', () => {
  const m = buildDirectorMessages({});
  assert.equal(m.length, 2);
  assert.ok(m[1].content.includes('第 1 章'));
});

test('buildNovelistMessages 注入规划与摘要链；审稿意见单独成段', () => {
  const ctx = { profile: { name: '阿灿', attrs: {} }, beat: 2, history: [{ beat: 1, recap: '开局垫底', choice: '立下赌约', impact: '' }] };
  const fw = { core_event: '月考放榜', highlight: '安静的打脸' };
  const m1 = buildNovelistMessages(ctx, fw);
  assert.ok(m1[1].content.includes('月考放榜'));
  assert.ok(m1[1].content.includes('开局垫底'));
  assert.ok(!m1[1].content.includes('审稿意见'));

  const m2 = buildNovelistMessages(ctx, fw, [{ quote: '全班哄笑', problem: '夸张描写', direction: '改为侧写' }]);
  assert.ok(m2[1].content.includes('审稿意见'));
  assert.ok(m2[1].content.includes('全班哄笑'));
  assert.ok(m2[1].content.includes('改为侧写'));
});

test('buildEditorMessages 注入待审章节与一致性基准', () => {
  const m = buildEditorMessages(
    { beat: 2, history: [{ beat: 1, recap: '开局垫底', choice: '立下赌约', impact: '' }] },
    { title: '第二章 月考', text: '正文内容', options: [] },
  );
  assert.equal(m[0].role, 'system');
  assert.ok(m[1].content.includes('第二章 月考'));
  assert.ok(m[1].content.includes('开局垫底'));
});

test('normalizeScene 收紧成本并补 title/recap/impact', () => {
  const s = sceneFromChunk('{"title":"第三章","text":"t","recap":"r","options":[{"label":"a","cost":{"inspiration":88},"impact":"改变下一章"},{"label":"b"}]}');
  assert.equal(s.title, '第三章');
  assert.equal(s.options[0].cost.inspiration, 20); // 88 被钳到 20
  assert.equal(s.options[0].cost.crystal, 0);
  assert.equal(s.options[0].impact, '改变下一章');
  assert.equal(s.recap, 'r');
});

test('sceneFromChunk 剥围栏与杂质', () => {
  const s = sceneFromChunk('```json\n{"text":"t","options":[{"label":"a"},{"label":"b"},{"label":"c"}]}\n```');
  assert.equal(s.text, 't');
  assert.equal(s.options.length, 3);
  assert.equal(s.title, ''); // 无标题时补空串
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
  assert.ok(s.title.length > 0);
  assert.equal(s.options.length, 3);
});

test('BEATS 共 10 拍', () => assert.equal(BEATS.length, 10));

test('defragmentParas：短段并入相邻段，段数压到上限内', () => {
  const sample = '97字'.padEnd(97, '甲') + '\n' + '45字'.padEnd(45, '乙') + '\n' + '102字'.padEnd(102, '丙');
  const frag = ['第一段短。', '第二段也短。', '三。', '四。'].join('\n');
  const out = defragmentParas(frag);
  const paras = out.split('\n');
  assert.equal(paras.length, 1); // 全短 → 合成一段
  assert.ok(out.includes('第一段短。'));

  const many = Array.from({ length: 20 }, (_, i) => '段'.repeat(80) + i).join('\n');
  assert.equal(defragmentParas(many).split('\n').length, 14); // 20 段 → 压到 14
  assert.ok(defragmentParas(sample).includes('甲')); // 长段保留原文字
});

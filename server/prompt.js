// 剧情生成 Prompt 引擎（策划案 §4.2）
export const SYSTEM_BIBLE = `你是知乎风格爽文创作引擎。这是纯创作任务，无需检索任何外部资料。
规则：
1. 写第一人称知乎回答体剧情，正文必须 350~450 字（不足 350 字视为失败），每幕一个爽点，结尾留钩子；
2. 世界观：主角重生回高三，目标是逆袭。正向价值观，努力有回报；
3. 禁止：色情暴力、真实人名、搬运真实用户内容；
4. 输出格式（严格遵守，不要输出任何解释、不要围栏、不要更改字段名）：
{"text":"本幕正文","options":[{"label":"选项文案","cost":{"inspiration":0},"attr_delta":{"智力":0},"success_rate":0.8},{"label":"...","cost":{"inspiration":15},"attr_delta":{"心态":-1},"success_rate":0.7},{"label":"...","cost":{"inspiration":5},"attr_delta":{"人脉":1},"success_rate":0.75}],"upvote_arc":"3 → 128","kanshan_comment":"刘看山的一句吐槽，≤20字"}
options 恰好 3 个，attr_delta 的键只能是 智力/心态/人脉，值限 -2~2，cost 数值 0~60。`;

export const BEATS = [
  '重生开局', '首次月考逆袭', '被质疑后打脸', '热榜支线窗口', '同桌友情线',
  '竞赛大考', '家变危机', '至暗反转', '高考决战', '结局分支',
];

export function buildMessages(ctx = {}) {
  const { profile = {}, beat = 1, history = [], hotlist } = ctx;
  const summary = history.slice(-6).map(h => `第${h.beat}幕选了「${h.choice}」`).join('；') || '（开局）';
  const attrs = Object.entries(profile.attrs || {}).map(([k, v]) => `${k}${v}`).join('/');
  const beatGoal = BEATS[(beat - 1) % BEATS.length];
  return [
    { role: 'system', content: SYSTEM_BIBLE },
    {
      role: 'user',
      content:
        `主角：${profile.name || '匿名'}（${profile.background || '普通高三生'}），属性 ${attrs}。` +
        `当前第${beat}幕，节拍目标「${beatGoal}」。前情：${summary}。` +
        (hotlist
          ? `本幕穿插真实热榜话题：${hotlist.title}（${(hotlist.summary || '').slice(0, 60)}），主角课间刷到并写下高赞回答。`
          : '') +
        `请输出本幕 JSON。`,
    },
  ];
}

export class SceneParseError extends Error {}

// 从模型完整输出中解析 Scene；剥掉可能的 ```json 围栏与杂质
export function sceneFromChunk(fullText) {
  const m = String(fullText).match(/\{[\s\S]*\}/);
  if (!m) throw new SceneParseError('bad json');
  let scene;
  try {
    scene = JSON.parse(m[0]);
  } catch {
    throw new SceneParseError('bad json');
  }
  if (!scene || typeof scene !== 'object' || !scene.text || !Array.isArray(scene.options) || scene.options.length < 2) {
    throw new SceneParseError('bad shape');
  }
  // 规范化：补默认字段，防前端崩
  scene.options = scene.options.map(o => ({
    label: String(o.label || '继续'),
    cost: { inspiration: Number(o.cost?.inspiration) || 0, crystal: Number(o.cost?.crystal) || 0 },
    attr_delta: o.attr_delta || {},
    success_rate: Math.min(1, Math.max(0.1, Number(o.success_rate) || 0.8)),
  }));
  scene.upvote_arc = String(scene.upvote_arc || '3 → 128');
  scene.kanshan_comment = String(scene.kanshan_comment || '').slice(0, 30);
  return scene;
}

// mock 模式用：一段固定剧情 JSON 文本
export const MOCK_SCENE_TEXT = JSON.stringify({
  text: '重生回到高三第一天的早自习，我盯着桌上的《五年高考三年模拟》，突然笑出了声。上一世我把这本书当枕头睡了大半年，这一世，它是我重回巅峰的第一块砖。班主任在讲台上念成绩单，念到我名字时全班哄笑——全班倒数第三。我没说话，只是把书翻到第一页。旁边的同桌探过头来："你居然开始做题了？太阳打西边出来了？"我头也不抬："三个月后月考，你就会换个说法。"教室后排传来嗤笑声，我没理会。心里那个熟悉的声音又响起来了：这一世，谁也别想再看我笑话。晚自习结束，我把第一份错题本整理完毕，扉页写下一行字：距离高考还有 280 天，距离逆袭，只差每一个今天。',
  options: [
    { label: '通宵刷完第一章', cost: { inspiration: 10 }, attr_delta: { '智力': 1, '心态': -1 }, success_rate: 0.8 },
    { label: '按计划稳扎稳打', cost: { inspiration: 0 }, attr_delta: { '心态': 1 }, success_rate: 0.9 },
    { label: '拉同桌组学习小组', cost: { inspiration: 5 }, attr_delta: { '人脉': 1 }, success_rate: 0.7 },
  ],
  upvote_arc: '3 → 1024',
  kanshan_comment: '错题本扉页这句，我先赞为敬',
});

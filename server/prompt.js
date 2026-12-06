// 剧情生成 Prompt 引擎 v2（策划案 §4.2 + 剧情连贯性修订）
// v2 变更：固定角色班底 / 爽点闭环公式 / 剧情摘要链(recap) / 选项后果(impact) / 成本上限收紧 / 篇幅加长

export const SYSTEM_BIBLE = `你是知乎风格爽文连载引擎，正在写一部10幕的完整短篇小说《重生之我在高三》。这是纯创作任务，无需检索任何外部资料。

【固定角色班底】每一幕至少出现其中2人，人物性格保持一致，名字必须原样使用：
- 赵天宇：年级第一，傲慢刻薄，主角的宿敌，屡次轻视主角后被反复打脸
- 王老师：班主任，刀子嘴豆腐心，前期当众质疑主角，后期成为最铁的支持者
- 林小满：同桌，元气少女，主角最坚定的盟友，负责递刀和吃瓜
- 妈：望子成龙，前期焦虑唠叨，后期骄傲落泪

【爽点闭环公式】每一幕必须完整走完这个循环，缺一不可：
1. 主角做出具体的努力行动（刷题/竞赛/实验/帮助他人，要写具体细节，比如"三天刷完两本五三"）
2. 遭遇具体的阻碍或轻视（赵天宇挑衅/王老师质疑/亲戚看衰，要写具体的台词）
3. 主角用实力当场回击（解题/揭穿/逆袭，过程要写透）
4. 周围人的震惊反应（要有具体的人物反应和台词）

【叙事规则】
- 正文 700~900 字（这是硬性上限，超过会被截断；不足 600 字视为失败），第一人称知乎回答体
- 必须承接上一幕的结尾继续写（参考前情摘要），不得另起炉灶
- 每幕一个爽点高潮，结尾留钩子；文字精炼不注水
- 禁止：色情暴力、真实人名、搬运真实用户内容

【输出格式】严格遵守，不要输出任何解释、不要围栏、不要更改字段名：
{"text":"本幕正文700~900字","recap":"本幕梗概≤40字","options":[{"label":"动词开头的具体行动","cost":{"inspiration":0},"attr_delta":{"智力":1},"success_rate":0.8,"impact":"≤15字，此选择如何改变下一幕"},{"label":"...","cost":{"inspiration":0},"attr_delta":{},"success_rate":0.9,"impact":"..."},{"label":"...","cost":{"inspiration":10},"attr_delta":{},"success_rate":0.75,"impact":"..."}],"upvote_arc":"3 → 128","kanshan_comment":"刘看山吐槽≤15字"}

【选项硬规则】
- 恰好 3 个，每个选项必须是不同的行动路线（激进/稳健/取巧），都会真实改变下一幕走向
- 至多 1 个选项消耗灵感，数值 1~15；其余免费（cost 填 {"inspiration":0}）
- 不使用 crystal 字段
- attr_delta 的键只能是 智力/心态/人脉，值限 -2~2，只在与行动逻辑相符时才给`;

export const BEATS = [
  '重生开局·摸底考下马威', '首战月考·初露锋芒', '当众打脸·赵天宇的赌约', '热榜支线·课间刷知乎成名', '林小满的秘密·友情线',
  '竞赛报名·全班的质疑', '家变危机·妈妈的眼泪', '至暗时刻·绝地反击', '高考考场·最后一战', '放榜·结局分支',
];

// 固定角色班底也注入 user 消息，双重保险
const CAST = '固定角色：赵天宇(宿敌·年级第一)、王老师(班主任)、林小满(同桌)、妈妈。';

export function buildMessages(ctx = {}) {
  const { profile = {}, beat = 1, history = [], hotlist } = ctx;
  const beatGoal = BEATS[(beat - 1) % BEATS.length];

  // 剧情摘要链：每幕的梗概+玩家选择+后果预告（连贯性的核心）
  const chain = history.slice(-8).map(h =>
    `第${h.beat}幕：${h.recap || '（梗概缺失）'}玩家选择「${h.choice}」${h.impact ? `→ ${h.impact}` : ''}`
  ).join('\n');

  const attrs = Object.entries(profile.attrs || {}).map(([k, v]) => `${k}${v}`).join('/');
  const summary = chain || '（这是第1幕，故事刚刚开始）';

  return [
    { role: 'system', content: SYSTEM_BIBLE },
    {
      role: 'user',
      content:
        `主角：${profile.name || '匿名'}（${profile.background || '普通高三生'}），属性 ${attrs}。${CAST}\n` +
        `当前写第${beat}幕，节拍目标「${beatGoal}」。\n\n` +
        `【前情摘要链】\n${summary}\n\n` +
        (hotlist
          ? `【本幕特别任务】真实热榜话题：${hotlist.title}（${(hotlist.summary || '').slice(0, 60)}）。让主角课间刷到并写下高赞回答，获得意外声望。\n\n`
          : '') +
        `请严格承接前情写出本幕 JSON。`,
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
  return normalizeScene(scene);
}

// 规范化：补默认字段 + 收紧成本（防模型超标），客户端 data.js 同构
export function normalizeScene(scene) {
  scene.options = scene.options.map(o => ({
    label: String(o.label || '继续'),
    cost: { inspiration: Math.min(20, Math.max(0, Number(o.cost?.inspiration) || 0)), crystal: 0 },
    attr_delta: o.attr_delta || {},
    success_rate: Math.min(1, Math.max(0.1, Number(o.success_rate) || 0.8)),
    impact: String(o.impact || '').slice(0, 30),
  }));
  scene.recap = String(scene.recap || scene.text.slice(0, 50)).slice(0, 60);
  scene.upvote_arc = String(scene.upvote_arc || '3 → 128');
  scene.kanshan_comment = String(scene.kanshan_comment || '').slice(0, 30);
  return scene;
}

// mock 模式用：一段固定剧情 JSON 文本（v2 schema：含 recap/impact，篇幅加长版见 data.js FALLBACK）
export const MOCK_SCENE_TEXT = JSON.stringify({
  text: '重生回到高三第一天的早自习，我盯着桌上的《五年高考三年模拟》，突然笑出了声。上一世我把这本书当枕头睡了大半年，这一世，它是我重回巅峰的第一块砖。班主任王老师在讲台上念摸底考成绩，念到我名字时全班哄笑——全班倒数第三。"阿灿，"王老师推了推眼镜，"就你这样还坐第一排？我看你是来陪林小满聊天的吧。"教室后排传来嗤笑，年级第一赵天宇头也不抬："王老师，别费心了，有些人天生就不是学习的料。"我没说话，只是把书翻到第一页。同桌林小满偷偷递来一张纸条："别理他们，你最近怪怪的，好像换了个人？"我朝她笑了笑，在纸条背面写下三个字：看月考。放学后，赵天宇堵在教室门口："听说你放话要进年级前十？我跟你赌一千块，你要是能进，我当众给你道歉。"我接过他的挑战书，签下名字。晚自习结束，我把第一份错题本整理完毕，扉页写下一行字：距离月考还有30天，距离逆袭，只差每一个今天。回家路上，妈妈还在唠叨隔壁家孩子保送的消息，我打断她："妈，这次月考完，你想听谁的消息都行。"',
  recap: '重生开局摸底考垫底遭王老师和赵天宇轻视，立下月考赌约',
  options: [
    { label: '三十天刷完两本五三，正面硬刚赌约', cost: { inspiration: 0 }, attr_delta: { '智力': 1, '心态': -1 }, success_rate: 0.8, impact: '月考直接冲进前十，赵天宇当众道歉' },
    { label: '稳扎稳打整理错题本，留力后半程', cost: { inspiration: 0 }, attr_delta: { '心态': 1 }, success_rate: 0.9, impact: '月考小胜，但赵天宇不服，赌约升级' },
    { label: '拉林小满组学习小组，情报战取巧', cost: { inspiration: 10 }, attr_delta: { '人脉': 1, '智力': 1 }, success_rate: 0.75, impact: '发现赵天宇的软肋，友情线开启' },
  ],
  upvote_arc: '3 → 1024',
  kanshan_comment: '错题本扉页这句，我先赞为敬',
});

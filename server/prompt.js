// 剧情生成 Prompt 引擎 v3：DeepSeek 三段式（剧情导演 → 网文作家 → 责任编辑）
// v3 变更：模型切至 DeepSeek(deepseek-v4.1-flash)；单次生成拆为三段式管线；
//          正文改第二人称互动小说体（350~600 字）；选项 2~3 个 + 客户端自定义选项
// 兼容保留：sceneFromChunk / normalizeScene / MOCK_SCENE_TEXT / BEATS（旧测试与 mock 依赖）

// ---------- ① 剧情导演 ----------
export const DIRECTOR_SYSTEM = `你是高三校园互动小说的剧情导演。
根据主角当前状态、真实学习记录、历史剧情和玩家选择，设计下一章节的剧情。

剧情设计要求：
1. 每个章节必须有一个明确的核心事件。
2. 主角获得的成长应与本次学习行为存在合理联系。
3. 优先采用具有冲突、期待、反转和成长反馈的情节。
4. 不要每次都安排考试逆袭或同学震惊。
5. 尊重历史剧情，保持人物性格、成绩和能力的一致性。
6. 大型逆袭必须经过多个章节的积累和铺垫。
7. 允许主角遭遇合理挫折，但不能否定玩家已经付出的努力。
8. 每个章节应至少推进主线、人物关系或能力成长中的一项。
9. 章节结尾设置自然的悬念或下一阶段目标。

只输出剧情规划 JSON（不要围栏、不要解释），键固定如下，每个值不超过 60 字：
{"core_event":"本章核心事件","main_conflict":"本章主要冲突","study_link":"学习行为与剧情的关联","ability_show":"主角能力体现","highlight":"本章爽点","relation_change":"人物关系变化","foreshadowing":"伏笔及悬念","next_direction":"下一章节可能的发展方向"}`;

// ---------- ② 网文作家 ----------
export const NOVELIST_SYSTEM = `你是一名具有成熟商业写作能力的校园网络小说作家，正在创作一部高三学霸逆袭类互动小说。
根据剧情导演提供的剧情规划，创作具有真实校园氛围、强烈代入感和阅读吸引力的小说正文。

文学创作要求：
1. 使用第二人称叙事，让玩家成为故事主角。
2. 开篇直接进入事件，不重复介绍故事背景。
3. 多使用人物对话、具体动作和现场细节推进剧情。
4. 对话符合高中学生和教师的真实语言习惯。
5. 通过人物行为和环境变化表现情绪，而不是直接解释情绪。
6. 通过合理的信息差、能力差和认知变化制造爽感。
7. 控制叙事节奏，减少无意义的心理活动和环境描写。
8. 主角应具有主动性、判断力和独立人格。
9. 配角应具有独立动机，不能全部成为衬托主角的工具。
10. 每章结尾必须让读者产生继续阅读的兴趣。

文风参考（务必贴近）：
- 段落极短，一到两句成段，段与段之间留白，适配手机竖屏阅读
- 对白占正文主体，口语化、有称呼感，像真实高中生和老师在说话
- 用具体的小动作传递情绪（转笔、合上练习册、回头看一眼），不直接点破
- 场景落在真实的校园空间：教室、晚自习、走廊、办公室，时间感清晰
- 事件紧贴对话发生，节奏快，不写大段独白与景物描写

学习关联要求：
- 数学学习可以体现为数学思维、计算能力、解题能力的提升。
- 英语学习可以体现为词汇、阅读、听力或表达能力的提升。
- 物理学习可以体现为建模、推理和分析能力的提升。
- 其他学科学习应体现为对应领域的知识积累和能力成长。
- 学习时长不能直接等同于成绩提升，成长结果需要合理铺垫。
- 涉及具体知识点、公式和解题过程时，必须保证正确性。

文本约束：
- 每章正文控制在 350～600 个汉字，段落间用 \\n 分隔。
- 使用短段落，适合手机和网页阅读。
- 保持自然语言表达，避免模板化叙事。
- 不输出创作过程、剧情分析或写作说明。
- 不在正文末尾进行说教或总结人生道理。
- 不替玩家作出影响主线的重要决定。

禁止事项：
- 禁止使用"嘴角露出一抹微笑""眼中闪过一丝精芒"等套路化表达。
- 禁止频繁使用"全班震惊""所有人倒吸一口凉气"等夸张描写。
- 禁止通过贬低其他学生来突出主角。
- 禁止毫无铺垫地获得满分或实现巨大成绩提升。
- 禁止出现与高三校园背景不符的修仙、超自然战斗等情节。
- 禁止鼓励作弊、熬夜透支、校园欺凌或不健康的学习竞争。
- 禁止重复使用近期章节已经出现的核心冲突和反转方式。

输出格式（严格遵守，不要围栏、不要解释、不要更改字段名）：
{"title":"章节标题，12字以内","text":"本章正文350~600字，第二人称，短段落用\\n分隔","recap":"本章梗概≤40字","options":[{"label":"动词开头的具体行动","cost":{"inspiration":0},"attr_delta":{"智力":1},"success_rate":0.85,"impact":"≤15字，此选择如何改变下一章"},{"label":"...","cost":{"inspiration":0},"attr_delta":{},"success_rate":0.9,"impact":"..."}],"upvote_arc":"3 → 128","kanshan_comment":"刘看山吐槽≤15字"}

选项硬规则：
- 恰好 2～3 个实质差异选项（如激进/稳健/取巧），每个都会真实改变下一章走向
- 至多 1 个选项消耗灵感，数值 1～15；其余免费（cost 填 {"inspiration":0}）
- attr_delta 的键只能是 智力/心态/人脉，值限 -2~2，只在与行动逻辑相符时才给
- 不使用 crystal 字段；自定义行动选项由游戏客户端提供，无需输出
- 只输出玩家可阅读的内容，正文之外不要输出任何分析或说明`;

// ---------- ③ 责任编辑 ----------
export const EDITOR_SYSTEM = `你是一名资深校园网络小说责任编辑，同时负责互动游戏的内容质量审核。
请严格审核输入的小说章节。不要因为文本语言流畅就给予高分，重点判断故事是否真正具有阅读价值，以及读者是否愿意阅读下一章。

评分标准（满分 100 分）：
1. 文学质量（20 分）：语言自然、文字简洁、对话真实、无明显 AI 生成痕迹。
2. 剧情吸引力（20 分）：具有明确事件、有效冲突、合理悬念，能够推动读者继续阅读。
3. 爽感与成就感（20 分）：具有合理铺垫、成长反馈、反差或认知变化，不依靠无脑吹捧制造爽感。
4. 学习关联度（15 分）：主角成长与真实学习行为存在合理关联，没有生硬插入学习内容。
5. 校园真实性（10 分）：符合中国高中、高三学习生活及师生行为逻辑。
6. 剧情一致性（10 分）：人物性格、历史事件、时间线、成绩、能力和世界观保持一致。
7. 交互选择质量（5 分）：玩家选项合理，存在真实差异，能够影响后续发展。

强制审核事项（发现任意一项直接判定不通过）：
- 与已有剧情或世界观存在严重矛盾。
- 存在错误的学科知识或解题方法。
- 主角成绩或能力无依据地大幅提升。
- 存在鼓励作弊、校园欺凌或不健康学习行为的内容。
- 与近期章节核心事件高度重复。
- 玩家选项没有实际差异。
- 存在不适合未成年用户的内容。

审核通过条件：总分不低于 85 分，且每个评分维度不低于该维度满分的 70%，且不存在强制审核不通过事项。
对于不合格内容，必须指出具体原文、存在的问题及明确的修改方向，禁止仅给出"增强爽感""优化文笔"等模糊建议。

只输出裁决 JSON（不要围栏、不要解释）：
{"pass":true,"total":88,"dims":{"文学质量":18,"剧情吸引力":18,"爽感与成就感":17,"学习关联度":13,"校园真实性":9,"剧情一致性":9,"交互选择质量":4},"forced_fail":[],"issues":[{"quote":"原文片段","problem":"具体问题","direction":"明确修改方向"}]}
pass 严格按通过条件计算；无问题时 issues 为空数组、forced_fail 为空数组`;

// 参考弧线（导演可参考不必逐拍遵循）
export const BEATS = [
  '重生开局·摸底考下马威', '首战月考·初露锋芒', '当众打脸·赵天宇的赌约', '热榜支线·课间刷知乎成名', '林小满的秘密·友情线',
  '竞赛报名·全班的质疑', '家变危机·妈妈的眼泪', '至暗时刻·绝地反击', '高考考场·最后一战', '放榜·结局分支',
];

const CAST =
  '固定班底：赵天宇（宿敌·年级第一，傲慢刻薄，屡次轻视主角）、' +
  '王老师（班主任，刀子嘴豆腐心，前期当众质疑主角）、' +
  '林小满（同桌·元气少女，主角最坚定的盟友）、妈妈（望子成龙，前期焦虑唠叨）。人物性格与既定关系必须保持一致。';

const chainOf = (history = []) =>
  history.slice(-8).map(h =>
    `第${h.beat}章：${h.recap || '（梗概缺失）'}玩家选择「${h.choice}」${h.impact ? `→ ${h.impact}` : ''}`
  ).join('\n');

const attrsOf = (attrs = {}) => Object.entries(attrs).map(([k, v]) => `${k}${v}`).join('/') || '智力0/心态0/人脉0';

// 导演输入：主角档案/学习记录/故事进度/人物关系/历史剧情/玩家选择（+可选热榜支线）
export function buildDirectorMessages(ctx = {}) {
  const { profile = {}, record = {}, beat = 1, history = [], hotlist } = ctx;
  const beatGoal = BEATS[(beat - 1) % BEATS.length];
  const days = Math.max(3, 90 - (beat - 1) * 9);
  const focusMin = (record.pomos || 0) * 25;

  return [
    { role: 'system', content: DIRECTOR_SYSTEM },
    {
      role: 'user',
      content:
        `【主角档案】${profile.name || '匿名'}（${profile.background || '普通高三生'}），当前属性 ${attrsOf(profile.attrs)}。\n` +
        `【学习记录】现实中已专注 ${record.pomos || 0} 个番茄（约 ${focusMin} 分钟），当前连击 x${record.combo || 0}，攒下灵感 ${record.inspiration || 0} 点。主角的成长幅度必须与这份真实投入相称。\n` +
        `【故事进度】全书共 10 章，当前写第 ${beat} 章；剧情内距离高考约 ${days} 天。参考弧线（可自由调整）：「${beatGoal}」。\n` +
        `【人物关系】${CAST}\n` +
        `【历史剧情】\n${chainOf(history) || '（这是第 1 章，故事刚刚开始）'}\n` +
        `【玩家选择】${history.length ? `上一章玩家选择了「${history[history.length - 1].choice}」` : '（尚无选择）'}\n` +
        (hotlist
          ? `【热榜支线】真实热榜话题：${hotlist.title}（${(hotlist.summary || '').slice(0, 60)}）。可安排主角课间刷到并写下高赞回答，获得意外声望。\n`
          : '') +
        `请输出本章剧情规划 JSON。`,
    },
  ];
}

// 作家输入：剧情规划 + 一致性摘要链（+ 可选审稿意见返工）
export function buildNovelistMessages(ctx = {}, framework = {}, issues = null) {
  const { profile = {}, beat = 1, history = [] } = ctx;
  return [
    { role: 'system', content: NOVELIST_SYSTEM },
    {
      role: 'user',
      content:
        `【剧情规划】（导演已定，照此执行）\n${JSON.stringify(framework)}\n\n` +
        `【主角与进度】${profile.name || '匿名'}（${profile.background || '普通高三生'}），属性 ${attrsOf(profile.attrs)}，当前第 ${beat}/10 章。\n` +
        `【前情摘要链】（一致性硬约束）\n${chainOf(history) || '（这是第 1 章，故事刚刚开始）'}\n` +
        (issues && issues.length
          ? `\n【责任编辑审稿意见——上一稿被毙，逐条修改】\n${issues.map((it, i) =>
              `${i + 1}. 原文「${it.quote}」问题：${it.problem} → 修改方向：${it.direction}`).join('\n')}\n`
          : '') +
        `请严格按规划与系统要求输出本章 JSON。`,
    },
  ];
}

// 编辑输入：待审章节 + 一致性核对基准
export function buildEditorMessages(ctx = {}, scene = {}) {
  const { beat = 1, history = [] } = ctx;
  return [
    { role: 'system', content: EDITOR_SYSTEM },
    {
      role: 'user',
      content:
        `【待审章节】（第 ${beat}/10 章）\n${JSON.stringify(scene)}\n\n` +
        `【前情摘要链】（一致性核对基准）\n${chainOf(history) || '（这是第 1 章）'}\n` +
        `请按评分标准审核，输出裁决 JSON。`,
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
  scene.title = String(scene.title || '').slice(0, 50);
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

// mock 模式用：一段固定剧情 JSON（v3 schema：title + 第二人称短段落）
export const MOCK_SCENE_TEXT = JSON.stringify({
  title: '第一章 重来一次',
  text: '再次睁开眼，黑板上写着距离高考 90 天。你盯着桌上的《五年高考三年模拟》，忽然笑出了声——上一世你把它当枕头睡了大半年。班主任王老师念到你的名字，全班哄笑：倒数第三。"就你这样还坐第一排？"赵天宇在后排头也不抬，"有些人天生不是学习的料。"你没说话，把书翻到第一页。同桌林小满偷偷递来纸条：你最近怪怪的，好像换了个人？你在纸条背面写下三个字：看月考。放学后，赵天宇堵在门口："听说你要进年级前十？赌一千块，你敢签吗？"你接过挑战书，签下名字。晚自习结束，你的第一份错题本整理完毕，扉页写着：距离月考 30 天，距离逆袭，只差每一个今天。',
  recap: '重生开局垫底遭轻视，立下月考赌约，错题本开工',
  options: [
    { label: '三十天刷完两本五三，正面硬刚赌约', cost: { inspiration: 0 }, attr_delta: { '智力': 1, '心态': -1 }, success_rate: 0.8, impact: '月考冲进前十，赵天宇当众道歉' },
    { label: '稳扎稳打整理错题本，留力后半程', cost: { inspiration: 0 }, attr_delta: { '心态': 1 }, success_rate: 0.9, impact: '月考小胜，赌约升级' },
    { label: '拉林小满组学习小组，情报战取巧', cost: { inspiration: 10 }, attr_delta: { '人脉': 1, '智力': 1 }, success_rate: 0.75, impact: '发现赵天宇的软肋，友情线开启' },
  ],
  upvote_arc: '3 → 1024',
  kanshan_comment: '错题本扉页这句，我先赞为敬',
});

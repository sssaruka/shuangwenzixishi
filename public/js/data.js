// 内容数据层：节拍标题 / 兜底剧情 / 敏感词 / 结局定义（策划案 §3）

// 每幕的知乎问题化标题（阅读器的问题卡用）
export const BEAT_TITLES = [
  '重生回到高三第一天，是一种什么体验？',
  '第一次月考从倒数冲进年级前十，有多爽？',
  '被全班质疑后当众打脸，是什么感受？',
  '高三课间刷知乎刷到热榜，是什么体验？',
  '有一个并肩作战的同桌，是什么体验？',
  '以黑马姿态参加学科竞赛，是什么体验？',
  '高三遇到家庭变故，是怎么撑过来的？',
  '至暗时刻如何完成绝地反转？',
  '高考当天坐在考场里，是什么体验？',
  '如果重生一次，你会怎么过高三？',
];

// 兜底剧情 v2：固定班底 + 爽点闭环 + recap/impact（LLM 故障/超时/内容安全命中时无缝顶上，策划案 §4.3）
export const FALLBACK_SCENES = [
  {
    text: `重生第三十天，凌晨五点半，闹钟没响我就醒了。台灯下摊开的错题本已经写满三百页，每一页右上角都标着日期——这是我给上一世的自己写的答辩状。早读课，王老师把一叠试卷拍在我桌上："阿灿，摸底考你倒数第三，我教了二十年书，见过太多三分钟热度的。你要是能坚持一个月，我名字倒着写。"教室里哄的一声笑了。赵天宇在后排翘着腿接话："王老师，跟他较什么真，人家目标是年级前十呢。"又是一阵哄笑。我没抬头，把上周整理的函数错题从头到尾重做了一遍，午休时直接拿着三道全对的压轴题敲开办公室："老师，这类的题，我想跟您讨论第二种解法。"王老师看着卷子沉默了十秒，抬眼时表情已经不一样了："……你下午放学来一趟，我给你划几道竞赛题。"消息传回班里，哄笑过的人都没吭声。林小满凑过来小声说："你最近真的很邪门啊。"我把错题本推给她看扉页——上面写着：逆袭不是一个瞬间，是把每一个别人看不见的清晨，都变成台阶。`,
    recap: '错题本写满三百页，用压轴题敲开办公室，王老师态度转变',
    options: [
      { label: '放学去办公室啃竞赛题', cost: { inspiration: 0 }, attr_delta: { '智力': 1 }, success_rate: 0.85, impact: '提前解锁竞赛线，赵天宇坐不住了' },
      { label: '把错题方法整理成册全班共享', cost: { inspiration: 0 }, attr_delta: { '人脉': 1, '心态': 1 }, success_rate: 0.9, impact: '收获全班好感，王老师当众表扬' },
      { label: '加练一套理综卷趁热打铁', cost: { inspiration: 12 }, attr_delta: { '智力': 1, '心态': -1 }, success_rate: 0.75, impact: '月考再进一步，但熬垮了身体埋隐患' },
    ],
    upvote_arc: '3 → 8920',
    kanshan_comment: '三百页错题本，我先敬你是条汉子',
  },
  {
    text: `月考成绩贴出来那天，走廊的公告栏被围得水泄不通。红榜第三行，我的名字。人群安静了两秒，然后炸开："倒数第三进年级前十？""这剧本谁写的？"赵天宇分开人群走到榜前，盯着看了足足半分钟，脸色从红到白。他猛地转身："下次考试我要是压不回你，我把'年级第一'四个字倒过来写！"我合上手里的单词本："好啊，不过先说好——"我指了指榜上他的名字，"上次赌约的一千块和当众道歉，今天先结一下。"整个走廊倒吸凉气的声音我听得清清楚楚。王老师不知什么时候站在人群后面，这回没有泼冷水，只是抬手在我肩上按了按："进办公室说，我给你妈打个电话。"电话那头妈妈的声音都是抖的，反复就一句："真的是我儿子吗？真的是我儿子吗？"。晚上回家，餐桌上多了一道排骨。妈妈没唠叨，就说了句："吃完了早点睡。"我知道，这局，扳回来了。`,
    recap: '月考冲进年级前十，赵天宇被迫当众道歉并立新赌约',
    options: [
      { label: '乘胜追击，报名物理竞赛', cost: { inspiration: 0 }, attr_delta: { '智力': 1 }, success_rate: 0.85, impact: '进入竞赛线，遭遇更强的对手' },
      { label: '稳住节奏，主攻高考科目', cost: { inspiration: 0 }, attr_delta: { '心态': 1 }, success_rate: 0.9, impact: '基础更牢，但赵天宇在竞赛上抢先手' },
      { label: '拉林小满组双人学习小组', cost: { inspiration: 8 }, attr_delta: { '人脉': 1, '智力': 1 }, success_rate: 0.8, impact: '友情线升温，获得关键情报' },
    ],
    upvote_arc: '3 → 2.1w',
    kanshan_comment: '让年级第一倒着写字，这钱我出',
  },
  {
    text: `物理竞赛初赛前夜，教室只剩我一个人。桌上摊着三个月的竞赛题集，页边写满批注。赵天宇不知什么时候站在门口，手里转着笔："知道吗，这题集我初二就刷完了。你现在的样子，像极了一只想跟火车赛跑的蜗牛。"我把最后一道大题解完，合上笔帽："火车也会晚点。何况——"我把演算纸推过去，"这道题你的解法漏了一个边界条件，第二问会算出负质量。"他愣住，抓过纸快速扫了一遍，脸色慢慢变了。第二天初赛，那道题原题出现，分值二十。出考场时赵天宇从我身边走过，脚步停了半秒："……决赛见。"这三个字，是我重生以来听过他说的第一句人话。林小满在门口举着水瓶等我，一边给我递水一边咋咋呼呼："刚才赵天宇那表情绝了！我得记进小本本！"王老师在办公室门口抽烟——被他掐了又点的样子出卖了——见我出来，只说了四个字："别飘，继续。"。`,
    recap: '竞赛初赛指出赵天宇解法漏洞，宿敌首次露出敬意',
    options: [
      { label: '全力冲刺决赛，冲击省一', cost: { inspiration: 0 }, attr_delta: { '智力': 1, '心态': -1 }, success_rate: 0.8, impact: '决赛一战成名，但体力透支' },
      { label: '匀出时间保高考基本盘', cost: { inspiration: 0 }, attr_delta: { '心态': 1 }, success_rate: 0.9, impact: '两条战线都稳，故事转向家庭线' },
      { label: '和赵天宇化敌为友组队备考', cost: { inspiration: 10 }, attr_delta: { '人脉': 1, '智力': 1 }, success_rate: 0.7, impact: '宿敌变盟友，解锁隐藏剧情' },
    ],
    upvote_arc: '3 → 4.6w',
    kanshan_comment: '火车也会晚点，蜗牛干得漂亮',
  },
  {
    text: `家里出事的消息是林小满先知道的。那天晚自习她一直欲言又止，最后塞给我一张纸条：你妈妈中午来学校找王老师，好像……你爸的公司出问题了。我心里一沉。上一世这个时间点，家里正是最难的时候，而我正在网吧里通宵，一无所知。下课铃一响我就往家跑。推开门，妈妈坐在沙发上，茶几上放着一沓账单，见我进来慌忙去收。我按住她的手，第一次以一个"大人"的姿态："妈，多少？"她眼圈一下红了："大人的事你不用管，你只管念你的书。"我把这三个月的错题本、成绩单、竞赛初赛的排名一样一样摆在她面前："你看，我能行的。家里的事，我们仨一起扛。今晚开始，我每周家教两次，能挣一点是一点。"妈妈摸着那张年级前十的成绩单，眼泪砸在纸上，却笑了："好，好，我儿子长大了。"那一晚我学到比任何压轴题都重要的东西：逆袭不只是分数，是在命运出手时，你有资格说"我来"。`,
    recap: '家中生变，主角用成绩和担当稳住妈妈，学会共同扛起',
    options: [
      { label: '做家教分担家用，学业不停', cost: { inspiration: 0 }, attr_delta: { '心态': 1, '人脉': 1 }, success_rate: 0.85, impact: '家境慢慢好转，王老师暗中相助' },
      { label: '全力冲刺竞赛奖金路线', cost: { inspiration: 0 }, attr_delta: { '智力': 1 }, success_rate: 0.8, impact: '决赛奖金成为转机，压力拉满' },
      { label: '向王老师和学校申请助学金', cost: { inspiration: 6 }, attr_delta: { '人脉': 1, '心态': 1 }, success_rate: 0.8, impact: '意外获得匿名资助，身世线索浮现' },
    ],
    upvote_arc: '3 → 7.8w',
    kanshan_comment: '"我来"两个字，比一百句加油都重',
  },
  {
    text: `高考前最后一节晚自习，教室后墙的倒计时牌写着"1"。王老师破天荒没讲题，就站在讲台上看着我们，看了很久："我教了二十年书，见过太多聪明的孩子。但阿灿——"他顿了顿，看了我一眼，"是我见过唯一一个把'努力'两个字写成三百页错题本的。明天进考场，你们谁都别怕。"赵天宇在前面没回头，但他的耳朵是红的。散场时他扔给我一瓶水："考场见。这次，别让我。"我拧开水瓶喝了一口，是甜的。走出教学楼，妈妈站在校门口的梧桐树下，手里拎着保温桶，里面是她凌晨四点起来炖的汤。林小满在后面喊："考完去看海啊——说好的！"我回头朝他们挥手。上一世的这个夜晚，我在网吧里对人生认输。这一世，我带着三百页错题本、一场还没兑现的赌约、和一群把我当自己人的家伙，走向考场。风把梧桐叶吹得哗哗响，像掌声。`,
    recap: '高考前夜全班和解，妈妈林小满守候，一切就绪只欠东风',
    options: [
      { label: '平常心应考，稳字当头', cost: { inspiration: 0 }, attr_delta: { '心态': 1 }, success_rate: 0.9, impact: '稳定发挥，走向清北结局线' },
      { label: '放手一搏押注压轴题', cost: { inspiration: 0 }, attr_delta: { '智力': 1, '心态': -1 }, success_rate: 0.7, impact: '高风险高回报，结局波动剧烈' },
      { label: '考后把学习方法写成知乎回答', cost: { inspiration: 10 }, attr_delta: { '人脉': 1 }, success_rate: 0.8, impact: '意外爆红，解锁隐藏结局线索' },
    ],
    upvote_arc: '3 → 10w+',
    kanshan_comment: '三百页错题本，明天就是它的答辩现场',
  },
];

// 天赋池（人生重开模拟器式三选一；稀有度权重 灰45/蓝35/紫15/橙5，重开世数越多高稀有权重越高）
export const TALENTS = [
  { id: 'friend',    name: '刘看山之友',   emoji: '🤝', rarity: '灰', desc: '小卖部所有道具 8 折' },
  { id: 'iron',      name: '铁人',         emoji: '🦾', rarity: '灰', desc: '完美番茄额外 +5 结晶' },
  { id: 'reader',    name: '课外书虫',     emoji: '📚', rarity: '灰', desc: '每读完一章 +2 灵感' },
  { id: 'eidetic',   name: '过目不忘',     emoji: '🧠', rarity: '蓝', desc: '智力检定成功率 +10%' },
  { id: 'timemaster',name: '时间管理大师', emoji: '⏰', rarity: '蓝', desc: '番茄时长 25→20 分钟（结算强度不变）' },
  { id: 'social',    name: '社交牛人',     emoji: '🗣️', rarity: '蓝', desc: '消耗灵感的选项成本减半' },
  { id: 'flow',      name: '心流',         emoji: '🌊', rarity: '蓝', desc: '完整番茄额外 +3 灵感' },
  { id: 'desperate', name: '破釜沉舟',     emoji: '🔥', rarity: '紫', desc: '心态 ≤2 时所有检定 +15%' },
  { id: 'fire',      name: '连胜体质',     emoji: '⚡', rarity: '紫', desc: '连击乘数上限 1.5 → 1.8' },
  { id: 'reviewer',  name: '复盘大师',     emoji: '📓', rarity: '紫', desc: '检定未通过时 +3 灵感安慰' },
  { id: 'reborn',    name: '重生者记忆',   emoji: '🌀', rarity: '橙', desc: '第 5 章解锁「前世记忆」隐藏支线' },
  { id: 'muse',      name: '缪斯眷顾',     emoji: '✍️', rarity: '橙', desc: '自定义行动免费，且成功时随机属性 +1' },
];

const RARITY_WEIGHT = { '灰': 45, '蓝': 35, '紫': 15, '橙': 5 };

// 抽 n 张不重复天赋（runs 用于重开扩池：高稀有权重提升）
export function drawTalents(runs = 0, n = 3) {
  const pool = TALENTS.map(t => ({
    t,
    w: RARITY_WEIGHT[t.rarity] * ((t.rarity === '紫' || t.rarity === '橙') && runs >= 2 ? 1.5 : 1),
  }));
  const picked = [];
  while (picked.length < Math.min(n, TALENTS.length)) {
    const total = pool.filter(p => !picked.includes(p)).reduce((s, p) => s + p.w, 0);
    let r = Math.random() * total;
    for (const p of pool) {
      if (picked.includes(p)) continue;
      r -= p.w;
      if (r <= 0) { picked.push(p); break; }
    }
  }
  return picked.map(p => p.t);
}

// 基础敏感词表（内容安全二道过滤，命中整幕换兜底）
// 注意精确到词，避免误杀高三正常词汇（裸考/枪手/押题等）
export const SENSITIVE_WORDS = [
  '手枪', '枪击', '枪械', '血腥', '裸体', '裸照', '色情', '毒品', '赌博', '自杀', '自残',
  '习近平', '毛泽东', '政府', '文革', '六四', '台独', '藏独',
];

export function hitsSensitive(text = '') {
  return SENSITIVE_WORDS.some(w => text.includes(w));
}

// Scene 解析（与 server/prompt.js 同构的客户端副本——浏览器无法导入 server 目录）
export function parseScene(fullText) {
  const m = String(fullText).match(/\{[\s\S]*\}/);
  if (!m) throw new Error('bad json');
  let scene;
  try { scene = JSON.parse(m[0]); } catch { throw new Error('bad json'); }
  if (!scene || typeof scene !== 'object' || !scene.text || !Array.isArray(scene.options) || scene.options.length < 2) {
    throw new Error('bad shape');
  }
  scene.title = String(scene.title || '').slice(0, 50);
  scene.options = scene.options.map(o => {
    const ck = o.check && o.check.attr ? {
      attr: ['智力', '心态', '人脉'].includes(o.check.attr) ? o.check.attr : '智力',
      difficulty: Math.min(5, Math.max(1, Number(o.check.difficulty) || 3)),
    } : null;
    return {
      label: String(o.label || '继续'),
      cost: { inspiration: Math.min(20, Math.max(0, Number(o.cost?.inspiration) || 0)), crystal: 0 },
      check: ck,
      kind: ['激进', '稳健', '取巧', '社交', '创造'].includes(o.kind) ? o.kind : null,
      attr_delta: o.attr_delta || {},
      // 无 check 的旧格式走原 success_rate；有 check 的给个不含属性的基础率（客户端 checkRate 会按玩家属性重算）
      success_rate: ck
        ? Math.min(0.95, Math.max(0.15, 0.95 - ck.difficulty * 0.12))
        : Math.min(1, Math.max(0.1, Number(o.success_rate) || 0.8)),
      impact: String(o.impact || '').slice(0, 30),
    };
  });
  scene.quality = scene.quality && Number.isFinite(Number(scene.quality.total))
    ? { total: Math.round(Number(scene.quality.total)) } : null;
  scene.foreshadowing = String(scene.foreshadowing || '').slice(0, 80);
  scene.recap = String(scene.recap || scene.text.slice(0, 50)).slice(0, 60);
  scene.upvote_arc = String(scene.upvote_arc || '3 → 128');
  scene.kanshan_comment = String(scene.kanshan_comment || '').slice(0, 30);
  return scene;
}

// 从 upvote_arc（如 "3 → 10w+"）解析最终赞同数
export function parseUpvotes(arc = '') {
  const nums = String(arc).match(/([\d.]+)\s*(?:[wW万]\+?)?/g) || ['3'];
  const last = nums[nums.length - 1];
  const m = last.match(/([\d.]+)/);
  let n = parseFloat(m[1]);
  if (/[wW万]/.test(last)) n *= 10000;
  return Math.round(n);
}

// 结局定义（策划案 §3.1 + 行为驱动改造）
export const ENDINGS = [
  { id: 'qingbei', name: '清北上岸', emoji: '🏆', desc: '综合实力登顶，录取通知书闪着光', hint: '综合分 ≥ 12' },
  { id: 'yiben',   name: '普通一本也精彩', emoji: '🎓', desc: '逆袭成功，人生不止一种答案', hint: '综合分 ≥ 8' },
  { id: 'fudu',    name: '复读再战', emoji: '📖', desc: '差一步到位，但你知道怎么赢', hint: '综合分 < 8' },
  { id: 'emo',     name: 'emo 退场', emoji: '🌫️', desc: '心态归零——休息一下吧，别硬撑', hint: '心态 ≤ 0 时触发' },
  { id: 'hidden',  name: '不高考，去写爽文', emoji: '✍️', desc: '你写的高赞回答被出版社看中，成为百万赞大V', hint: '真实专注 ≥15 番茄 + 自定义行动 ≥3 次 + ≥3 种不同路线' },
];

// 隐藏结局改为玩家行为驱动（不再依赖模型 upvote_arc 文案）
export function meetsHidden(state) {
  return (state.pomos || 0) >= 15
    && (state.customActions || 0) >= 3
    && ((state.choiceKinds || []).length >= 3 || (state.customActions || 0) >= 5);
}

export function judgeEnding(state) {
  if ((state.attrs['心态'] || 0) <= 0) return ENDINGS.find(e => e.id === 'emo');
  const score = (state.attrs['智力'] || 0) + (state.attrs['心态'] || 0) + (state.attrs['人脉'] || 0) + Math.floor(state.pomos / 4);
  if (score >= 12) return ENDINGS.find(e => e.id === 'qingbei');
  if (score >= 8) return ENDINGS.find(e => e.id === 'yiben');
  return ENDINGS.find(e => e.id === 'fudu');
}

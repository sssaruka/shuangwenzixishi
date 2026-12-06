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

// 兜底剧情：5 幕蒙太奇（不依赖前情，LLM 故障/超时/内容安全命中时无缝顶上，策划案 §4.3）
export const FALLBACK_SCENES = [
  {
    text: '凌晨五点半，闹钟没响我就醒了。重生第三十七天，生物钟已经先于我的意志完成了改造。台灯下摊开的错题本越来越厚，每一页都写着日期——这是我给上一世的自己写的答辩状。课间，有人在小声议论："他是不是疯了，突然这么拼。"我笑了笑，翻开下一套卷子。窗外的天刚蒙蒙亮，操场上只有我一个人在背单词，声音在冷空气里格外清晰。我知道，逆袭不是一个瞬间，而是把每一个别人看不见的清晨，都变成台阶。',
    options: [
      { label: '继续保持节奏', cost: { inspiration: 0 }, attr_delta: { '心态': 1 }, success_rate: 0.9 },
      { label: '加练一套数学卷', cost: { inspiration: 15 }, attr_delta: { '智力': 1 }, success_rate: 0.8 },
      { label: '拉同学一起晨读', cost: { inspiration: 5 }, attr_delta: { '人脉': 1 }, success_rate: 0.7 },
    ],
    upvote_arc: '3 → 892',
    kanshan_comment: '凌晨五点半的闹钟，我先敬你是条汉子',
  },
  {
    text: '又一次晚自习，教室里只剩下笔尖划过纸面的沙沙声。我把这周的错题重新抄了一遍，忽然发现上周还不会的题型，现在已经能一眼看穿出题人的意图。这种感觉像什么呢——像在黑夜里挖隧道，一锹一锹，忽然有一缕光透了进来。同桌凑过来看我的笔记，愣了半天："你这字……怎么突然好看了？"我说："因为写它的人不一样了。"回家的路上，路灯把影子拉得很长，我第一次觉得，孤独是可以享受的。',
    options: [
      { label: '整理错题方法论', cost: { inspiration: 10 }, attr_delta: { '智力': 1 }, success_rate: 0.8 },
      { label: '帮同桌讲一道题', cost: { inspiration: 5 }, attr_delta: { '人脉': 1 }, success_rate: 0.75 },
      { label: '早点休息养精神', cost: { inspiration: 0 }, attr_delta: { '心态': 1 }, success_rate: 0.9 },
    ],
    upvote_arc: '3 → 1567',
    kanshan_comment: '笔记变好看，是人变认真的证据',
  },
  {
    text: '月考成绩贴出来的那天，走廊里围满了人。我的名字在红榜上的位置又往前挪了一截，不高，但足够让某些人闭嘴。曾经当众嘲笑我的那位，路过时眼神复杂地看了我一眼，什么也没说。我没有得意——上一世的我就是太在乎这些眼光，才一步步输掉的。我把成绩单折好夹进错题本，转身回教室继续做题。真正的对手从来不是他们，是昨天的自己。晚自习下课，班主任在走廊叫住我："最近状态不错，保持住。"我点头。风把试卷吹得哗哗响，像掌声。',
    options: [
      { label: '乘胜追击刷难题', cost: { inspiration: 15 }, attr_delta: { '智力': 1 }, success_rate: 0.75 },
      { label: '稳住心态查漏补缺', cost: { inspiration: 0 }, attr_delta: { '心态': 1 }, success_rate: 0.9 },
      { label: '感谢老师的关注', cost: { inspiration: 5 }, attr_delta: { '人脉': 1 }, success_rate: 0.8 },
    ],
    upvote_arc: '3 → 4306',
    kanshan_comment: '让某些人闭嘴的最好方式，是红榜',
  },
  {
    text: '周末的图书馆，我占了个靠窗的位置。阳光斜斜地铺在桌面上，把《五年高考三年模拟》的封面照得发亮。邻座是个陌生女生，也在刷题，我们谁也没打扰谁，却在同一个空间里各自拼命。中午出去吃饭，回来发现她帮我守住了座位，还留了张纸条："帮你占着，加油。"我笑了笑，把纸条夹进书里。高三就是这样，人和人之间隔着题海，又靠着一句"加油"连在一起。下午做了一套理综，错的比上周少了六道。日子平淡，但每一步都算数。',
    options: [
      { label: '回赠一张加油纸条', cost: { inspiration: 5 }, attr_delta: { '人脉': 1 }, success_rate: 0.8 },
      { label: '继续刷完这套理综', cost: { inspiration: 10 }, attr_delta: { '智力': 1 }, success_rate: 0.8 },
      { label: '闭眼休息十分钟', cost: { inspiration: 0 }, attr_delta: { '心态': 1 }, success_rate: 0.9 },
    ],
    upvote_arc: '3 → 2103',
    kanshan_comment: '陌生人的加油纸条，是高三限定温柔',
  },
  {
    text: '距离高考还有一百天。教室后墙的倒计时牌每天翻一页，像心跳。我翻开这几个月攒下的错题本，从第一页看到最后一页，忽然有点想哭——原来我已经走了这么远。开学时那个全班倒数第三的我，现在能稳定在年级前五十。这不是奇迹，这只是两百多个清晨和深夜的复利。同桌递来一颗糖："百日誓师大会上，老师点名表扬你了。"我把糖含在嘴里，是橘子味的。上一世这个时候，我正在网吧里通宵。这一世，我坐在教室里，心里亮堂堂的。',
    options: [
      { label: '写下百日冲刺计划', cost: { inspiration: 10 }, attr_delta: { '智力': 1, '心态': 1 }, success_rate: 0.8 },
      { label: '和同桌击掌约定', cost: { inspiration: 5 }, attr_delta: { '人脉': 1, '心态': 1 }, success_rate: 0.85 },
      { label: '给自己放半天假', cost: { inspiration: 0 }, attr_delta: { '心态': 2 }, success_rate: 0.9 },
    ],
    upvote_arc: '3 → 9999+',
    kanshan_comment: '两百多个清晨的复利，才是真爽文',
  },
];

// 基础敏感词表（内容安全二道过滤，命中整幕换兜底）
export const SENSITIVE_WORDS = [
  '枪', '刀杀', '血腥', '裸', '色情', '毒品', '赌博', '自杀', '自残',
  '习近平', '毛泽东', '政府', '文革', '六四', '台独', '藏独',
];

export function hitsSensitive(text = '') {
  return SENSITIVE_WORDS.some(w => text.includes(w));
}

// Scene 解析（与 server/prompt.js sceneFromChunk 同构的客户端副本——浏览器无法导入 server 目录）
export function parseScene(fullText) {
  const m = String(fullText).match(/\{[\s\S]*\}/);
  if (!m) throw new Error('bad json');
  let scene;
  try { scene = JSON.parse(m[0]); } catch { throw new Error('bad json'); }
  if (!scene || typeof scene !== 'object' || !scene.text || !Array.isArray(scene.options) || scene.options.length < 2) {
    throw new Error('bad shape');
  }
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

// 从 upvote_arc（如 "3 → 10w+"）解析最终赞同数
export function parseUpvotes(arc = '') {
  const nums = String(arc).match(/([\d.]+)\s*(?:[wW万]\+?)?/g) || ['3'];
  const last = nums[nums.length - 1];
  const m = last.match(/([\d.]+)/);
  let n = parseFloat(m[1]);
  if (/[wW万]/.test(last)) n *= 10000;
  return Math.round(n);
}

// 结局定义（策划案 §3.1，5 结局）
export const ENDINGS = [
  { id: 'qingbei', name: '清北上岸', emoji: '🏆', desc: '综合实力登顶，录取通知书闪着光', hint: '综合分 ≥ 12' },
  { id: 'yiben',   name: '普通一本也精彩', emoji: '🎓', desc: '逆袭成功，人生不止一种答案', hint: '综合分 ≥ 8' },
  { id: 'fudu',    name: '复读再战', emoji: '📖', desc: '差一步到位，但你知道怎么赢', hint: '综合分 < 8' },
  { id: 'emo',     name: 'emo 退场', emoji: '🌫️', desc: '心态归零——休息一下吧，别硬撑', hint: '心态 ≤ 0 时触发' },
  { id: 'hidden',  name: '不高考，去写爽文', emoji: '✍️', desc: '你写的高赞回答被出版社看中，成为百万赞大V', hint: '累计赞同 ≥ 10w 隐藏结局' },
];

export function judgeEnding(state) {
  if (state.upvotes >= 100000) return ENDINGS.find(e => e.id === 'hidden');
  if ((state.attrs['心态'] || 0) <= 0) return ENDINGS.find(e => e.id === 'emo');
  const score = (state.attrs['智力'] || 0) + (state.attrs['心态'] || 0) + (state.attrs['人脉'] || 0) + Math.floor(state.pomos / 4);
  if (score >= 12) return ENDINGS.find(e => e.id === 'qingbei');
  if (score >= 8) return ENDINGS.find(e => e.id === 'yiben');
  return ENDINGS.find(e => e.id === 'fudu');
}

// 存档模型 + localStorage 读写（策划案 §2.5 + 游戏性优化方案）
const KEY = 'zixishi.save.v1';

export const BACKGROUNDS = [
  { id: 'xuezha',  name: '学渣觉醒', desc: '跌过谷底，心态稳得可怕', bonus: { '心态': 1 } },
  { id: 'zhongbu', name: '中不溜秋', desc: '朋友多，路子野',         bonus: { '人脉': 1 } },
  { id: 'pianke',  name: '偏科天才', desc: '一科封神，其余随缘',     bonus: { '智力': 1 } },
];

export const FOCUS_TIERS = [25, 45, 90];

export function newGame({ name, gender, backgroundId } = {}) {
  const bg = BACKGROUNDS.find(b => b.id === backgroundId) || BACKGROUNDS[0];
  return {
    name: name || '匿名玩家',
    gender: gender || '其他',
    background: bg.name,
    backgroundId: bg.id,
    attrs: { '智力': 0, '心态': 2, '人脉': 0, ...bg.bonus },  // 基础心态 2：检定惩罚打不穿开局（策划案数值修订）
    unspent: 5,
    resources: { inspiration: 0, crystal: 0 },
    combo: 0,
    pomos: 0,
    beat: 1,          // 1..10
    history: [],      // [{beat, recap, choice, impact}]
    endings: {},      // {endingId: true}（跨周目）
    xp: 0,            // 阅历点（局外元进度）
    runs: 0,          // 重开世数（跨周目）
    upvotes: 0,       // 本局累计赞同（纯演出数字）
    phase: 'create',  // create|talent|focus|break|ending

    // ---- 游戏性优化 P0 ----
    talent: null,            // 本世天赋（三选一）
    inventory: { reroll: 0 }, // 商店道具（命运重骰）
    flags: [],               // 未回收伏笔 [{text, sinceBeat}]，下一章回灌给导演
    userForeshadow: null,    // 伏笔笔：玩家指定下章伏笔（一次性）
    extraOption: false,      // 双选项道具：下章多 1 个选项
    customActions: 0,        // 自定义行动次数（隐藏结局条件）
    choiceKinds: [],         // 选项路线多样度（隐藏结局条件）
    qualityBest: 0,          // 单章最高编辑评分
    highlights: 0,           // 90+ 分名场面章数
    prefFocusMin: 25,        // 番茄时长档偏好 25/45/90
    talentCollection: {},    // 天赋图鉴 {id: true}（跨周目）
    rerolls: 0,              // 天赋重抽券（跨周目，解锁新结局 +1）
    authorMode: false,       // 全结局标记（跨周目）
  };
}

export function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function save(s) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

export function reset() {
  localStorage.removeItem(KEY);
}

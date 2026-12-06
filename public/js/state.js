// 存档模型 + localStorage 读写（策划案 §2.5）
const KEY = 'zixishi.save.v1';

export const BACKGROUNDS = [
  { id: 'xuezha',  name: '学渣觉醒', desc: '跌过谷底，心态稳得可怕', bonus: { '心态': 1 } },
  { id: 'zhongbu', name: '中不溜秋', desc: '朋友多，路子野',         bonus: { '人脉': 1 } },
  { id: 'pianke',  name: '偏科天才', desc: '一科封神，其余随缘',     bonus: { '智力': 1 } },
];

export function newGame({ name, gender, backgroundId }) {
  const bg = BACKGROUNDS.find(b => b.id === backgroundId) || BACKGROUNDS[0];
  return {
    name: name || '匿名玩家',
    gender: gender || '其他',
    background: bg.name,
    backgroundId: bg.id,
    attrs: { '智力': 0, '心态': 0, '人脉': 0, ...bg.bonus },
    unspent: 5,
    resources: { inspiration: 0, crystal: 0 },
    combo: 0,
    pomos: 0,
    beat: 1,          // 1..10
    history: [],      // [{beat, text, choice}]
    endings: {},      // {endingId: true}
    xp: 0,            // 阅历点（局外元进度）
    upvotes: 0,       // 本局累计赞同（隐藏结局判定用）
    phase: 'create',  // create|focus|break|ending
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

// 编排层：屏幕路由 + 游戏流程（专注→休息→选项→结局）
import { load, save, newGame } from './state.js';
import { canAfford, applyCost } from './economy.js';
import { fetchScene } from './story.js';
import { renderCreate, renderFocus, renderBreak, renderEnding, renderGallery, toast, icon } from './screens.js';
import './sfx.js'; // 按钮点击音（委托绑定）
import { judgeEnding, ENDINGS, parseUpvotes, hitsSensitive } from './data.js';
import { makeCard, downloadCard } from './share.js';

const DEV = new URLSearchParams(location.search).has('dev');
const FOCUS_MIN = DEV ? 1 : 25;
const BREAK_MIN = DEV ? 1 : 5;
const PHASES = ['create', 'focus', 'break', 'ending', 'gallery'];

let game = load();
let cleanup = null;

function route() {
  if (cleanup) { cleanup(); cleanup = null; }
  const phase = game ? game.phase : 'create';
  PHASES.forEach(id => { document.getElementById('screen-' + id).hidden = id !== phase; });
  const root = document.getElementById('screen-' + phase);
  root.innerHTML = '';
  updateHud();

  if (phase === 'create') {
    renderCreate(root, handleStart, openGallery);
  } else if (phase === 'focus') {
    cleanup = renderFocus(root, { game, focusMin: FOCUS_MIN, onSettle: handleSettle, dev: DEV });
  } else if (phase === 'break') {
    cleanup = renderBreak(root, {
      game, breakMin: BREAK_MIN, hotlist: game.hotlist || null,
      loadScene: cb => fetchScene(storyCtx(), cb),
      onChoice: handleChoice, onSkipRest: handleSkipRest,
    });
  } else if (phase === 'ending') {
    renderEndingScreen(root);
  } else if (phase === 'gallery') {
    renderGallery(root, { game: game || { endings: {} }, onBack: closeGallery });
  }
}

function updateHud() {
  const hud = document.getElementById('hud');
  const g = game && game.resources ? game : null; // 无存档/图鉴 shell 不进 HUD
  hud.innerHTML = g
    ? `${icon('inspiration')}${g.resources.inspiration} ${icon('crystal')}${g.resources.crystal} ${icon('fire')}x${g.combo} · 第${Math.min(g.beat, 10)}/10幕${DEV ? ' · ⚡开发模式' : ''}`
    : (DEV ? '⚡开发模式（1 分钟番茄）' : '');
}

function storyCtx() {
  return {
    profile: { name: game.name, background: game.background, attrs: game.attrs },
    beat: game.beat,
    history: game.history,
    hotlist: game.hotlist || undefined,
  };
}

// ---------- 流程处理器 ----------

function handleStart(form) {
  game = newGame(form);
  for (const k of ['智力', '心态', '人脉']) game.attrs[k] += form.attrs[k] || 0;
  game.phase = 'focus';
  save(game); route();
  toast(`欢迎回来，${game.name}！第一个番茄走起 🍅`);
}

function handleSettle({ result, reason }) {
  let insp = result.inspiration;
  if (game.skipBonus) { insp = Math.round(insp * 1.2); game.skipBonus = false; }
  game.resources.inspiration += insp;
  game.resources.crystal += result.crystal;
  game.combo = result.comboNext;
  if (reason === 'complete') game.pomos++;
  if (reason === 'complete') {
    const go = () => { game.phase = 'break'; save(game); route(); };
    Promise.race([prepareHotlist(), new Promise(r => setTimeout(r, 3000))]).then(go);
  } else { game.phase = 'focus'; save(game); route(); }
}

// 热榜支线（策划案 §3.2）：每幕 20% 概率触发，第 4 幕保底；持久化进存档防刷新丢失；失败静默降级
async function prepareHotlist() {
  game.hotlist = null;
  const force = game.beat === 4;
  if (!force && Math.random() >= 0.2) return;
  try {
    const r = await fetch('/api/hotlist');
    const j = await r.json();
    const items = (j.items || []).filter(i => i.title && !hitsSensitive(i.title));
    if (items.length) game.hotlist = items[Math.floor(Math.random() * items.length)];
  } catch { /* 接口失败 → 普通幕 */ }
}

function handleSkipRest() {
  game.skipBonus = true;
  game.attrs['心态'] = (game.attrs['心态'] || 0) - 1;
  game.phase = 'focus';
  save(game); route();
  toast('跳过休息：下一个番茄灵感 ×1.2，但心态 −1');
}

function handleChoice(opt, scene) {
  if (!canAfford(game, opt.cost)) return toast('灵感不足——先去专注一个番茄吧 ✨');
  applyCost(game, opt.cost);

  const roll = Math.random() < opt.success_rate;
  for (const [k, v] of Object.entries(opt.attr_delta || {})) {
    game.attrs[k] = (game.attrs[k] || 0) + (roll ? v : Math.sign(v) * Math.ceil(Math.abs(v) / 2));
  }
  if (!roll) toast('这一步没有完全走通，属性收益减半…');

  game.history.push({
    beat: game.beat,
    recap: scene.recap || '',
    choice: opt.label,
    impact: opt.impact || '',
  });
  game.upvotes += parseUpvotes(scene.upvote_arc);
  game.beat++;
  game.hotlist = null; // 本幕支线消费完毕

  if ((game.attrs['心态'] || 0) <= 0) {
    game.pendingEndingId = 'emo'; game.phase = 'ending';
  } else if (game.beat > 10) {
    game.pendingEndingId = judgeEnding(game).id; game.phase = 'ending';
  } else {
    game.phase = 'focus';
  }
  save(game); route();
}

function renderEndingScreen(root) {
  const ending = ENDINGS.find(e => e.id === game.pendingEndingId) || judgeEnding(game);
  game.endings[ending.id] = true;
  save(game);
  renderEnding(root, {
    game, ending,
    onRestart: handleRestart,
    onGallery: () => { game.phase = 'gallery'; route(); },
    onShare: () => makeCard(game, ending).then(d => { downloadCard(d); toast('战报卡已保存！发知乎想法记得带体验链接～'); }),
  });
}

function handleRestart() {
  const endings = { ...(game.endings || {}) };
  const xp = (game.xp || 0) + game.history.length;
  const runs = (game.runs || 0) + 1;
  game = { ...newGame({ name: game.name, gender: game.gender, backgroundId: game.backgroundId }), endings, xp, runs };
  const bonus = Math.min(3, runs); // 人生阅历：每一世 +1 初始点，上限 +3（策划案 §2.6）
  game.unspent += bonus;
  game.phase = 'focus';
  save(game); route();
  toast(`人生重开！这一世多了 ${bonus} 点属性加成 ✨`);
}

// 图鉴只从「捏人屏」和「结局屏」进入；返回时回对应屏幕
function openGallery() {
  if (!game) game = { phase: 'gallery', endings: {} }; // 无存档的临时 shell，不落盘
  routeTo('gallery');
}
function closeGallery() { routeTo(game && game.pendingEndingId ? 'ending' : 'create'); }
function routeTo(p) {
  if (game) {
    game.phase = p;
    if (game.resources) save(game); // shell 不保存
  }
  route();
}

route();

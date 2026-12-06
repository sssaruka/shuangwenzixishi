// 编排层：屏幕路由 + 游戏流程（捏人→天赋→专注→休息→选项→结局）
// 本版只接入游戏性优化 P0：章节评分透出 / 伏笔链 / 属性检定 / 天赋三选一 / 结晶商店+时长档
import { load, save, newGame } from './state.js';
import { canAfford, applyCost, checkRate, effectiveCost } from './economy.js';
import { fetchScene } from './story.js';
import { renderCreate, renderFocus, renderBreak, renderEnding, renderGallery, renderTalent, toast, icon } from './screens.js';
import './sfx.js'; // 按钮点击音（委托绑定）
import { judgeEnding, meetsHidden, ENDINGS, parseUpvotes, hitsSensitive, drawTalents } from './data.js';
import { makeCard, downloadCard } from './share.js';

// dev 模式 = URL 带 dev 参数 且 服务端 env ALLOW_DEV_UI=1（默认全关，防生产后门）
const DEV_URL = new URLSearchParams(location.search).has('dev');
let DEV = false;
let BREAK_MIN = 5;
const PHASES = ['create', 'talent', 'focus', 'break', 'ending', 'gallery'];

let game = load();
let cleanup = null;
let talentCards = null; // 本世抽到的天赋三选一

function route() {
  if (cleanup) { cleanup(); cleanup = null; }
  const phase = game ? game.phase : 'create';
  PHASES.forEach(id => { document.getElementById('screen-' + id).hidden = id !== phase; });
  const root = document.getElementById('screen-' + phase);
  root.innerHTML = '';
  updateHud();

  if (phase === 'create') {
    renderCreate(root, handleStart, openGallery);
  } else if (phase === 'talent') {
    if (!talentCards) talentCards = drawTalents(game.runs || 0, 3);
    renderTalent(root, { game, cards: talentCards, onPick: handleTalentPick, onReroll: handleTalentReroll });
  } else if (phase === 'focus') {
    cleanup = renderFocus(root, {
      game, focusMin: focusLen(), onSettle: handleSettle, dev: DEV,
      settleOpts: { multCap: (game.talent && game.talent.id === 'fire') ? 1.8 : 1.5, crystalBonus: (game.talent && game.talent.id === 'iron') ? 5 : 0 },
      onConfig: () => { save(game); route(); },
    });
  } else if (phase === 'break') {
    cleanup = renderBreak(root, {
      game, breakMin: BREAK_MIN, hotlist: game.hotlist || null,
      loadScene: loadSceneCached,
      onChoice: handleChoice, onSkipRest: handleSkipRest,
      onBuy: buyItem,
    });
  } else if (phase === 'ending') {
    renderEndingScreen(root);
  } else if (phase === 'gallery') {
    renderGallery(root, { game: game || { endings: {} }, onBack: closeGallery });
  }
}

// 番茄实际时长：dev 1 分钟；时间管理大师天赋 25 档 → 20 分钟
function focusLen() {
  if (DEV) return 1;
  if (game.talent && game.talent.id === 'timemaster' && game.prefFocusMin === 25) return 20;
  return game.prefFocusMin || 25;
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
    flags: game.flags || [],
    userForeshadow: game.userForeshadow || undefined,
    extraOption: game.extraOption || undefined,
    talentId: game.talent ? game.talent.id : undefined,
    // 真实学习记录：导演用它约束"成长幅度与投入相称"
    record: { pomos: game.pomos, combo: game.combo, inspiration: game.resources.inspiration },
  };
}

// 本幕场景回放：休息屏刷新时直接回放缓存幕（含兜底幕），不再重复请求 /api/story 烧额度
async function loadSceneCached(cb) {
  if (game.cachedScene && game.cachedScene.beat === game.beat) {
    const { scene } = game.cachedScene;
    for (let i = 0; i < scene.text.length; i += 24) cb.onDelta?.(scene.text.slice(i, i + 24));
    return { scene, fallback: false };
  }
  const r = await fetchScene(storyCtx(), cb);
  game.cachedScene = { beat: game.beat, scene: r.scene };
  // 章节质量统计（评分透出）+ 课外书虫天赋 + 消耗一次性道具
  const q = r.scene.quality && r.scene.quality.total;
  if (q) {
    game.qualityBest = Math.max(game.qualityBest || 0, q);
    if (q >= 90) game.highlights = (game.highlights || 0) + 1;
  }
  if (game.talent && game.talent.id === 'reader') game.resources.inspiration += 2;
  game.userForeshadow = null;
  game.extraOption = false;
  save(game);
  return r;
}

// ---------- 流程处理器 ----------

function handleStart(form) {
  game = newGame(form);
  for (const k of ['智力', '心态', '人脉']) game.attrs[k] += form.attrs[k] || 0;
  game.phase = 'talent';
  save(game); route();
  toast(`欢迎回来，${game.name}！先抽一张开局天赋 🎴`);
}

function handleTalentPick(t) {
  game.talent = t;
  game.talentCollection = game.talentCollection || {};
  game.talentCollection[t.id] = true;
  talentCards = null;
  game.phase = 'focus';
  save(game); route();
  toast(`天赋「${t.name}」生效：${t.desc}`);
}

function handleTalentReroll() {
  if ((game.rerolls || 0) <= 0) return;
  game.rerolls--;
  talentCards = drawTalents(game.runs || 0, 3);
  save(game); route();
  toast(`使用重抽券，重新抽 3 张（剩余 ${game.rerolls} 张）`);
}

function handleSettle({ result, reason, tier }) {
  let insp = result.inspiration;
  if (reason === 'complete' && game.talent && game.talent.id === 'flow') insp += 3; // 心流天赋
  if (game.skipBonus) { insp = Math.round(insp * 1.2); game.skipBonus = false; }
  game.resources.inspiration += insp;
  game.resources.crystal += result.crystal;
  game.combo = result.comboNext;
  if (reason === 'complete') {
    game.pomos++;
    // 有界等待（prepareHotlist 内部 ≤2.5s 超时必然返回），返回后再进休息屏并落盘
    prepareHotlist().then(() => { game.phase = 'break'; save(game); route(); });
  } else { game.phase = 'focus'; save(game); route(); }
}

// 热榜支线（策划案 §3.2）：每幕 20% 概率触发，第 4 幕保底；失败/超时静默降级为普通幕
async function prepareHotlist() {
  game.hotlist = null;
  const force = game.beat === 4;
  if (!force && Math.random() >= 0.2) return;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 2500);
  try {
    const r = await fetch('/api/hotlist', { signal: ctrl.signal });
    const j = await r.json();
    const items = (j.items || []).filter(i => i.title && !hitsSensitive(i.title));
    if (items.length) game.hotlist = items[Math.floor(Math.random() * items.length)];
  } catch { /* 接口失败/超时 → 普通幕 */ }
  finally { clearTimeout(timer); }
}

function handleSkipRest() {
  game.skipBonus = true;
  // 前 3 幕心态保底 1（同检定规则），防止测试期连续跳休息开局暴毙
  game.attrs['心态'] = game.beat <= 3
    ? Math.max(1, (game.attrs['心态'] || 0) - 1)
    : (game.attrs['心态'] || 0) - 1;
  game.phase = 'focus';
  save(game); route();
  toast('跳过休息：下一个番茄灵感 ×1.2，但心态 −1');
}

// ---------- 刘看山的小卖部（结晶商店，P0） ----------
const SHOP_PRICES = { reroll: 15, snack: 10, exchange: 10, foreshadow: 25, dualopt: 30 };

function buyItem(id, val) {
  let price = SHOP_PRICES[id];
  if (game.talent && game.talent.id === 'friend') price = Math.ceil(price * 0.8); // 刘看山之友：8 折
  if (game.resources.crystal < price) return toast('结晶不足——完美番茄能攒结晶 💎');
  game.resources.crystal -= price;
  if (id === 'reroll') { game.inventory.reroll++; toast(`命运重骰 ×${game.inventory.reroll}（检定失败时自动使用）`); }
  else if (id === 'snack') { game.attrs['心态'] = (game.attrs['心态'] || 0) + 1; toast('看山零食：心态 +1 🍬'); }
  else if (id === 'exchange') { game.resources.inspiration += 15; toast('灵感兑换：+15 💡'); }
  else if (id === 'foreshadow') {
    const v = String(val || '').trim().slice(0, 40);
    if (!v) { game.resources.crystal += price; return toast('先写下想让剧情埋的伏笔'); }
    game.userForeshadow = v;
    toast('伏笔笔已备好：下一章导演必须采纳 ✒️');
  }
  else if (id === 'dualopt') { game.extraOption = true; toast('双选项已备好：下一章多 1 个选项 🎭'); }
  save(game); updateHud(); route(); // 刷新阅读器上的商店余额显示
}

// ---------- 选择处理（检定显性化 + 命运重骰 + 伏笔链） ----------
function handleChoice(opt, scene, isCustom = false) {
  const cost = isCustom
    ? { inspiration: (game.talent && game.talent.id === 'muse') ? 0 : 5, crystal: 0 }
    : effectiveCost(opt, game);
  if (!canAfford(game, cost)) return toast('灵感不足——先去专注一个番茄吧 ✨');
  applyCost(game, cost);

  // 检定：成功率 = 0.95 - 0.12×难度 + 属性×5%（+天赋加成）；命运重骰道具在失败时自动兜底
  const rate = isCustom ? 0.8 : checkRate(opt, game);
  let success = Math.random() < rate;
  if (!success && !isCustom && (game.inventory.reroll || 0) > 0) {
    game.inventory.reroll--;
    success = Math.random() < Math.min(0.95, rate + 0.15);
    toast(success ? '命运重骰 🔄：这次成了！' : '命运重骰 🔄：还是差一点…');
  }

  for (const [k, v] of Object.entries(opt.attr_delta || {})) {
    const delta = success ? v : Math.sign(v) * Math.ceil(Math.abs(v) / 2);
    let next = (game.attrs[k] || 0) + delta;
    // 前 3 幕心态保底 1：开局随手选不至于秒进 emo 结局（后期危机幕仍可触发）
    if (k === '心态' && game.beat <= 3) next = Math.max(1, next);
    game.attrs[k] = next;
  }
  if (isCustom && success && game.talent && game.talent.id === 'muse') {
    const pick = ['智力', '心态', '人脉'][Math.floor(Math.random() * 3)];
    game.attrs[pick] = (game.attrs[pick] || 0) + 1;
    toast(`缪斯眷顾：${pick} +1 ✨`);
  }
  if (!success) {
    if (game.talent && game.talent.id === 'reviewer') { game.resources.inspiration += 3; toast('复盘大师：检定未过，灵感 +3 📓'); }
    else if (!isCustom) toast('这一步没有完全走通，属性收益减半…');
  }

  // 伏笔链（P0）：导演埋的伏笔进入待回收队列（上限 5，超龄淘汰），下一章回灌给导演
  if (scene.foreshadowing) {
    game.flags = (game.flags || []).concat([{ text: scene.foreshadowing, sinceBeat: game.beat }]).slice(-5);
  }
  game.flags = (game.flags || []).filter(f => game.beat - f.sinceBeat <= 4);

  if (isCustom) game.customActions = (game.customActions || 0) + 1;
  if (opt.kind && !game.choiceKinds.includes(opt.kind)) game.choiceKinds.push(opt.kind);

  game.history.push({
    beat: game.beat,
    recap: scene.recap || '',
    choice: opt.label,
    impact: opt.impact || '',
  });
  game.upvotes += parseUpvotes(scene.upvote_arc);
  game.beat++;
  game.hotlist = null; // 本幕支线消费完毕
  game.cachedScene = null; // 场景已消费，下一幕重新拉取

  if ((game.attrs['心态'] || 0) <= 0) {
    game.pendingEndingId = 'emo'; game.phase = 'ending';
  } else if (game.beat > 10) {
    game.pendingEndingId = meetsHidden(game) ? 'hidden' : judgeEnding(game).id; game.phase = 'ending';
  } else {
    game.phase = 'focus';
  }
  save(game); route();
}

function renderEndingScreen(root) {
  const ending = ENDINGS.find(e => e.id === game.pendingEndingId) || judgeEnding(game);
  const wasNew = !game.endings[ending.id];
  game.endings[ending.id] = true;
  if (wasNew) {
    game.rerolls = (game.rerolls || 0) + 1;
    if (Object.keys(game.endings).length >= ENDINGS.length) game.authorMode = true;
    save(game);
    toast('🎁 解锁新结局：天赋重抽券 +1');
  }
  renderEnding(root, {
    game, ending,
    onRestart: handleRestart,
    onGallery: () => { game.phase = 'gallery'; route(); },
    onShare: () => makeCard(game, ending).then(d => { downloadCard(d); toast('战报卡已保存！发知乎想法记得带体验链接～'); }),
  });
}

function handleRestart() {
  // 跨周目携带：图鉴/阅历/世数/天赋图鉴/重抽券/时长偏好
  const carry = {
    endings: { ...(game.endings || {}) },
    xp: (game.xp || 0) + game.history.length,
    runs: (game.runs || 0) + 1,
    talentCollection: game.talentCollection, rerolls: game.rerolls, prefFocusMin: game.prefFocusMin,
  };
  game = { ...newGame({ name: game.name, gender: game.gender, backgroundId: game.backgroundId }), ...carry };
  const bonus = Math.min(3, game.runs); // 人生阅历：每一世 +1 初始点，上限 +3（策划案 §2.6）
  game.unspent += bonus;
  talentCards = null;
  game.phase = 'talent';
  save(game); route();
  toast(`人生重开！这一世多了 ${bonus} 点属性加成，先抽天赋 ✨`);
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

// dev 模式需服务端显式开启（GET /api/dev ← env ALLOW_DEV_UI=1）；接口异常按关闭处理
async function boot() {
  if (DEV_URL) {
    try { DEV = (await (await fetch('/api/dev')).json()).allowed === true; } catch { DEV = false; }
    if (DEV) { BREAK_MIN = 1; }
    else console.warn('[dev] 服务端未设置 ALLOW_DEV_UI=1，开发模式未开启');
  }
  route();
}
boot();

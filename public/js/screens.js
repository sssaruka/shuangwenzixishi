// 六屏 UI：捏人 / 天赋 / 专注 / 休息(爽文阅读器) / 结局 / 图鉴
import { createPomodoro } from './timer.js';
import { settleFocus, canAfford, checkRate, effectiveCost } from './economy.js';
import { BACKGROUNDS, FOCUS_TIERS } from './state.js';
import { BEAT_TITLES, parseUpvotes, ENDINGS } from './data.js';
import { play } from './sfx.js';

// 小卖部标价（main.js 的 buyItem 同表；刘看山之友天赋在此处打折展示）
const SHOP_PRICES = { reroll: 15, snack: 10, exchange: 10, foreshadow: 25, dualopt: 30 };

// 矢量图标（game-icons.net，CC BY 3.0）——注意用根绝对路径：CSS 里 url() 相对样式表解析
export const icon = name => `<i class="icon" style="--i:url(/assets/icons/${name}.svg)"></i>`;

// ---------- 小工具 ----------
export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

// 多根模板（整屏 HTML 常有并列卡片），返回 DocumentFragment
export function els(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content;
}

// HTML 转义：模型输出/热榜标题/玩家名等动态文本进 innerHTML 前必须过这个（防 XSS）
export const esc = s => String(s).replace(/[&<>"']/g, c => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

let toastTimer = null;
export function toast(msg, ms = 2600) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}

function fmt(sec) {
  sec = Math.max(0, Math.round(sec));
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
}

function avatar(gender) {
  return gender === '女' ? '👩‍🎓' : gender === '男' ? '🧑‍🎓' : '🧑‍🎓';
}

// ---------- 捏人屏 ----------
export function renderCreate(root, onStart, onGallery) {
  const form = { name: '', gender: '男', bgId: BACKGROUNDS[0].id, attrs: { '智力': 0, '心态': 0, '人脉': 0 } };
  const unspent = () => 5 - form.attrs['智力'] - form.attrs['心态'] - form.attrs['人脉'];

  root.append(el(`
    <div class="card">
      <h1>开局：捏一个重生的你</h1>
      <p class="muted">你将重生回高三，用一个个专注的番茄钟，写一部自己的逆袭爽文。</p>
      <p class="muted" style="margin-top:-8px">玩法：<b>专注番茄 → 攒「灵感」（剧情货币）→ 灵感解锁爽文里的关键选择</b>。学得越久，剧情越爽。</p>
      <div class="field"><label>姓名</label><input type="text" id="f-name" maxlength="8" placeholder="点击输入，最多 8 字"></div>
      <div class="field"><label>性别</label><div class="seg" id="f-gender"></div></div>
      <div class="field"><label>出身背景（决定初始加成）</label><div class="bg-cards" id="f-bg"></div></div>
      <div class="field"><label>属性点分配 <span id="f-unspent" class="pill-blue"></span></label>
        <div id="f-attrs"></div></div>
      <button class="btn" id="f-start" disabled style="width:100%">开始自习 ▸</button>
      <div class="row" style="margin-top:12px;justify-content:center">
        <button class="btn-ghost btn-small" id="f-gallery">结局图鉴</button>
      </div>
    </div>`));

  const nameInput = root.querySelector('#f-name');
  nameInput.addEventListener('input', () => { form.name = nameInput.value; refresh(); });

  const seg = root.querySelector('#f-gender');
  for (const g of ['男', '女', '其他']) {
    const b = el(`<button class="seg-btn">${g}</button>`);
    b.addEventListener('click', () => { form.gender = g; refresh(); });
    seg.append(b);
  }

  const bgBox = root.querySelector('#f-bg');
  for (const bg of BACKGROUNDS) {
    const c = el(`<div class="bg-card"><div class="bg-name">${bg.name}</div><div class="muted">${bg.desc}</div>
      <div class="muted bonus">${Object.entries(bg.bonus).map(([k, v]) => `${k}+${v}`).join(' ')}</div></div>`);
    c.addEventListener('click', () => { form.bgId = bg.id; refresh(); });
    bgBox.append(c);
  }

  const attrBox = root.querySelector('#f-attrs');
  for (const k of ['智力', '心态', '人脉']) {
    const row = el(`<div class="stepper"><span>${k}</span>
      <button class="step-btn" data-d="-1">−</button><b class="step-val">0</b><button class="step-btn" data-d="1">＋</button></div>`);
    row.querySelectorAll('.step-btn').forEach(b => b.addEventListener('click', () => {
      const d = Number(b.dataset.d);
      const v = form.attrs[k] + d;
      if (v < 0 || v > 5) return;
      if (d > 0 && unspent() <= 0) return toast('属性点用完啦');
      form.attrs[k] = v; refresh();
    }));
    attrBox.append(row);
  }

  root.querySelector('#f-gallery').addEventListener('click', onGallery);

  function refresh() {
    seg.querySelectorAll('.seg-btn').forEach(b => b.classList.toggle('on', b.textContent === form.gender));
    bgBox.querySelectorAll('.bg-card').forEach((c, i) => c.classList.toggle('on', BACKGROUNDS[i].id === form.bgId));
    attrBox.querySelectorAll('.stepper').forEach((r, i) => {
      r.querySelector('.step-val').textContent = form.attrs[['智力', '心态', '人脉'][i]];
    });
    root.querySelector('#f-unspent').textContent = `剩余 ${unspent()} 点`;
    root.querySelector('#f-start').disabled = !(form.name.trim() && unspent() === 0);
  }
  refresh();

  root.querySelector('#f-start').addEventListener('click', () =>
    onStart({ name: form.name.trim(), gender: form.gender, backgroundId: form.bgId, attrs: { ...form.attrs } }));
}

// ---------- 天赋屏（开局三选一，人生重开式） ----------
const RARITY_COLOR = { '灰': '#9aa4b2', '蓝': '#3b82f6', '紫': '#8b5cf6', '橙': '#f59e0b' };

export function renderTalent(root, { game, cards, onPick, onReroll }) {
  root.append(el(`
    <div class="card">
      <h1>🎴 开局天赋 · 三选一</h1>
      <p class="muted">这一世的你，带着什么天赋重活一次？<br>重开世数越多，紫色/橙色越容易出；天赋会收进图鉴。</p>
      <div class="row" id="t-cards" style="flex-wrap:wrap;gap:10px;align-items:stretch"></div>
      <div class="row" style="justify-content:center;margin-top:12px">
        ${(game.rerolls || 0) > 0 ? `<button class="btn-ghost btn-small" id="t-reroll">🎲 使用重抽券重抽（剩 ${game.rerolls} 张）</button>` : '<span class="muted">解锁新结局可获得重抽券</span>'}
      </div>
    </div>`));
  const box = root.querySelector('#t-cards');
  for (const t of cards) {
    const got = game.talentCollection && game.talentCollection[t.id];
    const c = el(`<div class="card" style="flex:1;min-width:150px;text-align:center;border-top:3px solid ${RARITY_COLOR[t.rarity] || '#9aa4b2'};cursor:pointer;margin:0">
      <div style="font-size:40px">${t.emoji}</div>
      <b>${t.name}</b> <span style="color:${RARITY_COLOR[t.rarity] || '#9aa4b2'};font-size:12px">${t.rarity}</span>
      <div class="muted" style="font-size:13px;margin-top:6px">${t.desc}</div>
      ${got ? '<div class="muted" style="font-size:11px;margin-top:4px">✓ 图鉴已收录</div>' : ''}
    </div>`);
    c.addEventListener('click', () => onPick(t));
    box.append(c);
  }
  const rb = root.querySelector('#t-reroll');
  if (rb) rb.addEventListener('click', onReroll);
}

// ---------- 专注屏 ----------
export function renderFocus(root, { game, focusMin, onSettle, dev = false, settleOpts = {}, onConfig = () => {} }) {
  const hour = new Date().getHours();
  const slot = hour < 11 ? 'morning' : hour < 18 ? 'noon' : 'night';
  const R = 86, C = 2 * Math.PI * R;

  root.append(el(`
    <div class="focus-scene ${slot}">
      <img class="desk-img" src="assets/img/desk-${slot}.svg" alt="">
      <img class="char-hero" src="assets/img/char-study.png" alt="正在自习的主角">
      <div class="ring-wrap">
        <svg viewBox="0 0 200 200"><circle class="ring-bg" cx="100" cy="100" r="${R}"/>
          <circle class="ring-fg" cx="100" cy="100" r="${R}" stroke-dasharray="${C}" stroke-dashoffset="0"/></svg>
        <div class="ring-text"><b id="t-remain">${fmt(focusMin * 60)}</b><span>专注中 · 第 ${game.beat}/10 幕</span></div>
      </div>
      <div class="live-res">${icon('inspiration')} +<b id="t-live">0</b> 灵感 <span class="muted" style="opacity:.8">（剧情货币·完番茄结算）</span></div>
      ${dev ? '' : `
      <div class="row" style="justify-content:center;gap:6px;margin-top:8px" id="t-tiers"></div>
      <div class="muted" style="text-align:center;font-size:12px">档位只改时长与完美结晶：25分钟+10 / 45分钟+18 / 90分钟+30</div>`}
      <div class="focus-tip muted">刘看山陪学中——灵感攒够了，休息时就能解锁更爽的剧情选项。切屏两次番茄作废哦</div>
      <div class="row" style="justify-content:center;gap:10px">
        <button class="btn-ghost btn-small" id="t-giveup">放弃本番茄</button>
        <button class="btn-ghost btn-small" id="t-skip">⏩ 跳过番茄 · 快速体验剧情</button>
      </div>
    </div>`));

  // 时长档（25/45/90）：切换即重开本番茄计时
  if (!dev) {
    const tierBox = root.querySelector('#t-tiers');
    for (const t of FOCUS_TIERS) {
      const b = el(`<button class="seg-btn">${t} 分钟</button>`);
      b.classList.toggle('on', (game.prefFocusMin || 25) === t);
      b.addEventListener('click', () => { if ((game.prefFocusMin || 25) !== t) { game.prefFocusMin = t; onConfig(); } });
      tierBox.append(b);
    }
  }

  const ring = root.querySelector('.ring-fg');
  const remainEl = root.querySelector('#t-remain');
  const liveEl = root.querySelector('#t-live');
  let settled = false;

  const pomo = createPomodoro({
    lengthMin: focusMin,
    now: Date.now,
    onEvent(e) {
      if (e.type === 'warn') {
        toast('刘看山举牌：专注哦！再切屏番茄就作废啦');
      } else if (e.type === 'voided') {
        finish('voided');
      } else if (e.type === 'complete') {
        play('ding');
        finish('complete');
      }
    },
  });
  pomo.start();

  const t1 = setInterval(() => {
    pomo.tick();
    const s = pomo.state();
    const remain = focusMin * 60 - Math.floor((Date.now() - s.startedAt) / 1000);
    remainEl.textContent = fmt(remain);
    ring.style.strokeDashoffset = C * (1 - Math.max(0, remain) / (focusMin * 60));
    liveEl.textContent = s.elapsedMin;
  }, 250);

  const onVis = () => document.hidden ? pomo.blur() : pomo.focusBack();
  document.addEventListener('visibilitychange', onVis);

  root.querySelector('#t-giveup').addEventListener('click', () => {
    if (confirm('确定放弃这个番茄吗？将按已专注分钟折算灵感（不惩罚）。')) pomo.abort();
  });

  // 跳过番茄（快速体验）：按当前时长档满额完美结算（dev 模式 1 分钟档保底按 25 结）
  const skipBtn = root.querySelector('#t-skip');
  if (skipBtn) skipBtn.addEventListener('click', () => finish('complete', Math.max(focusMin, 25)));

  // abort 不走 onEvent（避免与 voided 判定纠缠），用轮询兜底触发结算
  function finish(reason, forcedMinutes) {
    if (settled) return;
    settled = true;
    clearInterval(t1); clearInterval(t3);
    document.removeEventListener('visibilitychange', onVis);
    const s = pomo.state();
    const result = settleFocus({
      minutes: forcedMinutes ?? s.elapsedMin, violations: s.violations, combo: game.combo,
      completed: reason === 'complete', lengthMin: focusMin,
      ...settleOpts, // multCap（连胜体质）/ crystalBonus（铁人）
    });
    showSettle(root, reason, result, () => onSettle({ result, reason, tier: focusMin }));
  }

  // abort 的 UI 触发（createPomodoro 的事件流已覆盖 voided/complete；abort 单独轮询）
  const t3 = setInterval(() => {
    if (pomo.state().phase === 'done' && !settled) finish('aborted');
  }, 300);

  return () => { clearInterval(t1); clearInterval(t3); document.removeEventListener('visibilitychange', onVis); };
}

function showSettle(root, reason, result, onNext) {
  const title = reason === 'complete' ? `${icon('tomato')} 番茄完成！` : reason === 'voided' ? '💔 番茄作废…' : '⏸️ 中途放弃';
  const lines = [`${icon('inspiration')} 灵感 +${result.inspiration}`];
  if (result.crystal) lines.push(`${icon('crystal')} 专注结晶 +${result.crystal}`);
  lines.push(result.comboNext ? `${icon('fire')} 连击 x${result.comboNext}` : '连击中断');
  if (reason === 'complete') play('coin');
  const btnText = reason === 'complete' ? '休息 5 分钟 · 读爽文 ▸' : '再来一个番茄 ▸';
  const mask = el(`<div class="modal-mask"><div class="card settle-card">
    <h2>${title}</h2>${lines.map(l => `<div class="settle-line">${l}</div>`).join('')}
    <button class="btn" style="width:100%">${btnText}</button></div></div>`);
  mask.querySelector('button').addEventListener('click', () => { mask.remove(); onNext(); });
  root.append(mask);
}

// ---------- 休息屏（爽文阅读器） ----------
// 生成阶段提示（三段式管线：导演→作家→编辑，可能返工）
const STAGE_TEXT = {
  director: '剧情导演正在设计下一章',
  writer: '网文作家正在奋笔疾书',
  editor: '责任编辑正在审稿',
  revise: '按审稿意见返工重写',
};

export function renderBreak(root, { game, breakMin, hotlist, loadScene, onChoice, onSkipRest, onBuy }) {
  const title = BEAT_TITLES[(game.beat - 1) % BEAT_TITLES.length];
  root.append(els(`
    <div class="card q-card">
      ${hotlist ? '<span class="badge-hot">🔥 真实热榜联动</span>' : ''}
      <h2 id="b-title">${title}</h2>
      ${hotlist ? `<div class="muted">联动话题：${esc(hotlist.title)}</div>` : ''}
    </div>
    <div class="card a-card">
      <div class="a-head"><span class="a-avatar">${avatar(game.gender)}</span>
        <div><b>${esc(game.name)}</b><div class="muted">知乎用户 · 重生第 ${game.beat} 幕</div></div>
        <div class="upvote">▲ <b id="b-up">3</b> 赞同</div></div>
      <div class="a-body" id="b-text"></div>
      <div class="muted" id="b-fallback-note" hidden>⚠ 已切换离线剧情模式（AI 服务暂不可用）</div>
      <div class="loader" id="b-loader"><img class="kanshan-run" src="assets/img/kanshan-run.png" alt=""><span id="b-stage">刘看山正在奋笔疾书</span><i>…</i></div>
      <div class="row" style="gap:8px;justify-content:center">
        <span class="pill" id="b-quality" hidden></span>
        <span class="pill" id="b-kanshan" hidden></span>
      </div>
      <div class="opts" id="b-opts"></div>
    </div>
    <div class="row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px">
      <span class="muted">${icon('hourglass')} <span id="b-count"></span></span>
      <button class="btn-ghost btn-small" id="b-shop">🏪 小卖部</button>
      <button class="btn-ghost btn-small" id="b-history">📖 前情回顾</button>
      <button class="btn-ghost btn-small" id="b-skip">跳过休息 ▸</button>
    </div>`));

  const textEl = root.querySelector('#b-text');
  const loader = root.querySelector('#b-loader');
  const stageEl = root.querySelector('#b-stage');
  const titleEl = root.querySelector('#b-title');
  const optsEl = root.querySelector('#b-opts');
  const upEl = root.querySelector('#b-up');
  const ksPill = root.querySelector('#b-kanshan');
  const qPill = root.querySelector('#b-quality');

  // 小卖部（结晶商店）：一次性道具，闭店即刷新余额显示
  root.querySelector('#b-shop').addEventListener('click', () => openShop(root, game, onBuy));

  // 休息倒计时（到点软提醒，不打断阅读）
  let remain = breakMin * 60;
  const countEl = root.querySelector('#b-count');
  countEl.textContent = `休息中 ${fmt(remain)}`;
  const t1 = setInterval(() => {
    remain--;
    countEl.textContent = remain > 0 ? `休息中 ${fmt(remain)}` : '休息结束啦——读完这幕再回去专注吧';
    if (remain === 0) toast('休息结束，刘看山帮你把书翻好了');
  }, 1000);

  root.querySelector('#b-skip').addEventListener('click', onSkipRest);

  // 前情回顾：完整剧情链（recap + 玩家选择 + 后果预告）
  root.querySelector('#b-history').addEventListener('click', () => {
    const items = (game.history || []).map(h => `
      <div class="hist-item">
        <div class="hist-beat">第${h.beat}幕</div>
        <div class="hist-recap">${esc(h.recap || '（梗概缺失）')}</div>
        <div class="hist-choice">${h.choice ? `你的选择：${esc(h.choice)}` : ''}${h.impact ? `<span class="hist-impact"> → ${esc(h.impact)}</span>` : ''}</div>
      </div>`).join('');
    const mask = el(`<div class="modal-mask"><div class="card hist-card">
      <h2>📖 前情回顾</h2>
      ${items || '<p class="muted">故事刚刚开始，还没有前情。</p>'}
      <button class="btn" style="width:100%">继续看本幕 ▸</button></div></div>`);
    mask.querySelector('button').addEventListener('click', () => mask.remove());
    root.append(mask);
  });

  // 匀速打字机：真流式时逐帧放出；云函数整包返回时同样匀速放出，观感一致
  const queue = [];
  let draining = false;
  const appendText = t => {
    textEl.append(document.createTextNode(t));
    textEl.scrollTop = textEl.scrollHeight;
  };
  async function drain() {
    draining = true;
    while (queue.length) {
      appendText(queue.shift());
      await new Promise(r => setTimeout(r, 26));
    }
    draining = false;
  }
  const pace = t => { queue.push(t); if (!draining) drain(); };
  const drained = () => new Promise(r => (function chk() { (!draining && !queue.length) ? r() : setTimeout(chk, 60); })());

  loadScene({
    onDelta: pace,
    onStage: s => { stageEl.textContent = STAGE_TEXT[s] || '刘看山正在奋笔疾书'; },
    onReset: () => { textEl.textContent = ''; }, // 编辑毙稿返工：清空上一稿重新上屏
  }).then(async ({ scene, fallback }) => {
    await drained(); // 等打字机放完再上选项与赞同动画
    loader.hidden = true;
    if (scene.title) titleEl.textContent = scene.title; // 模型给了章节标题则替换默认节拍标题
    if (fallback) {
      // 兜底整幕替换（含流式期间已上屏的内容，防敏感词残留）
      textEl.textContent = scene.text;
      root.querySelector('#b-fallback-note').hidden = false;
      toast('AI 剧情服务开小差，已切换离线剧情模式');
    } else if (!textEl.textContent) {
      textEl.textContent = scene.text; // 流式没显示过（异常路径）
    }
    if (scene.kanshan_comment) { ksPill.hidden = false; ksPill.textContent = `刘看山：${scene.kanshan_comment}`; }
    if (scene.quality && scene.quality.total) { qPill.hidden = false; qPill.textContent = `✨ 责任编辑评分：${scene.quality.total} 分`; }

    // 赞同数滚动动画
    const target = parseUpvotes(scene.upvote_arc);
    const t0 = performance.now();
    const dur = 1400;
    (function roll(now) {
      const p = Math.min(1, (now - t0) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      upEl.textContent = fmtNum(Math.round(3 + (target - 3) * ease));
      if (p < 1) requestAnimationFrame(roll);
    })(t0);

    // 选项卡（检定显性化：难度 + 你的属性 → 成功率）
    scene.options.forEach((opt, i) => {
      const cost = effectiveCost(opt, game); // 社交牛人天赋：成本减半
      const ok = canAfford(game, cost);
      const rate = Math.round(checkRate(opt, game) * 100);
      const costTxt = cost.inspiration ? `${icon('sparkles')}${cost.inspiration}` : '免费';
      const gains = Object.entries(opt.attr_delta || {}).map(([k, v]) => `${esc(k)}${v > 0 ? '+' : ''}${esc(v)}`).join(' ');
      const checkTxt = opt.check
        ? `${opt.check.attr}检定 难度${opt.check.difficulty} → <b>${rate}%</b>`
        : `成功率 <b>${rate}%</b>`;
      const kindTxt = opt.kind ? ` · ${esc(opt.kind)}` : '';
      const c = el(`<button class="opt-card" ${ok ? '' : 'disabled'}>
        <div class="opt-label">${i + 1}. ${esc(opt.label)}</div>
        <div class="muted">${costTxt}${kindTxt} · ${checkTxt}${gains ? ' · ' + gains : ''}</div>
        ${opt.impact ? `<div class="opt-impact">▸ ${esc(opt.impact)}</div>` : ''}
        ${ok ? '' : `<div class="muted need">灵感不足（还差 ${cost.inspiration - game.resources.inspiration}）——完成一个番茄可获得灵感</div>`}</button>`);
      c.addEventListener('click', () => onChoice(opt, scene));
      optsEl.append(c);
    });

    // 自定义行动（作家规范中的兜底选项）：玩家自由输入，剧情按背景合理变通
    const customCost = (game.talent && game.talent.id === 'muse') ? 0 : 5;
    const custom = el(`<div class="opt-card">
      <div class="opt-label">✍️ 自定义行动</div>
      <div class="muted">${customCost ? `花费 ${icon('sparkles')}${customCost}，写下你想做的任何事` : '缪斯眷顾：免费自定义'}——剧情会认真对待你的选择</div>
      <div class="row" style="gap:8px;margin-top:10px">
        <input type="text" maxlength="40" placeholder="例如：把解法讲给林小满听" style="flex:1;padding:8px 10px;border:1px solid var(--line,#ccd6e4);border-radius:8px">
        <button class="btn btn-small" style="white-space:nowrap">提交 ▸</button>
      </div></div>`);
    const input = custom.querySelector('input');
    const submitCustom = () => {
      const v = input.value.trim();
      if (!v) return toast('先写下你想做的事');
      onChoice({ label: v, cost: { inspiration: 0, crystal: 0 }, attr_delta: {}, success_rate: 0.8, impact: '' }, scene, true);
    };
    custom.querySelector('button').addEventListener('click', submitCustom);
    input.addEventListener('keydown', e => { if (e.key === 'Enter') submitCustom(); });
    optsEl.append(custom);
  });

  function fmtNum(n) {
    return n >= 100000 ? '10w+' : n >= 10000 ? (n / 10000).toFixed(1).replace(/\.0$/, '') + 'w' : String(n);
  }

  return () => clearInterval(t1);
}

// ---------- 小卖部（结晶商店） ----------
function openShop(root, game, onBuy) {
  const price = id => ((game.talent && game.talent.id === 'friend') ? Math.ceil(SHOP_PRICES[id] * 0.8) : SHOP_PRICES[id]);
  const mask = el(`<div class="modal-mask"><div class="card" style="max-width:420px;max-height:82vh;overflow:auto">
    <h2>🏪 刘看山的小卖部</h2>
    <div class="muted">${icon('crystal')} 结晶余额：${game.resources.crystal}（完美番茄可攒：25分钟+10 / 45分钟+18 / 90分钟+30）</div>
    <div id="s-items" style="margin:10px 0"></div>
    <input type="text" id="s-fore-input" maxlength="40" placeholder="伏笔笔专用：想让下一章埋什么伏笔？（购买伏笔笔时填写）" style="width:96%;padding:8px 10px;border:1px solid #ccd6e4;border-radius:8px">
    <button class="btn" id="s-close" style="width:100%;margin-top:12px">关店 ▸</button></div></div>`);
  const items = [
    ['reroll', '🔄 命运重骰', '检定失败时自动使用：重掷一次且 +15%'],
    ['snack', '🍬 看山零食', '心态 +1（即买即食）'],
    ['exchange', '💡 灵感兑换', '结晶换 +15 灵感'],
    ['foreshadow', '✒️ 伏笔笔', '你指定一条伏笔，下一章导演必须采纳'],
    ['dualopt', '🎭 双选项', '下一章多 1 个免费选项'],
  ];
  const box = mask.querySelector('#s-items');
  for (const [id, name, desc] of items) {
    const row = el(`<div class="row" style="justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #eef1f5">
      <div style="flex:1"><b>${name}</b><div class="muted" style="font-size:12px">${desc}</div></div>
      <button class="btn btn-small" style="white-space:nowrap">${icon('crystal')}${price(id)}</button></div>`);
    row.querySelector('button').addEventListener('click', () => {
      onBuy(id, mask.querySelector('#s-fore-input').value);
      mask.remove();
    });
    box.append(row);
  }
  mask.querySelector('#s-close').addEventListener('click', () => mask.remove());
  root.append(mask);
}

// ---------- 结局屏 ----------
export function renderEnding(root, { game, ending, onRestart, onGallery, onShare }) {
  const stats = [
    `${icon('tomato')} 专注番茄 ${game.pomos} 个`,
    `▲ 累计赞同 ${game.upvotes >= 100000 ? '10w+' : game.upvotes}`,
    `${icon('graduate')} 属性 智力${game.attrs['智力'] || 0} / 心态${game.attrs['心态'] || 0} / 人脉${game.attrs['人脉'] || 0}`,
    game.qualityBest ? `✨ 单章最高编辑评分 ${game.qualityBest} 分${game.highlights ? ` · 90+名场面 ×${game.highlights}` : ''}` : '',
    `🌟 人生阅历 +${game.history.length}（下一世初始属性更强）`,
  ].filter(Boolean);
  root.append(el(`
    <div class="card ending-card">
      <div class="ending-hero">${ending.emoji}</div>
      <h1>${ending.name}</h1>
      <p class="muted">${ending.desc}</p>
      <div class="stats">${stats.map(s => `<div>${s}</div>`).join('')}</div>
      <button class="btn" id="e-share" style="width:100%">保存战报卡 📸</button>
      <div class="row" style="margin-top:10px">
        <button class="btn grow" id="e-restart">人生重开 ▸</button>
        <button class="btn-ghost grow" id="e-gallery">结局图鉴</button>
      </div>
    </div>`));
  root.querySelector('#e-restart').addEventListener('click', onRestart);
  root.querySelector('#e-gallery').addEventListener('click', onGallery);
  root.querySelector('#e-share').addEventListener('click', onShare);
}

// ---------- 图鉴屏 ----------
export function renderGallery(root, { game, onBack }) {
  root.append(els(`
    <h1>📖 结局图鉴</h1>
    <div class="gallery-grid" id="g-grid"></div>
    <button class="btn-ghost" id="g-back" style="width:100%">◂ 返回</button>`));
  const grid = root.querySelector('#g-grid');
  for (const e of ENDINGS) {
    const got = !!game.endings?.[e.id];
    grid.append(el(`<div class="card gal-card ${got ? '' : 'locked'}">
      <div class="gal-emoji">${got ? e.emoji : '❓'}</div>
      <b>${got ? e.name : '？？？'}</b>
      <div class="muted">${got ? e.desc : e.hint}</div></div>`));
  }
  root.querySelector('#g-back').addEventListener('click', onBack);
}
